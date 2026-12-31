import { Base } from '@/module/utils/host/Base'
import Config from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { downloadVideo } from '@/module/utils/host/upload'
import { Render } from '@/module/utils/render/Render'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '@/module/utils/parse/media-tasks'
import { reportMedia } from '@/module/utils/statistics/media-metrics'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { vpLogger } from '@/module/utils/primitives/logger'
import { huisenCommentLimit } from '@/module/platform/common/comment-limit'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { ParseWorkType } from '@/types/database'
import type { HuisenIdData } from '@/module/platform/huisen/getid'
import { fetchHuisenComments, HUISEN_REFERER, HUISEN_UA, type HuisenUrlItem } from './comments'

const HUISEN_SHARE_API = 'https://h5.getkwai.com/hey-server/api/v1/share/video'
const HUISEN_APP = 'highsheng'

interface HuisenVideoInfo {
  duration?: number
  width?: number
  height?: number
  videoUrls?: HuisenUrlItem[]
  sdVideoUrls?: HuisenUrlItem[]
}

interface HuisenAuthorInfo {
  id?: string
  nickname?: string
  headUrls?: HuisenUrlItem[]
}

interface HuisenFeedInfo {
  itemId?: string
  caption?: string
  summary?: string
  publishTs?: number
  viewCnt?: number
  likeCnt?: number
  cmtCnt?: number
  danmuCnt?: number
  shareCnt?: number
  videoInfo?: HuisenVideoInfo
  authorInfo?: HuisenAuthorInfo
}

interface HuisenShareResponse {
  status?: number
  message?: string
  data?: { feedInfo?: HuisenFeedInfo }
}

const fetchHuisenFeed = async (itemId: string, st?: string): Promise<HuisenFeedInfo | undefined> => {
  const query = new URLSearchParams({ itemId, app: HUISEN_APP })
  if (st) query.set('st', st)
  const response = await new Networks({
    url: `${HUISEN_SHARE_API}?${query.toString()}`,
    headers: { 'User-Agent': HUISEN_UA, Referer: HUISEN_REFERER },
    timeout: 15000
  }).getData<HuisenShareResponse>()

  if (response?.status !== 0 || !response.data?.feedInfo) return undefined
  return response.data.feedInfo
}

/** 从作品主体里挑视频直链候选：优先高清，标清兜底，去重后保持原顺序 */
const pickHuisenVideoUrls = (feed: HuisenFeedInfo): string[] => {
  const info = feed.videoInfo
  const urls = [
    ...(info?.videoUrls ?? []),
    ...(info?.sdVideoUrls ?? [])
  ].map(item => item?.url)

  return [...new Set(urls.filter((url): url is string => typeof url === 'string' && url.length > 0))]
}

export class HuiSen extends Base {
  /** 本次解析的内容形态，供统计埋点读取 */
  workType?: ParseWorkType

  async parse (data: HuisenIdData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    if (Config.app.parseTip || Config.huisen.tip) await this.e!.reply!('检测到回森链接，开始解析')

    const feed = await fetchHuisenFeed(data.itemId, data.st)
    if (!feed) {
      await this.e!.reply!('回森作品数据获取失败，链接可能已失效')
      return parseUnresolved(`回森接口未返回作品数据: ${data.itemId}`)
    }

    const videoUrls = pickHuisenVideoUrls(feed)
    const videoUrl = videoUrls[0]
    if (!videoUrl) {
      await this.e!.reply!('不支持解析的视频')
      return parseUnresolved(`回森作品取不到视频直链: ${data.itemId}`)
    }

    this.workType = 'video'

    const itemId = feed.itemId || data.itemId
    const commentLimit = huisenCommentLimit()
    const wantComment = Config.huisen.comment !== false && commentLimit > 0
    let producedOutput = false

    const sendVideo = async (signal: AbortSignal): Promise<void> => {
      const sent = await downloadVideo(this.e!, {
        video_url: videoUrl,
        title: {
          timestampTitle: `tmp_${Date.now()}.mp4`,
          originTitle: `${feed.caption || '回森视频'}.mp4`
        },
        headers: {
          ...this.headers,
          Referer: HUISEN_REFERER
        },
        candidates: videoUrls,
        resource: `huisen:${itemId}:video`,
        signal
      })
      if (sent) {
        producedOutput = true
        reportMedia({ kind: 'video' })
      } else if (!signal.aborted) {
        vpLogger.warn(`[回森] 视频发送失败：downloadVideo 返回 false（itemId=${itemId}，候选地址数=${videoUrls.length}）`)
      }
    }

    const sendComment = wantComment
      ? async (signal: AbortSignal): Promise<void> => {
        const comments = await fetchHuisenComments(data.itemId, commentLimit)
        if (signal.aborted) return

        const img = await Render('huisen/comment', {
          title: feed.caption || feed.summary || '',
          authorName: feed.authorInfo?.nickname || '',
          authorAvatar: feed.authorInfo?.headUrls?.[0]?.url || '',
          CommentLength: Number(feed.cmtCnt) || comments.length,
          likeCount: Number(feed.likeCnt) || 0,
          viewCount: Number(feed.viewCnt) || 0,
          danmuCount: Number(feed.danmuCnt) || 0,
          shareCount: Number(feed.shareCnt) || 0,
          share_url: `https://h5.getkwai.com/html/mulight-web/share/video/index.html?itemId=${data.itemId}`,
          CommentsData: comments
        })
        if (signal.aborted) return

        const replyResult = await this.e!.reply!(img)
        if (!signal.aborted && wasMessageSent(replyResult)) producedOutput = true
      }
      : undefined

    await runMediaTasks({
      video: sendVideo,
      comment: sendComment
    }, {
      context,
      taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
      onTaskFailure: ({ task, error }) => {
        const taskLabel = task === 'video' ? '视频下载与发送' : '评论图渲染与发送'
        vpLogger.error(`[回森] ${taskLabel}任务失败（itemId=${itemId}）`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('回森作品没有产生可发送内容')
    return parseSucceeded()
  }
}
