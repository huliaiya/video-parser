/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/** 视频信息卡里的一条评论 */
export interface FacebookInfoComment {
  /** 作者昵称 */
  author: string
  /** 作者头像（已转 data URL） */
  authorAvatar: string
  /** 评论正文 */
  text: string
  /** 点赞数 */
  likes: number
  /** 评论时间（秒级时间戳） */
  createdTime: number
}

/**
 * Facebook 视频信息组件属性接口
 */
export interface FacebookInfoData {
  /** 视频文案 / 标题 */
  title: string
  /** 作者昵称 */
  author: string
  /** 作者头像 URL */
  authorAvatar: string
  /** 封面图 URL */
  cover: string
  /** 时长（毫秒） */
  durationMs: number
  /** 点赞数 */
  likeCount: number
  /** 评论数 */
  commentCount: number
  /** 分享数 */
  shareCount: number
  /** 视频宽 */
  width: number
  /** 视频高 */
  height: number
  /** 视频 ID */
  videoId: string
  /** 规范化后的分享链接 */
  shareUrl: string
  /** 评论区（最多 facebook.numcomment 条） */
  comments?: FacebookInfoComment[]
}
