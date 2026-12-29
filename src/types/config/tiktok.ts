export interface TikTokConfig {
  switch?: boolean
  /** 解析提示：检测到 TikTok 链接，开始解析 */
  tip?: boolean
  /** 视频信息卡与评论图里最多附带几条评论，0 表示不获取评论 */
  numcomment?: number
}
