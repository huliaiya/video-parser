import { defineTemplate } from '@karinjs/template-react'

import { NeteaseInfo } from './components/NeteaseInfo'
import type { NeteaseInfoData } from './components/types'

export default defineTemplate<NeteaseInfoData>({
  name: '网易云音乐信息',
  description: '网易云音乐信息展示模板',
  component: NeteaseInfo,
  validate: (data): data is NeteaseInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
