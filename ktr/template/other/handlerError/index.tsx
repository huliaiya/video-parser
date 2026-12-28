import { defineTemplate } from '@karinjs/template-react'

import { handlerError } from './components/handlerError'

export default defineTemplate({
  name: '错误页面',
  description: 'VP插件错误页面',
  component: handlerError
})
