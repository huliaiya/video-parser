/**
 * 「Instagram 视频信息」(`instagram/info`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/instagram/parse/instagram.ts 的 normalizeInstagramPost 输出：
 * 数值是接口原始数字，模板自己格式化千分位；封面与头像用离线占位图。
 */
import { mockAvatar, mockCover } from '../../_mock/media'
import type { InstagramInfoData } from './components/types'

export const instagramInfoBasic: InstagramInfoData = {
  title: 'Comment "Lights" if you want it 🤩#usa',
  author: 'darren_wwtkins',
  authorAvatar: mockAvatar('darren', 220),
  cover: mockCover('Lights', 220),
  likeCount: 5079,
  commentCount: 24,
  width: 720,
  height: 1280,
  mediaId: '4062306642285625214',
  shareUrl: 'https://www.instagram.com/reel/DhgNl4-JP9-/',
  takenAt: 1798484741,
  comments: [
    {
      author: 'wahyu_anto',
      authorAvatar: mockAvatar('wahyu', 120),
      text: 'mast',
      likes: 0,
      createdTime: 1798536145
    },
    {
      author: 'dhevi_fr',
      authorAvatar: mockAvatar('dhevi', 120),
      text: 'Ihh mantap',
      likes: 3,
      createdTime: 1798531671
    }
  ]
}
