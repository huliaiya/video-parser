import crypto from 'node:crypto'
import { Base } from '@/module/utils/host/Base'
import { reportMedia } from '@/module/utils/statistics/media-metrics'
import Config from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { Render } from '@/module/utils/render/Render'
import { wasMessageSent } from '@/module/utils/primitives/send-result'
import { runMediaTasks } from '@/module/utils/parse/media-tasks'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'
import { vpLogger } from '@/module/utils/primitives/logger'
import { isRecord } from '@/module/utils/primitives/record'
import type { ParseWorkType } from '@/types/database'
import type { ParseExecutionContext } from '@/module/utils/parse/ParseScheduler'
import type { XiaoHeiHeIdData } from '@/module/platform/xiaoheihe/getid'

const XHH_SALT = 'AB45STUVWZEFGJ6CH01D237IXYPQRKLMN89'
const XHH_LINK_TREE = 'https://api.xiaoheihe.cn/bbs/app/link/tree'
const XHH_UA = 'Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.0.0 Mobile Safari/537.36'
const XHH_REFERER = 'https://www.xiaoheihe.cn/'

const md5Hex = (data: string): string => crypto.createHash('md5').update(data).digest('hex')

const mixBit = (value: number): number => (value & 0x80 ? (value << 1 ^ 0x1b) & 0xff : (value << 1) & 0xff)
const stepB = (value: number): number => mixBit(value) ^ value
const stepN = (value: number): number => stepB(mixBit(value))
const stepF = (value: number): number => stepN(stepB(mixBit(value)))
const stepU = (value: number): number => stepF(value) ^ stepN(value) ^ stepB(value)

/** 按 salt 的前缀（负长度表示从尾部截掉）生成等长映射串。 */
const mapByTable = (source: string, sliceEnd: number): string => {
  const table = XHH_SALT.slice(0, sliceEnd)
  let result = ''
  for (const char of source) result += table[char.charCodeAt(0) % table.length]
  return result
}

const mapBySalt = (source: string): string => {
  let result = ''
  for (const char of source) result += XHH_SALT[char.charCodeAt(0) % XHH_SALT.length]
  return result
}

export const buildXiaoHeiHeHkey = (path: string, timestamp: string, nonce: string): string => {
  const normalized = `/${path.split('/').filter(Boolean).join('/')}/`
  const parts = [
    mapByTable(String(timestamp), -2),
    mapBySalt(normalized),
    mapBySalt(nonce)
  ]
  let seed = ''
  for (let index = 0; index < 20; index++) {
    for (const part of parts) {
      if (index < part.length) seed += part[index]
    }
  }
  seed = seed.slice(0, 20)
  const hash = md5Hex(seed)
  const codes = hash.slice(-6).split('').map(char => char.charCodeAt(0))
  const mixed = [
    stepU(codes[0]!) ^ stepF(codes[1]!) ^ stepN(codes[2]!) ^ stepB(codes[3]!),
    stepB(codes[0]!) ^ stepU(codes[1]!) ^ stepF(codes[2]!) ^ stepN(codes[3]!),
    stepN(codes[0]!) ^ stepB(codes[1]!) ^ stepU(codes[2]!) ^ stepF(codes[3]!),
    stepF(codes[0]!) ^ stepN(codes[1]!) ^ stepB(codes[2]!) ^ stepU(codes[3]!)
  ]
  const checksum = [...mixed, codes[4]!, codes[5]!].reduce((sum, value) => sum + value, 0) % 100
  const suffix = checksum < 10 ? `0${checksum}` : `${checksum}`
  return `${mapByTable(hash.slice(0, 5), -4)}${suffix}`
}

/** 生成小黑盒 `bbs/app/link/tree` 的签名参数。 */
export const buildXiaoHeiHeParams = (linkId: string, now = Date.now()): Record<string, string> => {
  const timestamp = String(Math.floor(now / 1000))
  const nonce = md5Hex(timestamp + Math.random().toString()).toUpperCase()
  // hkey 用 timestamp + 1 算，_time 字段发 timestamp：与上游签名实现逐字一致，别"顺手"统一
  return {
    hkey: buildXiaoHeiHeHkey('/bbs/app/link/tree', String(Number(timestamp) + 1), nonce),
    _time: timestamp,
    nonce,
    version: '999.0.4',
    os_type: 'web',
    link_id: linkId
  }
}

const cleanHtml = (html: string): string => html
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/p>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

/** 归一化后的小黑盒帖子 */
export interface XiaoHeiHePost {
  linkId: string
  title: string
  description: string
  /** 正文纯文本 */
  text: string
  author: string
  authorAvatar: string
  images: string[]
  url: string
}

/** 从小黑盒接口响应中抽取帖子 */
export const normalizeXiaoHeiHePost = (raw: unknown, fallbackLinkId: string): XiaoHeiHePost | undefined => {
  if (!isRecord(raw)) return undefined
  const result = isRecord(raw.result) ? raw.result : undefined
  const link = isRecord(result?.link) ? result.link : undefined
  if (!link) return undefined
  const linkId = typeof link.linkid === 'string' && link.linkid ? link.linkid : fallbackLinkId
  const user = isRecord(link.user) ? link.user : undefined
  const rawText = typeof link.text === 'string' ? link.text : ''
  const text = rawText ? cleanHtml(rawText) : ''
  const imageSet: string[] = []
  const pushImage = (value: unknown): void => {
    if (typeof value !== 'string') return
    if (!/^https?:\/\//i.test(value)) return
    if (!imageSet.includes(value)) imageSet.push(value)
  }
  pushImage(link.image_url)
  if (Array.isArray(link.images)) {
    for (const image of link.images) {
      if (isRecord(image)) pushImage(image.url ?? image.src ?? image.image_url)
      else pushImage(image)
    }
  }
  const imgPattern = /<img[^>]+(?:data-original|src)=["']([^"']+)["']/gi
  let match: RegExpExecArray | null
  while ((match = imgPattern.exec(rawText)) !== null) pushImage(match[1])
  return {
    linkId,
    title: typeof link.title === 'string' ? link.title.trim() : '',
    description: typeof link.description === 'string' ? cleanHtml(link.description) : '',
    text,
    author: typeof user?.username === 'string' ? user.username : '',
    authorAvatar: typeof user?.avatar === 'string' ? user.avatar : '',
    images: imageSet,
    url: `https://www.xiaoheihe.cn/app/bbs/link/${linkId}`
  }
}

/** 小黑盒 CDN 约定：带查询参数的图片地址末尾加反斜杠可跳过压缩，拿到原图 */
export const optimizeXiaoHeiHeImageUrl = (url: string): string => url.includes('?') ? `${url}\\` : url

const fetchXiaoHeiHePost = async (linkId: string, cookie: string): Promise<XiaoHeiHePost | undefined> => {
  const params = new URLSearchParams(buildXiaoHeiHeParams(linkId))
  const response = await new Networks({
    url: `${XHH_LINK_TREE}?${params.toString()}`,
    headers: {
      'User-Agent': XHH_UA,
      Referer: XHH_REFERER,
      ...(cookie ? { Cookie: cookie } : {})
    },
    timeout: 15000
  }).getData<unknown>()
  return normalizeXiaoHeiHePost(response, linkId)
}

export class XiaoHeiHe extends Base {
  workType?: ParseWorkType

  async parse (data: XiaoHeiHeIdData, context?: ParseExecutionContext): Promise<ParseAttempt> {
    ;(Config.app.parseTip || Config.xiaoheihe.tip) && await this.e!.reply!('检测到小黑盒链接，开始解析')

    let post: XiaoHeiHePost | undefined
    try {
      post = await fetchXiaoHeiHePost(data.linkId, Config.xiaoheihe.cookie || '')
    } catch (error) {
      vpLogger.warn('[小黑盒] 帖子接口请求失败', error)
    }
    if (!post) {
      await this.e!.reply!('小黑盒帖子解析失败，请检查链接是否正确或 Cookie 是否过期')
      return parseUnresolved(`小黑盒帖子取数失败: ${data.linkId}`)
    }

    this.workType = post.images.length > 0 ? 'gallery' : 'article'
    let producedOutput = false

    const sendCard = async (signal: AbortSignal): Promise<void> => {
      if (signal.aborted) return
      const img = await Render('xiaoheihe/info', {
        title: post!.title || post!.description || '小黑盒帖子',
        author: post!.author,
        authorAvatar: post!.authorAvatar,
        description: post!.text || post!.description,
        imageCount: post!.images.length,
        url: post!.url
      })
      const result = await this.e!.reply!(img)
      if (!signal.aborted && wasMessageSent(result)) producedOutput = true
    }

    const sendImages = post.images.length > 0
      ? async (signal: AbortSignal): Promise<void> => {
        if (signal.aborted) return
        const segments = post!.images.slice(0, 9).map(url => segment.image(optimizeXiaoHeiHeImageUrl(url)))
        if (segments.length === 0) return
        const result = await this.e!.reply!(segments)
        if (!signal.aborted && wasMessageSent(result)) {
          producedOutput = true
          for (let i = 0; i < segments.length; i += 1) reportMedia({ kind: 'image' })
        }
      }
      : undefined

    await runMediaTasks({
      poster: sendCard,
      image: sendImages
    }, {
      context,
      onTaskFailure: ({ task, error }) => {
        const taskLabel = task === 'image' ? '图片发送' : '信息卡渲染与发送'
        vpLogger.error(`[小黑盒] ${taskLabel}任务失败`, error)
      }
    })

    if (!producedOutput) return parseUnresolved('小黑盒帖子没有产生可发送内容')
    return parseSucceeded()
  }
}
