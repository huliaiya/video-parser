import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'

/** Facebook 视频链接解析结果 */
export interface FacebookLinkData {
  /** 规范化后的分享链接（抓取页面时跟随跳转） */
  url: string
}

const FACEBOOK_LINK = /^https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch|fb\.com)\//i

/**
 * 校验并规范化 Facebook 分享链接
 * @param url 分享链接
 * @returns 成功时携带规范化链接，无法识别时为 unresolved
 */
export function GetFacebookLink (url: string): ParseAttempt<FacebookLinkData> {
  const normalized = url.trim()
  if (!FACEBOOK_LINK.test(normalized)) return parseUnresolved(`不是 Facebook 链接: ${url}`)
  return parseSucceeded({ url: normalized })
}
