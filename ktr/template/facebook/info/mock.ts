/**
 * 「Facebook 视频信息」(`facebook/info`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/facebook/parse/facebook.ts 的 normalizeFacebookVideo 输出：
 * 数值是接口原始数字，模板自己格式化千分位；封面与头像用离线占位图。
 */
import { mockAvatar, mockCover } from '../../_mock/media'
import type { FacebookInfoData } from './components/types'

export const facebookInfoBasic: FacebookInfoData = {
  title: '【有歌】芊芊龍演唱歌曲《一点点》，甜美嗓音和粉色的裙摆，把整个舞台都染成了心动颜色 #芊芊龍 #有歌 #有歌2',
  author: '中国新歌声 SING CHINA',
  authorAvatar: mockAvatar('新歌声', 220),
  cover: mockCover('有歌', 220),
  durationMs: 28979,
  likeCount: 78488,
  commentCount: 212,
  shareCount: 1395,
  width: 1280,
  height: 720,
  videoId: '1139750258421213',
  shareUrl: 'https://www.facebook.com/reel/1139750258421213/',
  comments: [
    {
      author: 'Wahyu Anto',
      authorAvatar: mockAvatar('Wahyu', 120),
      text: 'What...is that true...its not water but ice...how cold is it',
      likes: 12,
      createdTime: 1798532543
    },
    {
      author: 'Dhevi Fransiska',
      authorAvatar: mockAvatar('Dhevi', 120),
      text: 'Ihh mantap',
      likes: 3,
      createdTime: 1798531671
    }
  ]
}
