import { Networks, baseHeaders } from '@/module/utils/Network/index'
import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'

/** 网易云音乐链接解析结果 */
export interface NeteaseLinkData {
  /** 歌曲 ID */
  songId: string
  /** 规范化后的链接 */
  url: string
}

const NETEASE_ID_PATTERN = /[?&]id=(\d+)/
const NETEASE_HOST_PATTERN = /(?:^|\/\/)(?:music\.163\.com|y\.music\.163\.com|163cn\.tv)\//i

/** 从网易云链接中提取歌曲 ID；短链先跟随重定向拿到落地页再取 id */
export const GetNeteaseID = async (url: string): Promise<ParseAttempt<NeteaseLinkData>> => {
  const normalized = url.trim()
  if (!NETEASE_HOST_PATTERN.test(normalized)) return parseUnresolved(`不是网易云音乐链接: ${url}`)
  let candidate = normalized
  if (!NETEASE_ID_PATTERN.test(candidate)) {
    candidate = await new Networks({ url: normalized, headers: baseHeaders }).getLongLink()
  }
  const match = NETEASE_ID_PATTERN.exec(candidate)
  if (!match?.[1]) return parseUnresolved(`网易云链接里取不到歌曲 ID: ${url}`)
  return parseSucceeded({ songId: match[1], url: normalized })
}
