import { defineTemplate } from '@karinjs/template-react'

import { TikTokComment } from './components/TikTokComment'
import type { TikTokCommentData } from './components/types'

export default defineTemplate({
  name: '评论区',
  description: 'TikTok 作品评论区展示模板',
  component: TikTokComment,
  validate: (data): data is TikTokCommentData => typeof data === 'object' && data !== null && typeof (data as any).share_url === 'string'
})
