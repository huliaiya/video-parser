/**
 * Facebook 评论取数（GraphQL）。
 *
 * 分享页 HTML 里只内嵌了一条「精选评论 peek」，完整评论列表要 POST 到
 * `/api/graphql/` 的 CommentsListComponentsPaginationQuery。匿名会话（av=0）即可访问，
 * 每页 10 条 + 游标翻页；doc_id 会被 Facebook 轮换，取不到就返回空数组，信息卡照常发。
 */
import { Networks } from '@/module/utils/Network/index'
import { isRecord, readPath } from '@/module/utils/primitives/record'
import { vpLogger } from '@/module/utils/primitives/logger'

const GRAPHQL_URL = 'https://www.facebook.com/api/graphql/'
const COMMENTS_DOC_ID = '27806180149070312'
const COMMENTS_FRIENDLY_NAME = 'CommentsListComponentsPaginationQuery'
const COMMENTS_INTENT_TOKEN = 'REVERSE_CHRONOLOGICAL_UNFILTERED_INTENT_V1'
const COMMENTS_FEED_LOCATION = 'POST_PERMALINK_DIALOG'
/** 游标异常时防止死循环：每页 10 条，上限 50 条最多也就翻 5 页 */
const MAX_PAGES = 20

/** 评论 GraphQL 变量里固定的那组 relay provider 开关（缺了 FB 会报 missing_required_variable_value） */
const COMMENT_PROVIDER_VARS = {
  __relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider: 'ORIGINAL',
  __relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider: false,
  __relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider: false,
  __relay_internal__pv__IsWorkUserrelayprovider: false
} as const

/** 模板 `facebook/info` 的一条评论 */
export interface FacebookCommentItem {
  /** 作者昵称 */
  author: string
  /** 作者头像 URL */
  authorAvatar: string
  /** 评论正文 */
  text: string
  /** 点赞数（所有心情之和） */
  likes: number
  /** 评论时间（秒级时间戳） */
  createdTime: number
}

const asNumber = (value: unknown): number => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN
  return Number.isFinite(n) ? n : 0
}

/**
 * 单条评论节点 → 模板评论项；没有正文或不是评论节点时返回 undefined
 * @param raw GraphQL edges[].node
 * @returns 评论项或 undefined
 */
export const toFacebookCommentItem = (raw: unknown): FacebookCommentItem | undefined => {
  if (!isRecord(raw)) return undefined
  const node = raw
  const text = readPath(node, ['body', 'text'])
  if (typeof text !== 'string' || !text) return undefined

  const author = readPath(node, ['author', 'name'])
  const avatar = readPath(node, ['author', 'profile_picture_depth_0', 'uri'])
  const reactionEdges = readPath(node, ['feedback', 'top_reactions', 'edges'])
  let likes = 0
  if (Array.isArray(reactionEdges)) {
    for (const edge of reactionEdges) {
      const count = asNumber(readPath(edge, ['reaction_count']))
      if (count > 0) likes += count
    }
  }
  if (likes === 0) likes = asNumber(readPath(node, ['feedback', 'reactors', 'count_reduced']))

  return {
    author: typeof author === 'string' ? author : '',
    authorAvatar: typeof avatar === 'string' ? avatar : '',
    text,
    likes,
    createdTime: asNumber(node['created_time'])
  }
}

interface FacebookCommentsPage {
  comments: FacebookCommentItem[]
  nextCursor?: string
}

/**
 * 取一页评论
 * @param feedbackId 页面内嵌的 feedback_id
 * @param cursor 上一页的 end_cursor，第一页为 undefined
 * @param referer 评论所在页面的地址
 * @returns 本页评论与下一页游标
 */
const fetchCommentsPage = async (
  feedbackId: string,
  cursor: string | undefined,
  referer: string
): Promise<FacebookCommentsPage> => {
  const response = await new Networks({
    url: GRAPHQL_URL,
    method: 'POST',
    headers: {
      'user-agent': 'Mozilla/5.0',
      'content-type': 'application/x-www-form-urlencoded',
      'x-fb-friendly-name': COMMENTS_FRIENDLY_NAME,
      origin: 'https://www.facebook.com',
      referer
    },
    body: buildFacebookCommentsBody(feedbackId, cursor),
    type: 'text',
    timeout: 20000,
    maxRetries: 0
  }).request()

  const payload: unknown = typeof response.data === 'string' ? JSON.parse(response.data) : response.data
  if (isRecord(payload) && payload.errors) {
    vpLogger.warn(`[Facebook] 评论接口返回错误：${JSON.stringify(payload.errors).slice(0, 200)}`)
  }

  const connection = readPath(payload, [
    'data', 'node', 'comment_rendering_instance_for_feed_location', 'comments'
  ])
  const edges = readPath(connection, ['edges'])
  const comments = (Array.isArray(edges) ? edges : [])
    .map(edge => toFacebookCommentItem(readPath(edge, ['node'])))
    .filter((item): item is FacebookCommentItem => Boolean(item))

  const nextCursor = readPath(connection, ['page_info', 'end_cursor'])
  return {
    comments,
    nextCursor: typeof nextCursor === 'string' && nextCursor ? nextCursor : undefined
  }
}

/**
 * 拉取作品评论（最多 `limit` 条）
 *
 * 任何失败都吞掉并返回已有结果：评论只是信息卡的附加内容，不能让它拖垮整次解析。
 * @param feedbackId 页面内嵌的 feedback_id
 * @param limit 最多取多少条
 * @param referer 评论所在页面的地址
 * @returns 评论列表
 */
export const fetchFacebookComments = async (
  feedbackId: string,
  limit: number,
  referer = 'https://www.facebook.com/'
): Promise<FacebookCommentItem[]> => {
  if (!feedbackId || limit <= 0) return []
  const items: FacebookCommentItem[] = []
  let cursor: string | undefined

  for (let page = 0; page < MAX_PAGES && items.length < limit; page++) {
    try {
      const result = await fetchCommentsPage(feedbackId, cursor, referer)
      items.push(...result.comments)
      if (!result.nextCursor) break
      cursor = result.nextCursor
    } catch (error) {
      vpLogger.warn(`[Facebook] 评论获取失败（第 ${page + 1} 页），只显示已拿到的 ${items.length} 条`, error)
      break
    }
  }

  return items.slice(0, limit)
}

/** 供单测验证 GraphQL 请求体形状 */
export const buildFacebookCommentsBody = (feedbackId: string, cursor: string | undefined): string =>
  new URLSearchParams({
    av: '0',
    __user: '0',
    __a: '1',
    fb_dtsg: '',
    doc_id: COMMENTS_DOC_ID,
    variables: JSON.stringify({
      commentsAfterCount: -1,
      commentsAfterCursor: cursor ?? null,
      commentsBeforeCount: null,
      commentsBeforeCursor: null,
      commentsIntentToken: COMMENTS_INTENT_TOKEN,
      feedLocation: COMMENTS_FEED_LOCATION,
      focusCommentID: null,
      scale: 2,
      useDefaultActor: false,
      id: feedbackId,
      ...COMMENT_PROVIDER_VARS
    })
  }).toString()
