import { parseSucceeded, parseUnresolved, type ParseAttempt } from '@/module/utils/parse/parse-outcome'

/** 网易云音乐链接解析结果 */
export interface NeteaseLinkData {
  /** 歌曲 ID */
  songId: string
  /** 规范化后的链接 */
  url: string
}

const NETEASE_ID_PATTERN = /[?&]id=(\d+)/
const NETEASE_SHORT_LINK = /https?:\/\/(?:163cn\.tv|y\.music\.163\.com\/[a-z]+\/)\S+/i
const NETEASE_HOST_PATTERN = /(?:^|\/\/)(?:music\.163\.com|y\.music\.163\.com|163cn\.tv)\//i

/** 从网易云链接中提取歌曲 ID */
export const GetNeteaseID = (url: string): ParseAttempt<NeteaseLinkData> => {
  const normalized = url.trim()
  if (!NETEASE_HOST_PATTERN.test(normalized)) return parseUnresolved(`不是网易云音乐链接: ${url}`)
  const match = NETEASE_ID_PATTERN.exec(normalized)
  if (!match?.[1]) return parseUnresolved(`网易云链接里取不到歌曲 ID: ${url}`)
  return parseSucceeded({ songId: match[1], url: normalized })
}

/** 短链判定，供入口层决定是否要走网络还原 */
export const isNeteaseShortLink = (url: string): boolean => NETEASE_SHORT_LINK.test(url.trim())
