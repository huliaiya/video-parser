/** 「网易云音乐配置」分组：网易云音乐解析开关与解析提示。 */
import { divider, group, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const netease: GuobaSchema[] = [
  group('网易云音乐配置'),
  divider('网易云音乐解析'),
  sw('netease.switch', '网易云音乐解析开关', '网易云音乐链接解析开关，受「视频解析工具总开关」影响'),
  sw('netease.tip', '网易云音乐解析提示', '网易云音乐解析提示，发送提示信息：“检测到网易云音乐链接，开始解析”')
]
