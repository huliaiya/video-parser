import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/module/utils/render/Render', () => ({ Render: vi.fn() }))

import { normalizeInstagramPost } from '../../src/module/platform/instagram/parse/instagram'
import { GetInstagramLink } from '../../src/module/platform/instagram/getid'

const MEDIA = {
  if_not_gated_logged_out: {
    pk: '4062306642285625214',
    code: 'DhgNl4-JP9-',
    taken_at: 1798484741,
    media_type: 2,
    product_type: 'clips',
    like_count: 5079,
    comment_count: 24,
    original_width: 720,
    original_height: 1280,
    user: {
      username: 'darren_wwtkins',
      full_name: 'Frost Lights',
      profile_pic_url: 'https://scontent.cdninstagram.com/avatar.jpg'
    },
    caption: { text: 'Comment "Lights" if you want it' },
    display_uri: 'https://scontent.cdninstagram.com/display.jpg',
    image_versions2: {
      candidates: [
        { url: 'https://scontent.cdninstagram.com/cover.jpg' }
      ]
    },
    video_versions: [
      { type: 101, url: 'https://scontent.cdninstagram.com/v1.mp4' },
      { type: 102, url: 'https://scontent.cdninstagram.com/v2.mp4' }
    ]
  },
  comments_connection: {
    edges: [
      {
        node: {
          pk: '18110630918005865',
          text: 'mast',
          comment_like_count: 2,
          created_at: 1798536145,
          user: { username: 'wahyu', profile_pic_url: 'https://scontent.cdninstagram.com/c1.jpg' }
        }
      }
    ]
  }
}

const SAMPLE_HTML = `<!doctype html><html><head><title>Instagram</title></head><body>
<script type="application/json" data-sjs>${JSON.stringify({
    require: [[['x', 'y', { __bbox: { result: { data: { xig_polaris_media: MEDIA } } } }]]]
  })}</script>
</body></html>`

describe('normalizeInstagramPost', () => {
  it('从分享页内嵌 JSON 里抽出视频、作者、统计与评论', () => {
    const info = normalizeInstagramPost(SAMPLE_HTML, 'https://www.instagram.com/reel/DhgNl4-JP9-/')

    expect(info).toMatchObject({
      title: 'Comment "Lights" if you want it',
      videoUrl: 'https://scontent.cdninstagram.com/v1.mp4',
      author: 'Frost Lights',
      authorAvatar: 'https://scontent.cdninstagram.com/avatar.jpg',
      cover: 'https://scontent.cdninstagram.com/cover.jpg',
      likeCount: 5079,
      commentCount: 24,
      width: 720,
      height: 1280,
      shortcode: 'DhgNl4-JP9-',
      mediaId: '4062306642285625214',
      shareUrl: 'https://www.instagram.com/reel/DhgNl4-JP9-/',
      takenAt: 1798484741
    })
    expect(info?.videoUrls).toEqual([
      'https://scontent.cdninstagram.com/v1.mp4',
      'https://scontent.cdninstagram.com/v2.mp4'
    ])
    expect(info?.comments).toEqual([
      {
        author: 'wahyu',
        authorAvatar: 'https://scontent.cdninstagram.com/c1.jpg',
        text: 'mast',
        likes: 2,
        createdTime: 1798536145
      }
    ])
  })

  it('没有媒体数据时返回 undefined', () => {
    expect(normalizeInstagramPost('<html><body>login</body></html>')).toBeUndefined()
  })
})

describe('GetInstagramLink', () => {
  it('接受 instagram 域名并拒绝其它域名', () => {
    expect(GetInstagramLink('https://www.instagram.com/share/GIcak_T_X').outcome).toBe('succeeded')
    expect(GetInstagramLink('https://www.instagram.com/reel/DhgNl4-JP9-/').outcome).toBe('succeeded')
    expect(GetInstagramLink('https://instagr.am/p/abc/').outcome).toBe('succeeded')
    expect(GetInstagramLink('https://example.com/share/abc').outcome).toBe('unresolved')
  })
})
