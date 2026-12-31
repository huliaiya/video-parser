/** 「红果短剧配置」分组：红果短剧解析开关、评论解析与评论数量、解析提示。 */
import { divider, group, num, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

const PARSE_GATE = '，需「红果短剧解析开关」打开才生效'
const COMMENT_GATE = '，需「红果短剧解析开关」和「红果短剧评论解析」都打开才生效'

export const hongguo: GuobaSchema[] = [
  group('红果短剧配置'),
  divider('红果短剧解析'),
  sw('hongguo.switch', '红果短剧解析开关', '受总开关影响'),
  sw('hongguo.comment', '红果短剧评论解析', `红果短剧评论获取并渲染成评论图${PARSE_GATE}`),
  num('hongguo.numcomment', '评论解析数量', 0, 30, '条', `红果短剧评论数量，范围1~30条；填 0 表示不发评论图${COMMENT_GATE}`),
  sw('hongguo.tip', '红果短剧解析提示', '红果短剧解析提示，发送提示信息：“检测到红果短剧链接，开始解析”')
]
