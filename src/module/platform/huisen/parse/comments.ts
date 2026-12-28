import { Networks } from '@/module/utils/Network/index'

const HUISEN_COMMENT_API = 'https://h5.getkwai.com/hey-comment-server/api/v1/comments'
const HUISEN_APP = 'highsheng'

/** 回森 H5 接口要求的手机 UA */
export const HUISEN_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
/** 回森 H5 接口的 Referer */
export const HUISEN_REFERER = 'https://h5.getkwai.com/'

/** 接口返回的图片（头像）包装 */
export interface HuisenUrlItem {
  url?: string
}

/** 接口原样返回的评论项 */
export interface HuisenRawComment {
  cmtId?: string | number
  nickName?: string
  headUrls?: HuisenUrlItem[]
  content?: string
  createTime?: number
  likeCnt?: number
  replyCnt?: number
  author?: boolean
}

interface HuisenCommentsPayload {
  rootCmts?: Array<string | number>
  cmtMap?: Record<string, HuisenRawComment>
  hasMore?: boolean
  nextCursor?: string
}

interface HuisenCommentsResponse {
  status?: number
  message?: string
  data?: HuisenCommentsPayload
}

/** 渲染回森评论模板的一条评论 */
export interface HuisenCommentItem {
  cmtId: string
  nickname: string
  headUrl: string
  content: string
  likeCnt: number
  createTime: number
  isAuthor: boolean
  replyCnt: number
}

const normalizeHuisenComment = (raw: HuisenRawComment): HuisenCommentItem => ({
  cmtId: String(raw.cmtId ?? ''),
  nickname: String(raw.nickName ?? ''),
  headUrl: raw.headUrls?.[0]?.url ?? '',
  content: String(raw.content ?? ''),
  likeCnt: Number(raw.likeCnt) || 0,
  createTime: Number(raw.createTime) || 0,
  isAuthor: raw.author === true,
  replyCnt: Number(raw.replyCnt) || 0
})

/**
 * 取回森作品评论（免登录）。
 *
 * 接口一页只给 9~10 条根评论，按 nextCursor 翻页直到凑够 limit 或没有更多。
 * 取数失败直接返回已取得的评论（可能为空），由调用方决定是否渲染评论图。
 *
 * @param itemId 作品 ID
 * @param limit 目标条数
 * @returns 归一化后的评论列表
 */
export async function fetchHuisenComments (itemId: string, limit: number): Promise<HuisenCommentItem[]> {
  if (limit <= 0) return []

  const comments: HuisenCommentItem[] = []
  let cursor = ''

  // 上限 10 页（≈100 条）兜底，避免接口异常返回同一个 cursor 时死循环
  for (let page = 0; page < 10 && comments.length < limit; page++) {
    const query = new URLSearchParams({ itemId, type: '0', cursor, app: HUISEN_APP })
    const response = await new Networks({
      url: `${HUISEN_COMMENT_API}?${query.toString()}`,
      headers: { 'User-Agent': HUISEN_UA, Referer: HUISEN_REFERER },
      timeout: 15000
    }).getData<HuisenCommentsResponse>()

    if (response?.status !== 0 || !response.data) break

    const payload = response.data
    for (const rawId of payload.rootCmts ?? []) {
      const raw = payload.cmtMap?.[String(rawId)]
      if (!raw) continue
      comments.push(normalizeHuisenComment(raw))
      if (comments.length >= limit) break
    }

    if (!payload.hasMore || !payload.nextCursor) break
    cursor = payload.nextCursor
  }

  return comments
}
