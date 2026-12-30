/** 「小黑盒配置」分组：小黑盒解析开关、解析提示与可选 Cookie。 */
import { divider, group, input, sw } from '@/module/guoba/helpers'

import type { GuobaSchema } from '@/types/guoba'

export const xiaoheihe: GuobaSchema[] = [
  group('小黑盒配置'),
  divider('小黑盒解析'),
  sw('xiaoheihe.switch', '小黑盒解析开关', '小黑盒链接解析开关，受「视频解析工具总开关」影响'),
  sw('xiaoheihe.tip', '小黑盒解析提示', '小黑盒解析提示，发送提示信息：“检测到小黑盒链接，开始解析”'),
  input('xiaoheihe.cookie', '小黑盒 Cookie', '可选。帖子接口提示风控/验证码时，填写浏览器访问 xiaoheihe.cn 的 Cookie')
]
