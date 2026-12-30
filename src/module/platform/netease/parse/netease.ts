import { Base } from '@/module/utils/host/Base'
import Config from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { Render } from '@/module/utils/render/Render'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { runMediaTasks } from '@/module/utils/parse/media-tasks'
import { vpLogger } from '@/module/utils/primitives/logger'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { isRecord } from '@/module/utils/primitives/record'
import type { ParseWorkType } from '@/types/database'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { NeteaseLinkData } from '@/module/platform/netease/getid'

const NETEASE_DETAIL_API = 'https://music.163.com/api/song/detail/'
const NETEASE_LYRIC_API = 'https://music.163.com/api/song/lyric'
const NETEASE_OUTER_URL = 'https://music.163.com/song/media/outer/url'
const NETEASE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
const NETEASE_REFERER = 'https://music.163.com/'

/** 归一化后的网易云歌曲信息 */
export interface NeteaseSongInfo {
  songId: string
  title: string
  artists: string[]
  album: string
  cover: string
  /** 时长（毫秒） */
  durationMs: number
  /** 歌词摘录（没有歌词时为空串） */
  lyric: string
  /** 播放地址（拿不到为空串） */
  playUrl: string
}

const readString = (value: unknown): string => typeof value === 'string' ? value.trim() : ''

/** 从歌曲详情接口响应中归一化歌曲信息 */
export const normalizeNeteaseSong = (raw: unknown, songId: string): NeteaseSongInfo | undefined => {
  if (!isRecord(raw)) return undefined
  const songs = Array.isArray(raw.songs) ? raw.songs : []
  const first = songs.find(isRecord)
  if (!first) return undefined
  const album = isRecord(first.album) ? first.album : undefined
  const rawArtists = Array.isArray(first.artists) ? first.artists : []
  const artists = rawArtists.map(item => isRecord(item) ? readString(item.name) : '').filter(Boolean)
  return {
    songId: String(first.id ?? songId),
    title: readString(first.name),
    artists,
    album: readString(album?.name),
    cover: readString(album?.picUrl),
    durationMs: typeof first.duration === 'number' ? first.duration : 0,
    lyric: '',
    playUrl: ''
  }
}

/** 拉取网易云歌曲详情 */
export const fetchNeteaseSong = async (songId: string): Promise<NeteaseSongInfo | undefined> => {
  try {
    const response = await new Networks({
      url: `${NETEASE_DETAIL_API}?id=${encodeURIComponent(songId)}&ids=%5B${encodeURIComponent(songId)}%5D`,
      headers: { 'User-Agent': NETEASE_UA, Referer: NETEASE_REFERER },
      timeout: 15000
    }).getData<unknown>()
    return normalizeNeteaseSong(response, songId)
  } catch (error) {
    vpLogger.warn(`[网易云] 歌曲详情获取失败: songId=${songId}`, error)
    return undefined
  }
}

/** 拉取歌词并抽出第一段正文 */
export const fetchNeteaseLyric = async (songId: string): Promise<string> => {
  try {
    const response = await new Networks({
      url: `${NETEASE_LYRIC_API}?os=pc&id=${encodeURIComponent(songId)}&lv=-1&kv=-1&tv=-1`,
      headers: { 'User-Agent': NETEASE_UA, Referer: NETEASE_REFERER },
      timeout: 15000
    }).getData<unknown>()
    const lrc = isRecord(response) && isRecord(response.lrc) ? readString(response.lrc.lyric) : ''
    return lrc.split(/\r?\n/).map(line => line.replace(/\[[^\]]+\]/g, '').trim()).filter(Boolean).slice(0, 6).join('\n')
  } catch {
    return ''
  }
}

/** 解析出可播放的 mp3 直链；拿不到（版权/付费）返回空串 */
export const fetchNeteasePlayUrl = async (songId: string): Promise<string> => {
  try {
    const response = await new Networks({
      url: `${NETEASE_OUTER_URL}?id=${encodeURIComponent(songId)}.mp3`,
      headers: { 'User-Agent': NETEASE_UA, Referer: NETEASE_REFERER },
      timeout: 15000
    }).request()
    const location = readString((response.headers as Record<string, unknown> | undefined)?.location)
    if (!location || location.includes('/404')) return ''
    return location.startsWith('http://music.163.com/404') ? '' : location
  } catch {
    return ''
  }
}

export class Netease extends Base {
  workType?: ParseWorkType

  async parse (data: NeteaseLinkData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    ;(Config.app.parseTip || Config.netease.tip) && await this.e!.reply!('检测到网易云音乐链接，开始解析')

    const song = await fetchNeteaseSong(data.songId)
    if (!song) {
      await this.e!.reply!('网易云歌曲数据获取失败，链接可能已失效')
      return parseUnresolved(`网易云歌曲数据获取失败: ${data.url}`)
    }
    song.lyric = await fetchNeteaseLyric(data.songId)
    song.playUrl = await fetchNeteasePlayUrl(data.songId)

    this.workType = 'music'
    let producedOutput = false

    const sendCard = async (signal: AbortSignal): Promise<void> => {
      if (signal.aborted) return
      const img = await Render('netease/info', {
        title: song.title,
        artists: song.artists,
        album: song.album,
        cover: '',
        durationMs: song.durationMs,
        lyric: song.lyric,
        shareUrl: data.url
      })
      const result = await this.e!.reply!(img)
      if (!signal.aborted && wasMessageSent(result)) producedOutput = true
    }

    const sendAudio = song.playUrl
      ? async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return
        const result = await this.e!.reply!(song.playUrl)
        if (!signal.aborted && wasMessageSent(result)) producedOutput = true
      }
      : undefined

    await runMediaTasks({
      poster: sendCard,
      audio: sendAudio
    }, {
      context,
      onTaskFailure: ({ task, error }) => {
        const taskLabel = task === 'audio' ? '歌曲发送' : '信息卡渲染与发送'
        vpLogger.error(`[网易云] ${taskLabel}任务失败`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('网易云歌曲没有产生可发送内容')
    return parseSucceeded()
  }
}
