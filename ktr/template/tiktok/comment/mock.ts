/**
 * 「TikTok 评论图」(`tiktok/comment`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/tiktok/parse/tiktok.ts 的 Render 调用与评论接口的产出：
 * 评论的 `createTime` 是秒级时间戳、`likes` 是数字。
 */
import { mockAvatar } from '../../_mock/media'
import type { TikTokCommentData } from './components/types'

export const tiktokCommentBasic: TikTokCommentData = {
  Type: '视频',
  CommentLength: 1766,
  likeCount: 95700,
  shareCount: 43800,
  collectCount: 12401,
  playCount: 1500000,
  Author: '館長陳之漢',
  AuthorAvatar: mockAvatar('館長', 220),
  CreateTime: 1796536310,
  title: '教你如何做美食適合大家一起吃 #美食 #日常',
  share_url: 'https://www.tiktok.com/@power306787878/video/7716064655793261845',
  CommentsData: [
    {
      id: '7716075330775352071',
      author: '故人已成情追憶',
      authorAvatar: mockAvatar('故人', 120),
      text: '這道菜真的不錯，我比較喜歡吃乾的',
      likes: 6660,
      createTime: 1796538802,
      ipLabel: 'TW',
      replyCount: 0
    },
    {
      id: '7716075330775352072',
      author: 'wahyu_anto',
      authorAvatar: mockAvatar('wahyu', 120),
      text: 'Ihh mantap',
      likes: 3,
      createTime: 1796531671,
      ipLabel: '',
      replyCount: 2
    }
  ]
}
