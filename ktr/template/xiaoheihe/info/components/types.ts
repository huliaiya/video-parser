/** 本模板的数据类型（路由 index.tsx 与 components/ 实现共用）。 */

/** 小黑盒帖子信息组件属性接口 */
export interface XiaoHeiHeInfoData {
  /** 帖子标题 */
  title: string
  /** 作者昵称 */
  author: string
  /** 作者头像 */
  authorAvatar: string
  /** 正文纯文本 */
  text: string
  /** 帖子图片（已转 data URL） */
  images: string[]
  /** 帖子链接 */
  url: string
}
