import type { AxiosRequestConfig } from 'axios'
import { Base } from '@/module/utils/host/Base'
import Config from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { downloadVideo } from '@/module/utils/host/upload'
import { Render } from '@/module/utils/render/Render'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { fromMilliseconds, reportMedia } from '@/module/utils/statistics/media-metrics'
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '@/module/utils/parse/media-tasks'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { vpLogger } from '@/module/utils/primitives/logger'
import type { ParseWorkType } from '@/types/database'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { FacebookLinkData } from '@/module/platform/facebook/getid'
import { fetchFacebookComments } from './comments'

/** Facebook 移动端分享页 UA：移动版页面把播放数据内嵌在 HTML 里，桌面版多半要登录 */
export const FACEBOOK_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
export const FACEBOOK_REFERER = 'https://www.facebook.com/'

/** 归一化后的 Facebook 视频信息 */
export interface FacebookVideoInfo {
  title: string
  /** 视频直链（最高码率优先） */
  videoUrl: string
  /** 全部可用直链（换地址重试用） */
  videoUrls: string[]
  /** 封面图 */
  cover: string
  /** 时长（毫秒） */
  durationMs: number
  author: string
  /** 作者头像 */
  authorAvatar: string
  likeCount: number
  commentCount: number
  shareCount: number
  /** 视频宽 */
  width: number
  /** 视频高 */
  height: number
  /** 规范化后的分享链接 */
  shareUrl: string
  /** 作品 ID（reel/video 路径里的数字，取不到为空串） */
  videoId: string
  /** 评论 GraphQL 用的 feedback_id（页面内嵌的 pfbid base64，取不到为空串） */
  feedbackId: string
}

const decodeHtml = (value: string): string =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\\\//g, '/')
    .replace(/\\n/g, '\n')

const readMeta = (html: string, key: string): string => {
  const matched = html.match(new RegExp(`<meta[^>]+(?:property|name)="${key}"[^>]*content="([^"]*)"`, 'i'))
  return matched?.[1] ? decodeHtml(matched[1]) : ''
}

const matchNumber = (source: string, key: string): number => {
  const matched = source.match(new RegExp(`${key}:(\\d+)`))
  return matched?.[1] ? Number(matched[1]) : 0
}

const matchString = (source: string, key: string): string => {
  const matched = source.match(new RegExp(`${key}:"([^"]*)"`))
  return matched?.[1] ? decodeHtml(matched[1]) : ''
}

/**
 * 从分享页 HTML 里抽视频直链（按码率从高到低）
 * @param html 页面 HTML
 * @returns 去重后的直链数组
 */
export const extractFacebookVideoUrls = (html: string): string[] => {
  // 部分页面把内嵌 JSON 的引号转义成 \"，先把转义还原再按同一套正则取
  const source = html.includes('\\"') ? html.replace(/\\"/g, '"') : html
  const block = source.match(/video_versions:\s*\[(.*?)\]\s*,\s*subtitle_urls/s)
  const urls: string[] = []
  if (block?.[1]) {
    for (const item of block[1].matchAll(/url:"([^"]+)"/g)) {
      if (item[1]) urls.push(decodeHtml(item[1]))
    }
  }
  const ogVideo = readMeta(source, 'og:video')
  if (urls.length === 0 && ogVideo) urls.push(ogVideo)

  const bitrateOf = (url: string): number => Number(url.match(/bitrate=(\d+)/)?.[1] ?? 0)
  return [...new Set(urls)].sort((left, right) => bitrateOf(right) - bitrateOf(left))
}

/**
 * 归一化 Facebook 分享页 HTML（纯函数，便于测试）
 * @param html 分享页 HTML
 * @param pageUrl 抓取时的最终页面地址
 * @returns 视频信息；页面里没有视频数据时为 undefined
 */
export const normalizeFacebookVideo = (html: string, pageUrl = ''): FacebookVideoInfo | undefined => {
  const source = html.includes('\\"') ? html.replace(/\\"/g, '"') : html
  const videoUrls = extractFacebookVideoUrls(html)
  if (videoUrls.length === 0) return undefined

  const title = readMeta(source, 'og:title').replace(/\s*\|\s*Facebook\s*$/, '')
  const canonical = source.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1] ?? pageUrl
  const videoId = canonical?.match(/\/(?:reel|videos?|watch)\/(\d+)/)?.[1] ?? ''
  const authorMatch = source.match(/user:\{name:"((?:[^"\\]|\\.)*)"/)
  const author = authorMatch?.[1] ? decodeHtml(authorMatch[1]) : ''
  const authorAvatarMatch = source.match(/user:\{name:"(?:[^"\\]|\\.)*",profile_pic_url:"([^"]*)"/)
  const authorAvatar = authorAvatarMatch?.[1] ? decodeHtml(authorAvatarMatch[1]) : ''
  const captionMatch = source.match(/caption:\{text:"((?:[^"\\]|\\.)*)"/)
  const caption = captionMatch?.[1] ? decodeHtml(captionMatch[1]) : ''
  const feedbackIdMatch = source.match(/feedback_id:"([^"]+)"/)
  const feedbackId = feedbackIdMatch?.[1] ?? ''

  return {
    title: caption || title,
    videoUrl: videoUrls[0]!,
    videoUrls,
    cover: readMeta(source, 'og:image'),
    durationMs: matchNumber(source, 'video_duration'),
    author,
    authorAvatar,
    likeCount: matchNumber(source, 'like_count'),
    commentCount: matchNumber(source, 'comment_count'),
    shareCount: matchNumber(source, 'share_count'),
    width: Number(readMeta(source, 'og:video:width')) || 0,
    height: Number(readMeta(source, 'og:video:height')) || 0,
    shareUrl: canonical,
    videoId,
    feedbackId
  }
}

/**
 * 抓取 Facebook 分享页并解析视频信息
 * @param url 分享链接
 * @returns 视频信息；页面没有视频数据时为 undefined
 */
export const fetchFacebookVideo = async (url: string): Promise<FacebookVideoInfo | undefined> => {
  const response = await new Networks({
    url,
    headers: {
      'User-Agent': FACEBOOK_UA,
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
    },
    type: 'text',
    timeout: 20000
  }).request()
  const html = typeof response.data === 'string' ? response.data : String(response.data ?? '')
  const finalUrl = String((response.request as { res?: { responseUrl?: string } } | undefined)?.res?.responseUrl || url)
  return normalizeFacebookVideo(html, finalUrl)
}

export class Facebook extends Base {
  /** 本次解析的内容形态，供统计埋点读取 */
  workType?: ParseWorkType

  async parse (data: FacebookLinkData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    ;(Config.app.parseTip || Config.facebook.tip) && await this.e!.reply!('检测到 Facebook 链接，开始解析')

    const video = await fetchFacebookVideo(data.url)
    if (!video) {
      await this.e!.reply!('Facebook 视频数据获取失败，链接可能已失效或需要登录')
      return parseUnresolved(`Facebook 页面未返回视频数据: ${data.url}`)
    }

    this.workType = 'video'
    let producedOutput = false

    // 先在自己这边把 fbcdn 图片内联成 data URL：截图浏览器直连 fbcdn 往往不通，会照出破图
    const [coverDataUrl, authorAvatarDataUrl] = await Promise.all([
      fetchFacebookImageAsDataUrl(video.cover),
      fetchFacebookImageAsDataUrl(video.authorAvatar)
    ])

    // 评论区：条数由锅巴面板 facebook.numcomment 控制，0 表示不取；评论头像同样要内联
    const commentLimit = Math.floor(Config.facebook.numcomment ?? 0)
    const rawComments = commentLimit > 0 && video.feedbackId
      ? await fetchFacebookComments(video.feedbackId, commentLimit, video.shareUrl)
      : []
    const comments = await Promise.all(rawComments.map(async comment => ({
      ...comment,
      authorAvatar: comment.authorAvatar ? await fetchFacebookImageAsDataUrl(comment.authorAvatar) : ''
    })))

    const sendInfo = async (signal: AbortSignal): Promise<void> => {
      if (signal.aborted) return
      const img = await Render('facebook/info', {
        title: video.title,
        author: video.author,
        authorAvatar: authorAvatarDataUrl,
        cover: coverDataUrl,
        durationMs: video.durationMs,
        likeCount: video.likeCount,
        commentCount: video.commentCount,
        shareCount: video.shareCount,
        width: video.width,
        height: video.height,
        videoId: video.videoId,
        shareUrl: video.shareUrl,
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
          originTitle: `${video.title.slice(0, 60) || 'Facebook视频'}.mp4`
        },
        headers: {
          ...this.headers,
          Referer: FACEBOOK_REFERER
        },
        candidates: video.videoUrls,
        resource: `facebook:${video.videoId || data.url}:video`,
        signal
      }, {
        // fbcdn 在容器 / 宿主侧直连不通，只能经插件自己的代理下载；把直链交给适配器会 ETIMEDOUT
        forceLocal: true
      })
      if (sent) {
        producedOutput = true
        reportMedia({ kind: 'video', durationMs: fromMilliseconds(video.durationMs) })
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
        vpLogger.error(`[Facebook] ${taskLabel}任务失败`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('Facebook 视频没有产生可发送内容')
    return parseSucceeded()
  }
}

/** 供单测验证请求配置形状 */
export const buildFacebookHeaders = (): AxiosRequestConfig['headers'] => ({
  'User-Agent': FACEBOOK_UA,
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
})

/** 封面 / 头像体积上限：超过就当取不到，不往 payload 里塞巨型 base64 */
const FACEBOOK_IMAGE_MAX_BYTES = 8 * 1024 * 1024

/**
 * 把 fbcdn 图片（封面 / 头像）转成 data URL。
 *
 * fbcdn 在部分环境（比如 Yunzai 容器）直连不通，截图时 puppeteer 发起的图片请求会失败，
 * 封面和头像就变成破图。这里用插件自己的网络层（带代理配置）先拉回图片，再内联进 payload。
 * 拉不到就返回空串，模板在对应格子为空时整块不画，而不是出破图框。
 * @param url 图片地址
 * @returns `data:image/...;base64,...` 或空串
 */
export const fetchFacebookImageAsDataUrl = async (url: string): Promise<string> => {
  if (!url || !/^https?:\/\//i.test(url)) return ''
  try {
    const response = await new Networks({
      url,
      headers: { Referer: FACEBOOK_REFERER, 'User-Agent': FACEBOOK_UA },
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
    if (!buffer || buffer.length === 0 || buffer.length > FACEBOOK_IMAGE_MAX_BYTES) return ''
    const contentType = String(response.headers?.['content-type'] ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    const mime = /^image\/(?:jpeg|jpg|png|webp|gif)$/.test(contentType) ? contentType : 'image/jpeg'
    return `data:${mime};base64,${buffer.toString('base64')}`
  } catch (error) {
    vpLogger.warn(`[Facebook] 图片转 data URL 失败，模板将跳过该图: ${url}`, error)
    return ''
  }
}
