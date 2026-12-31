/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/**
 * 回森评论组件属性接口
 */
export interface HuisenCommentData {
  /** 作品文案 */
  title: string
  /** 作者昵称 */
  authorName: string
  /** 作者头像 URL */
  authorAvatar?: string
  /** 评论数量（作品评论总数） */
  CommentLength: number
  /** 点赞数量 */
  likeCount?: number
  /** 观看次数 */
  viewCount?: number
  /** 弹幕数量 */
  danmuCount?: number
  /** 分享次数 */
  shareCount?: number
  /** 分享链接 */
  share_url: string
  /** 评论数据 */
  CommentsData: HuisenCommentItem[]
}

/**
 * 回森单条评论数据
 */
export interface HuisenCommentItem {
  /** 评论ID */
  cmtId: string
  /** 用户昵称 */
  nickname: string
  /** 用户头像 URL */
  headUrl: string
  /** 评论内容 */
  content: string
  /** 点赞数 */
  likeCnt: number
  /** 创建时间戳（毫秒） */
  createTime: number
  /** 是否作者本人 */
  isAuthor?: boolean
  /** 回复数 */
  replyCnt?: number
}
