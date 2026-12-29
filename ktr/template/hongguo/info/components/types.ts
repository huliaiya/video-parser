/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/**
 * 红果短剧剧集信息组件属性接口
 */
export interface HongguoInfoData {
  /** 剧名 */
  title: string
  /** 当前集（第几集） */
  currentEpisode: number
  /** 总集数 */
  totalEpisodes: number
  /** 分类 */
  category: string
  /** 热度 */
  popularity: number
  /** 播放数 */
  playCount: number
  /** 点赞数 */
  likeCount: number
  /** 视频宽度 */
  width: number
  /** 视频高度 */
  height: number
  /** 内容ID */
  bookId: string
  /** 当前集VID */
  vid: string
  /** 简介 */
  intro: string
  /** 剧集封面图片URL */
  cover: string
  /** 是否有 30 秒试看片段（决定是否渲染底部提示） */
  hasPreview: boolean
}
