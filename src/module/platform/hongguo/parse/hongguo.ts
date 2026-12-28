import { Base } from '@/module/utils/host/Base'
import Config from '@/module/utils/config/Config'
import { downloadVideo } from '@/module/utils/host/upload'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '@/module/utils/parse/media-tasks'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { vpLogger } from '@/module/utils/primitives/logger'
import { isRecord } from '@/module/utils/primitives/record'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { ParseWorkType } from '@/types/database'
import type { HongguoShareData } from '@/module/platform/hongguo/getid'

/** 归一化后的红果短剧剧集信息 */
export interface HongguoSeries {
  title: string
  intro: string
  cover: string
  category: string
  totalEpisodes: number
  currentEpisode: number
  chapterCount: number
  bookId: string
  vid: string
  popularity: number
  playCount: number
  likeCount: number
  commentCount: number
  width: number
  height: number
  playUrl: string
}

const toStringValue = (value: unknown): string => typeof value === 'string' ? value.trim() : ''
const toNumberValue = (value: unknown): number => Number.isFinite(Number(value)) ? Number(value) : 0

const formatCount = (value: number): string => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const extractQuery = (url: string, key: string): string => {
  try {
    return new URL(url).searchParams.get(key) ?? ''
  } catch {
    const matched = new RegExp(`[?&]${key}=([^&#]+)`).exec(url)?.[1]
    return matched ? decodeURIComponent(matched) : ''
  }
}

/**
 * 把 pageData 归一化成剧集信息（纯函数）
 * @param data 落地页地址与 pageData
 * @returns 归一化后的剧集信息
 */
export const normalizeHongguoSeries = (data: HongguoShareData): HongguoSeries => {
  const pageData = data.pageData
  const seriesData = isRecord(pageData.series_data) ? pageData.series_data : {}
  const videoMeta = isRecord(seriesData.video_meta) ? seriesData.video_meta : {}
  const chapterIds = Array.isArray(pageData.chapter_ids) ? pageData.chapter_ids.map(String) : []
  const order = toNumberValue(pageData.chapter_order)

  return {
    title: toStringValue(seriesData.title),
    intro: toStringValue(seriesData.series_intro),
    cover: toStringValue(seriesData.series_cover),
    category: toStringValue(seriesData.category),
    totalEpisodes: toNumberValue(seriesData.serial_count),
    currentEpisode: order || (chapterIds.length ? 1 : 0),
    chapterCount: chapterIds.length,
    bookId: extractQuery(data.finalUrl, 'video_id'),
    vid: extractQuery(data.finalUrl, 'vid') || toStringValue(pageData.used_chapter_id) || chapterIds[0] || '',
    popularity: toNumberValue(seriesData.popularity),
    playCount: toNumberValue(seriesData.series_play_cnt),
    likeCount: toNumberValue(seriesData.like_count),
    commentCount: toNumberValue(seriesData.comment_count),
    width: toNumberValue(videoMeta.width),
    height: toNumberValue(videoMeta.height),
    playUrl: toStringValue(seriesData.play_url)
  }
}

/**
 * 组装发给用户的剧集信息文本
 * @param series 归一化后的剧集信息
 * @returns 纯文本信息
 */
export const buildHongguoText = (series: HongguoSeries): string => {
  const lines: string[] = []
  if (series.title) lines.push(`剧名：${series.title}`)
  if (series.currentEpisode || series.totalEpisodes) {
    lines.push(`集数：第 ${series.currentEpisode || 1} 集${series.totalEpisodes ? ` / 共 ${series.totalEpisodes} 集` : ''}`)
  }
  if (series.category) lines.push(`分类：${series.category}`)
  if (series.popularity) lines.push(`热度：${formatCount(series.popularity)}`)
  if (series.playCount) lines.push(`播放：${formatCount(series.playCount)}`)
  if (series.likeCount) lines.push(`点赞：${formatCount(series.likeCount)}`)
  if (series.width && series.height) lines.push(`规格：${series.width}×${series.height}`)
  if (series.bookId) lines.push(`内容ID：${series.bookId}`)
  if (series.vid) lines.push(`当前集VID：${series.vid}`)
  if (series.intro) lines.push(`简介：${series.intro.slice(0, 80)}`)
  if (series.playUrl) {
    lines.push('提示：试看为 30 秒切片，全集需「红果免费短剧」App 内观看；直链签名会过期，过期后重新解析即可。')
  }
  return lines.join('\n')
}

export class Hongguo extends Base {
  /** 本次解析的内容形态，供统计埋点读取 */
  workType?: ParseWorkType

  async parse (data: HongguoShareData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    ;(Config.app.parseTip || Config.hongguo.tip) && await this.e!.reply!('检测到红果短剧链接，开始解析')

    const series = normalizeHongguoSeries(data)
    if (!series.title && !series.playUrl) {
      await this.e!.reply!('红果短剧数据解析失败，链接可能已失效')
      return parseUnresolved(`红果短剧页面未返回可解析数据: ${data.finalUrl}`)
    }

    this.workType = 'video'

    const infoText = buildHongguoText(series)
    let producedOutput = false

    const sendInfo = async (signal: AbortSignal): Promise<void> => {
      if (signal.aborted || !infoText) return
      const replyResult = await this.e!.reply!(infoText)
      if (!signal.aborted && wasMessageSent(replyResult)) producedOutput = true
    }

    const sendVideo = series.playUrl
      ? async (signal: AbortSignal): Promise<void> => {
        const sent = await downloadVideo(this.e!, {
          video_url: series.playUrl,
          title: {
            timestampTitle: `tmp_${Date.now()}.mp4`,
            originTitle: `${series.title || '红果短剧'}.mp4`
          },
          headers: {
            ...this.headers,
            Referer: data.finalUrl
          },
          signal
        })
        if (sent) producedOutput = true
      }
      : undefined

    await runMediaTasks({
      poster: sendInfo,
      video: sendVideo
    }, {
      context,
      taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
      onTaskFailure: ({ task, error }) => {
        const taskLabel = task === 'video' ? '试看片段下载与发送' : '剧集信息发送'
        vpLogger.error(`[红果短剧] ${taskLabel}任务失败`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('红果短剧没有产生可发送内容')
    return parseSucceeded()
  }
}
