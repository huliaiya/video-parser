/** 「红果短剧配置」分组：红果短剧解析开关与解析提示。 */
import { divider, group, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const hongguo: GuobaSchema[] = [
  group('红果短剧配置'),
  divider('红果短剧解析'),
  sw('hongguo.switch', '红果短剧解析开关', '受总开关影响'),
  sw('hongguo.tip', '红果短剧解析提示', '红果短剧解析提示，发送提示信息：“检测到红果短剧链接，开始解析”')
]
