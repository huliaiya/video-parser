/**
 * 「小黑盒帖子」(`xiaoheihe/info`) 的开发面板 mock。
 */
import { mockAvatar, mockCover } from '../../_mock/media'

import type { XiaoHeiHeInfoData } from './components/types'

export const mockData: XiaoHeiHeInfoData = {
  title: '小黑盒帖子标题',
  author: '小黑盒作者',
  authorAvatar: mockAvatar('作者', 220),
  text: '这里是帖子正文内容。',
  images: [mockCover('小黑盒', 210)],
  url: 'https://www.xiaoheihe.cn/app/bbs/link/123456'
}
