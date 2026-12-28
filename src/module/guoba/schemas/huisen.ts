/** 「回森配置」分组：回森解析开关、评论解析与评论数量、解析提示。 */
import { divider, group, num, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

/** 生效前提拼在 `bottomHelpMessage` 末尾：锅巴的 `getDisable` 没有字符串分支，schema 里的函数也过不了 JSON，联动置灰做不到 */
const PARSE_GATE = '，需「回森解析开关」打开才生效'
const COMMENT_GATE = '，需「回森解析开关」和「回森评论解析」都打开才生效'

export const huisen: GuobaSchema[] = [
  group('回森配置'),
  divider('回森解析'),
  sw('huisen.switch', '回森解析开关', '受总开关影响'),
  sw('huisen.comment', '回森评论解析', `回森评论获取并渲染成评论图${PARSE_GATE}`),
  num('huisen.numcomment', '评论解析数量', 0, 30, '条', `回森评论数量，范围1~30条；填 0 表示不发评论图${COMMENT_GATE}`),
  sw('huisen.tip', '回森解析提示', '回森解析提示，发送提示信息：“检测到回森链接，开始解析”')
]
