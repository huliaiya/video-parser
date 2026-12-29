import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/module/utils/render/Render', () => ({ Render: vi.fn() }))

import {
  extractFacebookVideoUrls,
  normalizeFacebookVideo
} from '../../src/module/platform/facebook/parse/facebook'
import { GetFacebookLink } from '../../src/module/platform/facebook/getid'

const SAMPLE_HTML = `<!doctype html><html><head>
<meta property="og:title" content="【有歌】芊芊龍演唱歌曲《一点点》 | 中国新歌声 SING CHINA | Facebook" />
<meta property="og:video" content="https://video-nrt6-1.xx.fbcdn.net/o1/v/t2/f2/m412/a.mp4?_nc_cat=101&amp;bitrate=421175&amp;tag=sve_sd" />
<meta property="og:image" content="https://scontent-nrt6-1.xx.fbcdn.net/cover.jpg" />
<meta property="og:video:width" content="1280" />
<meta property="og:video:height" content="720" />
<link rel="canonical" href="https://www.facebook.com/reel/1139750258421213/" />
</head><body><script>
video_versions:[{url:"https://video-nrt1-3.xx.fbcdn.net/o1/v/t2/f2/m366/b.mp4?_nc_cat=110\\u0026bitrate=1428272\\u0026tag=dash_h264-basic-gen2_720p",type:1}],subtitle_urls:{},video_duration:28979,like_count:78488,comment_count:212,share_count:1395,user:{name:"中国新歌声 SING CHINA",profile_pic_url:"https://scontent-nrt6-1.xx.fbcdn.net/avatar.jpg"}
</script></body></html>`

describe('Facebook 分享页解析', () => {
  it('优先取 video_versions 里码率最高的直链，并补全信息', () => {
    const info = normalizeFacebookVideo(SAMPLE_HTML, 'https://www.facebook.com/share/v/1T2uXYPkLv/')
    expect(info).toBeDefined()
    expect(info!.videoUrl).toContain('b.mp4')
    expect(info!.videoUrls).toHaveLength(1)
    expect(info!.title).toBe('【有歌】芊芊龍演唱歌曲《一点点》 | 中国新歌声 SING CHINA')
    expect(info!.cover).toBe('https://scontent-nrt6-1.xx.fbcdn.net/cover.jpg')
    expect(info!.durationMs).toBe(28979)
    expect(info!.likeCount).toBe(78488)
    expect(info!.commentCount).toBe(212)
    expect(info!.shareCount).toBe(1395)
    expect(info!.author).toBe('中国新歌声 SING CHINA')
    expect(info!.authorAvatar).toBe('https://scontent-nrt6-1.xx.fbcdn.net/avatar.jpg')
    expect(info!.width).toBe(1280)
    expect(info!.height).toBe(720)
    expect(info!.shareUrl).toBe('https://www.facebook.com/reel/1139750258421213/')
    expect(info!.videoId).toBe('1139750258421213')
  })

  it('页面里没有视频时返回 undefined', () => {
    expect(normalizeFacebookVideo('<html><head><title>x</title></head></html>')).toBeUndefined()
  })

  it('只有 og:video 时也能取到直链', () => {
    expect(extractFacebookVideoUrls(SAMPLE_HTML.split('video_versions:')[0] ?? '')).toEqual([
      'https://video-nrt6-1.xx.fbcdn.net/o1/v/t2/f2/m412/a.mp4?_nc_cat=101&bitrate=421175&tag=sve_sd'
    ])
  })

  it('GetFacebookLink 只接受 Facebook 域名', () => {
    expect(GetFacebookLink('https://www.facebook.com/share/v/1T2uXYPkLv/').outcome).toBe('succeeded')
    expect(GetFacebookLink('https://fb.watch/abc/').outcome).toBe('succeeded')
    expect(GetFacebookLink('https://example.com/share/v/abc/').outcome).toBe('unresolved')
  })
})
