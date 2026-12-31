/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/**
 * 红果短剧单条评论
 */
export interface HongguoCommentItem {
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
  /** 评论时间（毫秒时间戳） */
  createTime: number
}

/**
 * 红果短剧评论组件属性接口
 */
export interface HongguoCommentData {
  /** 剧名 */
  title: string
  intro: string
  /** 剧集封面图片URL */
  cover: string
  /** 评论数量（作品评论总数） */
  CommentLength: number
  /** 点赞数量 */
  likeCount: number
  /** 播放数量 */
  playCount: number
  /** 热度 */
  popularity: number
  /** 评论数据 */
  CommentsData: HongguoCommentItem[]
}
