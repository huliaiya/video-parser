import { defineTemplate } from '@karinjs/template-react'

import { HuisenComment } from './components/Comment'
import type { HuisenCommentData } from './components/types'

export default defineTemplate({
  name: '评论列表',
  description: '回森作品评论列表展示模板',
  component: HuisenComment,
  validate: (data): data is HuisenCommentData => typeof data === 'object' && data !== null && typeof (data as any).share_url === 'string'
})
