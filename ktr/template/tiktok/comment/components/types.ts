/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/** 一条评论 */
export interface TikTokCommentItem {
  /** 评论ID */
  id: string
  /** 用户昵称 */
  author: string
  /** 用户头像 URL（data URL） */
  authorAvatar: string
  /** 评论内容 */
  text: string
  /** 点赞数 */
  likes: number
  /** 创建时间戳（秒） */
  createTime: number
  /** IP 标签 */
  ipLabel?: string
  /** 回复数 */
  replyCount?: number
}

/**
 * TikTok 评论模板数据
 */
export interface TikTokCommentData {
  /** 作品类型：视频/图集 */
  Type: '视频' | '图集'
  /** 评论数量（作品评论总数） */
  CommentLength: number
  /** 点赞数 */
  likeCount: number
  /** 分享数 */
  shareCount: number
  /** 收藏数 */
  collectCount: number
  /** 播放数 */
  playCount: number
  /** 作者昵称 */
  Author: string
  /** 作者头像 */
  AuthorAvatar?: string
  /** 发布时间戳（秒） */
  CreateTime: number
  /** 作品文案 */
  title: string
  /** 分享链接 */
  share_url: string
  /** 作品封面（data URL） */
  cover?: string
  /** 评论数据列表 */
  CommentsData: TikTokCommentItem[]
}
