/**
 * 「红果短剧剧集信息」(`hongguo/info`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/hongguo/parse/hongguo.ts 的 Render 调用：
 * 数值是接口原始数字，模板自己格式化千分位；`hasPreview` 为 true 时渲染底部提示。
 */
import { mockCover } from '../../_mock/media'
import type { HongguoInfoData } from './components/types'

export const hongguoInfoBasic: HongguoInfoData = {
  title: '夏沫历险记',
  currentEpisode: 1,
  totalEpisodes: 106,
  category: '奇幻',
  popularity: 43926184,
  playCount: 919715,
  likeCount: 12453,
  width: 1280,
  height: 720,
  bookId: '7718854410486418494',
  vid: '7718854444678401049',
  intro: '末世强者夏沫携空间与异能，降临蛮荒兽人大陆。食无佳肴、居无定所的原始环境？难不倒征战过末日的女王。收服国宝熊猫掌勺解馋，骑乘白虎纵横原野，借鹰族之力探查四方。',
  cover: mockCover('夏沫历险记', 20),
  hasPreview: true
}
