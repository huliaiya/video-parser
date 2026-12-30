import type { AppConfig } from './app'
import type { BilibiliConfig } from './bilibili'
import type { CookiesConfig } from './cookies'
import type { DouyinConfig } from './douyin'
import type { FacebookConfig } from './facebook'
import type { HongguoConfig } from './hongguo'
import type { HuisenConfig } from './huisen'
import type { InstagramConfig } from './instagram'
import type { KuaishouConfig } from './kuaishou'
import type { NeteaseConfig } from './netease'
import type { PushlistConfig } from './pushlist'
import type { RequestConfig } from './request'
import type { TikTokConfig } from './tiktok'
import type { XiaoHeiHeConfig } from './xiaoheihe'
import type { YouTubeConfig } from './youtube'
import type { UploadConfig } from './upload'
import type { XiaohongshuConfig } from './xiaohongshu'

export type { DanmakuFontSize, PermissionValue, VerticalMode, VideoCodec, VideoQuality } from '@/types/platform'
export type { AmbientCoverConfig, AppConfig, UpdateNotifyChannel } from './app'
export type {
  BilibiliCdnMode,
  BilibiliConfig,
  BilibiliDynamicType,
  BilibiliLiveConfig,
  BilibiliPushConfig
} from './bilibili'
export type { CookiesConfig } from './cookies'
export type { DouyinConfig, DouyinLiveConfig, DouyinPushConfig } from './douyin'
export type { FacebookConfig } from './facebook'
export type { HongguoConfig } from './hongguo'
export type { HuisenConfig } from './huisen'
export type { InstagramConfig } from './instagram'
export type { KuaishouConfig } from './kuaishou'
export type { NeteaseConfig } from './netease'
export type { BilibiliPushItem, DouyinPushItem, PushlistConfig } from './pushlist'
export type { AmagiConfig, ProxyAuth, ProxyConfig, RequestConfig, ResolvedProxy } from './request'
export type { TikTokConfig } from './tiktok'
export type { XiaoHeiHeConfig } from './xiaoheihe'
export type { YouTubeConfig } from './youtube'
export type { UploadConfig } from './upload'
export type { XiaohongshuConfig } from './xiaohongshu'

export type ConfigSource = 'config' | 'default_config'

export interface PluginConfigMap {
  app: AppConfig
  bilibili: BilibiliConfig
  cookies: CookiesConfig
  douyin: DouyinConfig
  kuaishou: KuaishouConfig
  huisen: HuisenConfig
  hongguo: HongguoConfig
  facebook: FacebookConfig
  instagram: InstagramConfig
  tiktok: TikTokConfig
  youtube: YouTubeConfig
  xiaoheihe: XiaoHeiHeConfig
  netease: NeteaseConfig
  pushlist: PushlistConfig
  request: RequestConfig
  upload: UploadConfig
  xiaohongshu: XiaohongshuConfig
}

export type ConfigName = keyof PluginConfigMap
