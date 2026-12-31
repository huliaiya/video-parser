/**
 * Instagram 视频解析。
 *
 * 分享页（`/share/xxx`）会 302 到 `/reel/<shortcode>/`，页面里内嵌的
 * `xig_polaris_media.if_not_gated_logged_out` 带着视频直链、封面、作者、点赞数与首屏评论。
 *
 * 抓页有两个坑：
 * 1. 普通 UA 拿到的是登录引导页，必须用爬虫 UA（Googlebot）才给携带媒体数据的那一版；
 * 2. 普通 axios（含 axios 自己的 proxy 配置）会被回 429 并跳登录页，得走裸 CONNECT 隧道。
 */
import axios, { type AxiosRequestConfig } from 'axios'
import type { AxiosResponse } from 'axios'
import { Base } from '@/module/utils/host/Base'
import Config, { resolveProxy } from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { createConnectTunnelAgent, resolveConnectProxy } from '@/module/utils/Network/tunnel-agent'
import { downloadVideo } from '@/module/utils/host/upload'
import { Render } from '@/module/utils/render/Render'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { reportMedia } from '@/module/utils/statistics/media-metrics'
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '@/module/utils/parse/media-tasks'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { vpLogger } from '@/module/utils/primitives/logger'
import type { ParseWorkType } from '@/types/database'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { InstagramLinkData } from '@/module/platform/instagram/getid'

export const INSTAGRAM_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
export const INSTAGRAM_REFERER = 'https://www.instagram.com/'

/** 首屏评论上限：页面内嵌的 comments_connection 一页最多这么多条 */
export const INSTAGRAM_COMMENT_PAGE_SIZE = 12

/** 归一化后的 Instagram 视频信息 */
export interface InstagramVideoInfo {
  title: string
  /** 视频直链 */
  videoUrl: string
  videoUrls: string[]
  /** 封面图 */
  cover: string
  author: string
  authorAvatar: string
  likeCount: number
  commentCount: number
  width: number
  height: number
  /** 作品短码（reel 链接末段） */
  shortcode: string
  /** 作品主键 */
  mediaId: string
  /** 页面 canonical 链接 */
  shareUrl: string
  /** 发布时间（秒级时间戳） */
  takenAt: number
  /** 首屏评论 */
  comments: InstagramCommentInfo[]
}

/** 首屏评论 */
export interface InstagramCommentInfo {
  author: string
  authorAvatar: string
  text: string
  likes: number
  createdTime: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const readString = (value: unknown): string => typeof value === 'string' ? value : ''

const readNumber = (value: unknown): number => typeof value === 'number' && Number.isFinite(value) ? value : 0

/** 页面里可能把 json 写成带转义引号的一整串，统一按「已解码」的形状读 */
const collectJsonScripts = (html: string): unknown[] => {
  const scripts = html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g) ?? []
  const parsed: unknown[] = []
  for (const raw of scripts) {
    const body = raw.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')
    if (!body.includes('xig_polaris_media')) continue
    try {
      parsed.push(JSON.parse(body))
    } catch {
      // 页面偶尔会掺非 JSON 内容，跳过这块继续找下一块
    }
  }
  return parsed
}

const findMedia = (node: unknown): Record<string, unknown> | undefined => {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findMedia(item)
      if (found) return found
    }
    return undefined
  }
  if (!isRecord(node)) return undefined
  const polaris = node.xig_polaris_media
  if (isRecord(polaris)) {
    const inner = polaris.if_not_gated_logged_out
    if (isRecord(inner)) return polaris
  }
  for (const key of Object.keys(node)) {
    const found = findMedia(node[key])
    if (found) return found
  }
  return undefined
}

const readComments = (polaris: Record<string, unknown>): InstagramCommentInfo[] => {
  const connection = isRecord(polaris.comments_connection) ? polaris.comments_connection : undefined
  const edges = Array.isArray(connection?.edges) ? connection.edges : []
  const comments: InstagramCommentInfo[] = []
  for (const edge of edges) {
    if (!isRecord(edge)) continue
    const node = isRecord(edge.node) ? edge.node : undefined
    if (!node) continue
    const user = isRecord(node.user) ? node.user : undefined
    const text = readString(node.text)
    if (!text) continue
    comments.push({
      author: readString(user?.username),
      authorAvatar: readString(user?.profile_pic_url),
      text,
      likes: readNumber(node.comment_like_count),
      createdTime: readNumber(node.created_at)
    })
  }
  return comments
}

/**
 * 归一化 Instagram 分享页 HTML（纯函数，便于测试）
 * @param html 页面 HTML
 * @param pageUrl 抓取时的最终页面地址
 * @returns 视频信息；页面里没有可解析媒体时为 undefined
 */
export const normalizeInstagramPost = (html: string, pageUrl = ''): InstagramVideoInfo | undefined => {
  let polaris: Record<string, unknown> | undefined
  for (const script of collectJsonScripts(html)) {
    polaris = findMedia(script)
    if (polaris) break
  }
  if (!polaris) return undefined

  const media = isRecord(polaris.if_not_gated_logged_out) ? polaris.if_not_gated_logged_out : undefined
  if (!media) return undefined

  const user = isRecord(media.user) ? media.user : undefined
  const caption = isRecord(media.caption) ? readString(media.caption.text) : ''
  const videoVersions = Array.isArray(media.video_versions) ? media.video_versions : []
  const videoUrls = videoVersions
    .map(version => isRecord(version) ? readString(version.url) : '')
    .filter((url): url is string => url !== '')
  if (videoUrls.length === 0) return undefined

  const candidates = isRecord(media.image_versions2) && Array.isArray(media.image_versions2.candidates)
    ? media.image_versions2.candidates
    : []
  const cover = candidates
    .map(candidate => isRecord(candidate) ? readString(candidate.url) : '')
    .find(url => url !== '') ?? readString(media.display_uri)

  const shortcode = readString(media.code)
  const author = readString(user?.full_name) || readString(user?.username)
  const shareUrl = pageUrl || (shortcode ? `https://www.instagram.com/reel/${shortcode}/` : '')

  return {
    title: caption,
    videoUrl: videoUrls[0]!,
    videoUrls: [...new Set(videoUrls)],
    cover,
    author,
    authorAvatar: readString(user?.profile_pic_url),
    likeCount: readNumber(media.like_count),
    commentCount: readNumber(media.comment_count),
    width: readNumber(media.original_width),
    height: readNumber(media.original_height),
    shortcode,
    mediaId: readString(media.pk),
    shareUrl,
    takenAt: readNumber(media.taken_at),
    comments: readComments(polaris)
  }
}

/**
 * 抓 Instagram 页面（需要爬虫 UA + CONNECT 隧道，见文件头注释）
 * @param url 分享链接（会跟随 302 跳转）
 * @returns 最终地址与页面 HTML
 */
export const fetchInstagramPage = async (url: string): Promise<{ html: string, finalUrl: string }> => {
  const proxy = resolveConnectProxy(resolveProxy(Config.request?.proxy))
  const response: AxiosResponse<string> = await axios.get(url, {
    httpsAgent: proxy ? createConnectTunnelAgent(proxy) : undefined,
    proxy: false,
    headers: buildInstagramHeaders(),
    timeout: 20000,
    maxRedirects: 5,
    responseType: 'text',
    validateStatus: () => true
  })
  const html = typeof response.data === 'string' ? response.data : String(response.data ?? '')
  const finalUrl = String((response.request as { res?: { responseUrl?: string } } | undefined)?.res?.responseUrl || url)
  return { html, finalUrl }
}

/** 抓取并解析 Instagram 作品 */
export const fetchInstagramVideo = async (url: string): Promise<InstagramVideoInfo | undefined> => {
  const { html, finalUrl } = await fetchInstagramPage(url)
  return normalizeInstagramPost(html, finalUrl)
}

export class Instagram extends Base {
  /** 本次解析的内容形态，供统计埋点读取 */
  workType?: ParseWorkType

  async parse (data: InstagramLinkData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    if (Config.app.parseTip || Config.instagram.tip) await this.e!.reply!('检测到 Instagram 链接，开始解析')

    const video = await fetchInstagramVideo(data.url)
    if (!video) {
      await this.e!.reply!('Instagram 视频数据获取失败，链接可能已失效或需要登录')
      return parseUnresolved(`Instagram 页面未返回视频数据: ${data.url}`)
    }

    this.workType = 'video'
    let producedOutput = false

    // cdninstagram 在容器直连不通，封面与头像先用插件网络层（带代理）拉回来内联成 data URL
    const [coverDataUrl, authorAvatarDataUrl] = await Promise.all([
      fetchInstagramImageAsDataUrl(video.cover),
      fetchInstagramImageAsDataUrl(video.authorAvatar)
    ])

    const commentLimit = Math.min(Math.floor(Config.instagram.numcomment ?? 0), INSTAGRAM_COMMENT_PAGE_SIZE)
    const rawComments = commentLimit > 0 ? video.comments.slice(0, commentLimit) : []
    const comments = await Promise.all(rawComments.map(async comment => ({
      ...comment,
      authorAvatar: comment.authorAvatar ? await fetchInstagramImageAsDataUrl(comment.authorAvatar) : ''
    })))

    const sendInfo = async (signal: AbortSignal): Promise<void> => {
      if (signal.aborted) return
      const img = await Render('instagram/info', {
        title: video.title,
        author: video.author,
        authorAvatar: authorAvatarDataUrl,
        cover: coverDataUrl,
        likeCount: video.likeCount,
        commentCount: video.commentCount,
        width: video.width,
        height: video.height,
        mediaId: video.mediaId,
        shareUrl: video.shareUrl,
        takenAt: video.takenAt,
        comments
      })
      if (!img || signal.aborted) return
      const replyResult = await this.e!.reply!(img)
      if (!signal.aborted && wasMessageSent(replyResult)) producedOutput = true
    }

    const sendVideo = async (signal: AbortSignal): Promise<void> => {
      const sent = await downloadVideo(this.e!, {
        video_url: video.videoUrl,
        title: {
          timestampTitle: `tmp_${Date.now()}.mp4`,
          originTitle: `${video.title.slice(0, 60) || 'Instagram视频'}.mp4`
        },
        headers: {
          ...this.headers,
          Referer: INSTAGRAM_REFERER
        },
        candidates: video.videoUrls,
        resource: `instagram:${video.mediaId || data.url}:video`,
        signal
      }, {
        // cdninstagram 在容器 / 宿主侧直连不通，只能经插件自己的代理下载
        forceLocal: true
      })
      if (sent) {
        producedOutput = true
        reportMedia({ kind: 'video' })
      }
    }

    await runMediaTasks({
      poster: sendInfo,
      video: sendVideo
    }, {
      context,
      taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
      onTaskFailure: ({ task, error }) => {
        const taskLabel = task === 'video' ? '视频下载与发送' : '信息卡渲染与发送'
        vpLogger.error(`[Instagram] ${taskLabel}任务失败`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('Instagram 视频没有产生可发送内容')
    return parseSucceeded()
  }
}

/** 供单测验证请求头形状 */
export const buildInstagramHeaders = (): AxiosRequestConfig['headers'] => ({
  'User-Agent': INSTAGRAM_UA,
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
})

/** 封面 / 头像体积上限：超过就当取不到，不往 payload 里塞巨型 base64 */
const INSTAGRAM_IMAGE_MAX_BYTES = 8 * 1024 * 1024

/**
 * 把 cdninstagram 图片（封面 / 头像）转成 data URL。
 * 拉不到就返回空串，模板在对应格子为空时整块不画。
 * @param url 图片地址
 * @returns `data:image/...;base64,...` 或空串
 */
export const fetchInstagramImageAsDataUrl = async (url: string): Promise<string> => {
  if (!url || !/^https?:\/\//i.test(url)) return ''
  try {
    const response = await new Networks({
      url,
      headers: { Referer: INSTAGRAM_REFERER, 'User-Agent': INSTAGRAM_UA },
      type: 'arraybuffer',
      timeout: 15000,
      maxRetries: 1
    }).request()
    const raw: unknown = response.data
    const buffer = Buffer.isBuffer(raw)
      ? raw
      : raw instanceof ArrayBuffer
        ? Buffer.from(raw)
        : ArrayBuffer.isView(raw)
          ? Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
          : undefined
    if (!buffer || buffer.length === 0 || buffer.length > INSTAGRAM_IMAGE_MAX_BYTES) return ''
    const contentType = String(response.headers?.['content-type'] ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    const mime = /^image\/(?:jpeg|jpg|png|webp|gif)$/.test(contentType) ? contentType : 'image/jpeg'
    return `data:${mime};base64,${buffer.toString('base64')}`
  } catch (error) {
    vpLogger.warn(`[Instagram] 图片转 data URL 失败，模板将跳过该图: ${url}`, error)
    return ''
  }
}
