import { defineTemplate } from '@karinjs/template-react'

import { HongguoInfo } from './components/HongguoInfo'
import type { HongguoInfoData } from './components/types'

export default defineTemplate({
  name: '剧集信息',
  description: '红果短剧剧集信息展示模板',
  component: HongguoInfo,
  validate: (data): data is HongguoInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
