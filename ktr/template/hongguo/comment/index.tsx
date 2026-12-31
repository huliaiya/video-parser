import { defineTemplate } from '@karinjs/template-react'

import { HongguoComment } from './components/Comment'
import type { HongguoCommentData } from './components/types'

export default defineTemplate({
  name: '红果短剧评论图',
  description: '红果短剧作品评论列表展示模板',
  component: HongguoComment,
  validate: (data): data is HongguoCommentData => typeof data === 'object' && data !== null && typeof (data as any).title === 'string'
})
