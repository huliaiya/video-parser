/**
 * 「TikTok 视频信息」(`tiktok/info`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/tiktok/parse/tiktok.ts 的 normalizeTikTokItem 输出：
 * 数值是接口原始数字，模板自己格式化千分位；封面与头像用离线占位图。
 */
import { mockAvatar, mockCover } from '../../_mock/media'
import type { TikTokInfoData } from './components/types'

export const tiktokInfoBasic: TikTokInfoData = {
  title: '教你如何做美食適合大家一起吃 #美食 #日常',
  author: 'power306787878',
  authorAvatar: mockAvatar('power', 220),
  cover: mockCover('TikTok', 220),
  likeCount: 95700,
  commentCount: 1766,
  shareCount: 43800,
  collectCount: 12401,
  playCount: 1500000,
  width: 1080,
  height: 1920,
  mediaId: '7716064655793261845',
  shareUrl: 'https://www.tiktok.com/@power306787878/video/7716064655793261845',
  createTime: 1796536310,
  musicTitle: '原聲 - 館長陳之漢',
  musicAuthor: '館長陳之漢',
  comments: [
    {
      author: '故人已成情追憶',
      authorAvatar: mockAvatar('故人', 120),
      text: '這道菜真的不錯，我比較喜歡吃乾的',
      likes: 6660
    },
    {
      author: 'wahyu_anto',
      authorAvatar: mockAvatar('wahyu', 120),
      text: 'Ihh mantap',
      likes: 3
    },
    {
      author: '好棒棒喔',
      authorAvatar: mockAvatar('棒棒', 120),
      text: '你是在羵我嗎？',
      likes: 588
    }
  ]
}
