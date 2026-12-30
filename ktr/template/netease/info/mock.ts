/**
 * 「网易云音乐信息」(`netease/info`) 的开发面板 mock。
 */
import { mockCover } from '../../_mock/media'

import type { NeteaseInfoData } from './components/types'

export const mockNeteaseInfoData: NeteaseInfoData = {
  title: '晴天',
  artists: ['周杰伦'],
  album: '叶惠美',
  cover: mockCover('网易云', 210),
  durationMs: 269000,
  lyric: '故事的小黄花\n从出生那年就飘着',
  shareUrl: 'https://music.163.com/song?id=186016'
}
