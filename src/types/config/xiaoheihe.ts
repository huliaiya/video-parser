export interface XiaoHeiHeConfig {
  switch?: boolean
  /** 解析提示：检测到小黑盒链接，开始解析 */
  tip?: boolean
  /** 小黑盒接口 Cookie（可选，接口要求登录态时填写） */
  cookie?: string
}
