import { defineTemplate } from '@karinjs/template-react'

import { TikTokInfo } from './components/TikTokInfo'
import type { TikTokInfoData } from './components/types'

export default defineTemplate({
  name: '视频信息',
  description: 'TikTok 视频信息展示模板',
  component: TikTokInfo,
  validate: (data): data is TikTokInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
