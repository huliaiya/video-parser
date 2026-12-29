/**
 * B站视频信息 WBI 兜底。
 *
 * amagi 的 `bilibili.videoInfo` 走不带 WBI 签名的 `/x/web-interface/view`：出口 IP 一旦被风控，
 * 这个接口直接 HTTP 412 / 平台码 -412（amagi 的 4 次退避重试也过不去）。同一条出口下
 * `/x/web-interface/wbi/view` 带上 WBI 签名仍能正常返回同一份 VideoInfoData，
 * 所以 -412 时改走它，其余失败照旧抛出。
 */
import { getWbiSign } from '@/module/platform/bilibili/gen-params'
import type { VideoInfoResponse } from '@/module/platform/bilibili/types'
import { AmagiError } from '@/module/utils/amagi/amagi-client'
import Config from '@/module/utils/config/Config'
import { Networks } from '@/module/utils/Network/index'
import { vpLogger } from '@/module/utils/primitives/logger'
import { isRecord, readPath } from '@/module/utils/primitives/record'

const WBI_VIDEO_INFO_URL = 'https://api.bilibili.com/x/web-interface/wbi/view'

/**
 * 这次失败是不是 videoInfo 被 B站风控拦下（-412）。
 * @param error 捕获到的异常
 * @returns 是 `AmagiError` 且平台码 -412 或 HTTP 412 时为 true
 */
export const isBilibiliVideoInfoRiskBlocked = (error: unknown): boolean => {
  if (!(error instanceof AmagiError)) return false
  const platformCode = Number(readPath(error.rawError, ['platform', 'code']))
  return platformCode === -412 || error.httpStatus === 412
}

/**
 * 用 WBI 签名的视频信息接口取一份与 amagi `videoInfo` 同形状的结果。
 * @param bvid 稿件 BV 号
 * @param cookie 签名与请求用的 cookie；空串表示匿名
 * @returns `.data.data` 为 VideoInfoData 的响应信封
 */
export const fetchVideoInfoByWbi = async (
  bvid: string,
  cookie: string = Config.cookies.bilibili
): Promise<VideoInfoResponse> => {
  const base = `${WBI_VIDEO_INFO_URL}?bvid=${encodeURIComponent(bvid)}`
  const sign = await getWbiSign()(base, cookie)
  const raw = await new Networks({
    url: `${base}${sign}`,
    headers: { Referer: 'https://www.bilibili.com/', Cookie: cookie },
    timeout: Config.request?.timeout || 15000,
    maxRetries: 0
  }).getData<unknown>()

  const code = readPath(raw, ['code'])
  if (code !== 0 || !isRecord(readPath(raw, ['data']))) {
    throw new Error(`B站 WBI 视频信息接口失败（code ${String(code)}）`)
  }
  return { data: raw } as VideoInfoResponse
}

/**
 * 调 amagi `videoInfo`，-412 时改用 WBI 签名接口再取一次。
 * @param bvid 稿件 BV 号
 * @param fetcher 原调用，原样执行以便沿用各调用点的请求配置
 * @param cookie WBI 兜底用的 cookie，缺省取配置里的 B站 cookie
 * @returns 同 amagi `videoInfo` 的成功响应
 */
export const fetchBilibiliVideoInfo = async (
  bvid: string,
  fetcher: () => Promise<unknown>,
  cookie?: string
): Promise<VideoInfoResponse> => {
  try {
    return await fetcher() as VideoInfoResponse
  } catch (error) {
    if (!isBilibiliVideoInfoRiskBlocked(error)) throw error
    vpLogger.warn(`[B站] videoInfo 命中风控（-412），改用 WBI 签名接口兜底获取: bvid=${bvid}`)
    return await fetchVideoInfoByWbi(bvid, cookie)
  }
}
