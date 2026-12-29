import { defineTemplate } from '@karinjs/template-react'

import { InstagramInfo } from './components/InstagramInfo'
import type { InstagramInfoData } from './components/types'

export default defineTemplate({
  name: '视频信息',
  description: 'Instagram 视频信息展示模板',
  component: InstagramInfo,
  validate: (data): data is InstagramInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
