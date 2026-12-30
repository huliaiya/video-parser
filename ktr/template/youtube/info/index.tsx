import { defineTemplate } from '@karinjs/template-react'

import { YouTubeInfo } from './components/YouTubeInfo'
import type { YouTubeInfoData } from './components/types'

export default defineTemplate({
  name: '视频信息',
  description: 'YouTube 视频信息展示模板',
  component: YouTubeInfo,
  validate: (data): data is YouTubeInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
