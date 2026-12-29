import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'

/** TikTok 链接解析结果 */
export interface TikTokLinkData {
  /** 规范化后的分享链接（抓取页面时跟随跳转） */
  url: string
}

const TIKTOK_LINK = /^https?:\/\/(?:[\w-]+\.)*tiktok\.com\//i

/**
 * 校验并规范化 TikTok 分享链接
 * @param url 分享链接
 * @returns 成功时携带规范化链接，无法识别时为 unresolved
 */
export function GetTikTokLink (url: string): ParseAttempt<TikTokLinkData> {
  const normalized = url.trim()
  if (!TIKTOK_LINK.test(normalized)) return parseUnresolved(`不是 TikTok 链接: ${url}`)
  return parseSucceeded({ url: normalized })
}
