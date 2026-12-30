/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/** 网易云音乐信息组件属性接口 */
export interface NeteaseInfoData {
  /** 歌曲名 */
  title: string
  /** 歌手列表 */
  artists: string[]
  /** 专辑名 */
  album: string
  /** 专辑封面（data URL 或 URL） */
  cover: string
  /** 时长（毫秒） */
  durationMs: number
  /** 歌词摘录 */
  lyric: string
  /** 歌曲链接 */
  shareUrl: string
}
