/** 「Instagram配置」分组：Instagram 视频解析开关、解析提示与评论抓取条数。 */
import { divider, group, num, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const instagram: GuobaSchema[] = [
  group('Instagram配置'),
  divider('Instagram解析'),
  sw('instagram.switch', 'Instagram解析开关', '受总开关影响；访问 Instagram 需在「请求配置」里开启代理'),
  sw('instagram.tip', 'Instagram解析提示', 'Instagram解析提示，发送提示信息：“检测到 Instagram 链接，开始解析”'),
  num('instagram.numcomment', '评论获取条数', 0, 50, '条', 'Instagram 视频信息卡里附带的评论条数，填 0 表示不获取评论；需「Instagram解析开关」打开')
]
