/** 「TikTok配置」分组：TikTok 视频解析开关、解析提示与评论抓取条数。 */
import { divider, group, num, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const tiktok: GuobaSchema[] = [
  group('TikTok配置'),
  divider('TikTok解析'),
  sw('tiktok.switch', 'TikTok解析开关', '受总开关影响；访问 TikTok 需在「请求配置」里开启代理'),
  sw('tiktok.tip', 'TikTok解析提示', 'TikTok解析提示，发送提示信息：“检测到 TikTok 链接，开始解析”'),
  num('tiktok.numcomment', '评论获取条数', 0, 50, '条', 'TikTok 视频信息卡与评论图里附带的评论条数，填 0 表示不获取评论；需「TikTok解析开关」打开')
]
