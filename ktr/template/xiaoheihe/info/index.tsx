import { defineTemplate } from '@karinjs/template-react'

import { XiaoHeiHeInfo } from './components/XiaoHeiHeInfo'
import type { XiaoHeiHeInfoData } from './components/types'

export default defineTemplate({
  name: '小黑盒帖子',
  description: '小黑盒帖子内容展示模板',
  component: XiaoHeiHeInfo,
  validate: (data): data is XiaoHeiHeInfoData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
