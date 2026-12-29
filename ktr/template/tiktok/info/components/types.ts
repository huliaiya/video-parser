/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/** 信息卡评论区里的一条评论 */
export interface TikTokInfoComment {
  /** 作者昵称 */
  author: string
  /** 作者头像（已转 data URL） */
  authorAvatar: string
  /** 评论正文 */
  text: string
  /** 点赞数 */
  likes: number
}

/**
 * TikTok 视频信息组件属性接口
 */
export interface TikTokInfoData {
  /** 视频文案 / 标题 */
  title: string
  /** 作者昵称 */
  author: string
  /** 作者头像 URL（data URL） */
  authorAvatar: string
  /** 视频封面 URL（data URL） */
  cover: string
  /** 点赞数 */
  likeCount: number
  /** 评论数 */
  commentCount: number
  /** 分享数 */
  shareCount: number
  /** 收藏数 */
  collectCount: number
  /** 播放数 */
  playCount: number
  width: number
  height: number
  mediaId: string
  shareUrl: string
  /** 发布时间（秒级时间戳） */
  createTime: number
  musicTitle?: string
  musicAuthor?: string
  /** 评论区（最多 tiktok.numcomment 条） */
  comments?: TikTokInfoComment[]
}
