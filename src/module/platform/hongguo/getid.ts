import { Networks } from '@/module/utils/Network/index'
import { isRecord } from '@/module/utils/primitives/record'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'

/** 红果短剧 H5 分享页请求 UA */
export const HONGGUO_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'

/** 红果短剧分享链接里解析出的页面数据 */
export interface HongguoShareData {
  /** 跟随 302 之后的落地页地址 */
  finalUrl: string
  /** 落地页 SSR 内嵌的 pageData */
  pageData: Record<string, unknown>
}

const unescapeHtml = (str: string): string =>
  str
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const parseSharePage = (html: string): Record<string, unknown> | undefined => {
  const re = /data-fn-args="([^"]*)"/g
  let matched: RegExpExecArray | null
  while ((matched = re.exec(html)) !== null) {
    const raw = matched[1]
    if (!raw) continue
    try {
      const args: unknown = JSON.parse(unescapeHtml(raw))
      if (Array.isArray(args) && args[1] === 'pageData' && isRecord(args[2])) return args[2]
    } catch {
      continue
    }
  }
  return undefined
}

/**
 * 抓取红果短剧分享页并解析 SSR 内嵌的 pageData。
 * @param url 红果分享链接（短链 novelquickapp.com/s/xxx 或已展开的 h5 直链）
 * @returns 成功时携带落地页地址与 pageData，无法解析时为 unresolved
 */
export async function GetHongguoShare (url: string): Promise<ParseAttempt<HongguoShareData>> {
  const response = await new Networks({
    url,
    headers: { 'User-Agent': HONGGUO_UA },
    type: 'text',
    timeout: 15000
  }).request()

  const html = typeof response.data === 'string' ? response.data : String(response.data ?? '')
  const finalUrl = String((response.request as { res?: { responseUrl?: string } } | undefined)?.res?.responseUrl || url)
  const pageData = parseSharePage(html)
  if (!pageData) return parseUnresolved(`红果分享页未返回可解析数据（可能链接已失效）: ${url}`)

  return parseSucceeded({ finalUrl, pageData })
}
