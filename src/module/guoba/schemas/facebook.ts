/** 「Facebook配置」分组：Facebook 视频解析开关、解析提示与评论抓取条数。 */
import { divider, group, num, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const facebook: GuobaSchema[] = [
  group('Facebook配置'),
  divider('Facebook解析'),
  sw('facebook.switch', 'Facebook解析开关', '受总开关影响；访问 Facebook 需在「请求配置」里开启代理'),
  sw('facebook.tip', 'Facebook解析提示', 'Facebook解析提示，发送提示信息：“检测到 Facebook 链接，开始解析”'),
  num('facebook.numcomment', '评论获取条数', 0, 50, '条', 'Facebook 视频信息卡里附带的评论条数，填 0 表示不获取评论；需「Facebook解析开关」打开')
]
