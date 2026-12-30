import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/module/utils/render/Render', () => ({ Render: vi.fn() }))

import { mergeCookieHeaders, normalizeTikTokItem, toTikTokVideoPageUrl } from '../../src/module/platform/tiktok/parse/tiktok'
import { GetTikTokLink } from '../../src/module/platform/tiktok/getid'

const ITEM = {
  id: '7716064655793261845',
  desc: '教你如何做美食適合大家一起吃 #美食 #日常',
  createTime: '1796536310',
  author: {
    uniqueId: 'power306787878',
    nickname: '館長陳之漢',
    avatarLarger: 'https://p16-common-sign.tiktokcdn-eu.com/avatar-large.jpeg',
    avatarMedium: 'https://p16-common-sign.tiktokcdn-eu.com/avatar-medium.jpeg',
    avatarThumb: 'https://p16-common-sign.tiktokcdn-eu.com/avatar-thumb.jpeg'
  },
  stats: {
    diggCount: 95700,
    shareCount: 43800,
    commentCount: 1766,
    playCount: 1500000,
    collectCount: '12401'
  },
  video: {
    width: 1080,
    height: 1920,
    duration: 26,
    cover: 'https://p16-common-sign.tiktokcdn-eu.com/cover.jpeg',
    originCover: 'https://p16-common-sign.tiktokcdn-eu.com/origin-cover.jpeg',
    playAddr: 'https://v16-webapp-prime.tiktok.com/video/play.mp4',
    downloadAddr: 'https://v16-webapp-prime.tiktok.com/video/download.mp4',
    bitrateInfo: [
      {
        PlayAddr: {
          UrlList: [
            'https://v16-webapp-prime.tiktok.com/video/bitrate.mp4',
            'https://v19-webapp-prime.tiktok.com/video/bitrate.mp4'
          ]
        }
      }
    ]
  },
  music: {
    title: '原聲 - 館長陳之漢',
    authorName: '館長陳之漢'
  }
}

const SAMPLE_HTML = `<!doctype html><html><head><title>TikTok</title></head><body>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: {
      'webapp.video-detail': {
        itemInfo: {
          itemStruct: ITEM
        }
      }
    }
  })}</script>
</body></html>`

describe('mergeCookieHeaders', () => {
  it('合并响应 cookie 与配置 cookie，同名键配置优先', () => {
    expect(mergeCookieHeaders('ttwid=abc; tt_chain_token=old', 'tt_chain_token=new; sessionid=s1')).toBe('ttwid=abc; tt_chain_token=new; sessionid=s1')
    expect(mergeCookieHeaders('', 'sessionid=s1')).toBe('sessionid=s1')
    expect(mergeCookieHeaders('ttwid=abc', '')).toBe('ttwid=abc')
  })
})

describe('normalizeTikTokItem', () => {
  it('从作品页内嵌 JSON 里抽出视频、作者、统计与音乐', () => {
    const info = normalizeTikTokItem(SAMPLE_HTML, 'https://www.tiktok.com/@power306787878/video/7716064655793261845?_r=1')

    expect(info).toMatchObject({
      id: '7716064655793261845',
      title: '教你如何做美食適合大家一起吃 #美食 #日常',
      author: '館長陳之漢',
      authorUniqueId: 'power306787878',
      authorAvatar: 'https://p16-common-sign.tiktokcdn-eu.com/avatar-large.jpeg',
      cover: 'https://p16-common-sign.tiktokcdn-eu.com/cover.jpeg',
      likeCount: 95700,
      commentCount: 1766,
      shareCount: 43800,
      collectCount: 12401,
      playCount: 1500000,
      width: 1080,
      height: 1920,
      duration: 26,
      musicTitle: '原聲 - 館長陳之漢',
      musicAuthor: '館長陳之漢',
      createTime: 1796536310,
      shareUrl: 'https://www.tiktok.com/@power306787878/video/7716064655793261845?_r=1'
    })
    expect(info?.videoUrls).toEqual([
      'https://v16-webapp-prime.tiktok.com/video/play.mp4',
      'https://v16-webapp-prime.tiktok.com/video/download.mp4',
      'https://v16-webapp-prime.tiktok.com/video/bitrate.mp4',
      'https://v19-webapp-prime.tiktok.com/video/bitrate.mp4'
    ])
    expect(info?.imageUrls).toEqual([])
  })

  it('图集作品（imagePost）抽图片地址并标记为图集', () => {
    const item = {
      ...ITEM,
      video: { ...ITEM.video, playAddr: '', downloadAddr: '', bitrateInfo: [] },
      imagePost: {
        images: [
          { imageURL: { urlList: ['https://p16-common-sign.tiktokcdn-eu.com/img1.jpeg'] } },
          { imageURL: { urlList: ['https://p16-common-sign.tiktokcdn-eu.com/img2.jpeg'] } }
        ]
      }
    }
    const html = `<!doctype html><html><body>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: { 'webapp.video-detail': { itemInfo: { itemStruct: item } } }
  })}</script>
</body></html>`
    const info = normalizeTikTokItem(html)
    expect(info?.videoUrls).toEqual([])
    expect(info?.imageUrls).toEqual([
      'https://p16-common-sign.tiktokcdn-eu.com/img1.jpeg',
      'https://p16-common-sign.tiktokcdn-eu.com/img2.jpeg'
    ])
    expect(info?.shareUrl).toBe('https://www.tiktok.com/@power306787878/video/7716064655793261845')
  })

  it('reflow 作品详情在 videoDetail / 顶层两种深度下也能归一化', () => {
    for (const reflow of [
      { videoDetail: { itemInfo: { itemStruct: ITEM } } },
      { itemStruct: ITEM }
    ]) {
      const html = `<!doctype html><html><body>
<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: { 'webapp.reflow.video.detail': reflow }
  })}</script>
</body></html>`
      expect(normalizeTikTokItem(html)?.id).toBe(ITEM.id)
    }
  })

  it('没有作品数据时返回 undefined', () => {
    expect(normalizeTikTokItem('<html><body>login</body></html>')).toBeUndefined()
    expect(normalizeTikTokItem('<!doctype html><html><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{bad json</script></body></html>')).toBeUndefined()
  })
})

describe('toTikTokVideoPageUrl', () => {
  it('图片作品链接改写到同 id 的 video 页，其余链接不变', () => {
    expect(toTikTokVideoPageUrl('https://www.tiktok.com/@user/photo/7716064655793261845?_r=1'))
      .toBe('https://www.tiktok.com/@user/video/7716064655793261845?_r=1')
    expect(toTikTokVideoPageUrl('https://www.tiktok.com/@user/video/7716064655793261845'))
      .toBe('https://www.tiktok.com/@user/video/7716064655793261845')
  })
})

describe('GetTikTokLink', () => {
  it('接受 tiktok 域名并拒绝其它域名', () => {
    expect(GetTikTokLink('https://www.tiktok.com/t/ZPFnMJFnE/').outcome).toBe('succeeded')
    expect(GetTikTokLink('https://www.tiktok.com/@power306787878/video/7716064655793261845').outcome).toBe('succeeded')
    expect(GetTikTokLink('https://vm.tiktok.com/ZM8abc123/').outcome).toBe('succeeded')
    expect(GetTikTokLink('https://vt.tiktok.com/ZS8abc123/').outcome).toBe('succeeded')
    expect(GetTikTokLink('https://example.com/t/ZPFnMJFnE/').outcome).toBe('unresolved')
  })
})
