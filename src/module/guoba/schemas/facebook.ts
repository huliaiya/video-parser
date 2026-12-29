/** 「Facebook配置」分组：Facebook 视频解析开关与解析提示。 */
import { divider, group, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const facebook: GuobaSchema[] = [
  group('Facebook配置'),
  divider('Facebook解析'),
  sw('facebook.switch', 'Facebook解析开关', '受总开关影响；访问 Facebook 需在「请求配置」里开启代理'),
  sw('facebook.tip', 'Facebook解析提示', 'Facebook解析提示，发送提示信息：“检测到 Facebook 链接，开始解析”')
]
