import { defineTemplate } from '@karinjs/template-react'

import { FacebookInfo } from './components/FacebookInfo'
import type { FacebookInfoData } from './components/types'

export default defineTemplate({
  name: '视频信息',
  description: 'Facebook 视频信息展示模板',
  component: FacebookInfo,
  validate: (data): data is FacebookInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
