/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/**
 * YouTube 视频信息组件属性接口
 */
export interface YouTubeInfoData {
  /** 视频标题 */
  title: string
  /** 作者昵称 */
  author: string
  /** 作者头像（已转 data URL） */
  authorAvatar: string
  /** 封面（已转 data URL） */
  cover: string
  /** 视频时长（秒） */
  durationSeconds: number
  /** 播放量 */
  viewCount: number
  /** 视频宽 */
  width: number
  /** 视频高 */
  height: number
  /** 视频简介 */
  description: string
  /** 视频 ID */
  mediaId: string
  /** 规范化后的分享链接 */
  shareUrl: string
}
