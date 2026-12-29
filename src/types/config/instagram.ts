export interface InstagramConfig {
  switch?: boolean
  /** 解析提示：检测到 Instagram 链接，开始解析 */
  tip?: boolean
  /** 视频信息卡里最多附带几条评论，0 表示不获取评论 */
  numcomment?: number
}
