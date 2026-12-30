/**
 * 「YouTube 视频信息」(`youtube/info`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/youtube/parse/youtube.ts 的归一化输出：时长是秒，
 * 播放数是接口原始数字，模板自己格式化；封面与头像用离线占位图。
 */
import { mockAvatar, mockCover } from '../../_mock/media'
import type { YouTubeInfoData } from './components/types'

export const youtubeInfoBasic: YouTubeInfoData = {
  title: 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
  author: 'Rick Astley',
  authorAvatar: mockAvatar('Rick', 220),
  cover: mockCover('YouTube', 210),
  durationSeconds: 213,
  viewCount: 1500000000,
  width: 3840,
  height: 2160,
  description: 'The official video for "Never Gonna Give You Up" by Rick Astley.',
  mediaId: 'dQw4w9WgXcQ',
  shareUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
}
