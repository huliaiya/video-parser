/** 「YouTube配置」分组：YouTube 解析开关与解析提示。 */
import { divider, group, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const youtube: GuobaSchema[] = [
  group('YouTube配置'),
  divider('YouTube解析'),
  sw('youtube.switch', 'YouTube解析开关', 'YouTube 链接解析开关，受「视频解析工具总开关」影响'),
  sw('youtube.tip', 'YouTube解析提示', 'YouTube解析提示，发送提示信息：“检测到 YouTube 链接，开始解析”')
]
