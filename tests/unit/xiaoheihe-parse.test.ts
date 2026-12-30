import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/module/utils/render/Render', () => ({ Render: vi.fn() }))

import { GetXiaoHeiHeID } from '@/module/platform/xiaoheihe/getid'
import { buildXiaoHeiHeHkey, buildXiaoHeiHeParams, normalizeXiaoHeiHePost, optimizeXiaoHeiHeImageUrl } from '@/module/platform/xiaoheihe/parse/xiaoheihe'
import { isParseSucceeded } from '@/module/utils/parse/parse-outcome'

describe('GetXiaoHeiHeID', () => {
  it('从 share 链接 link_id 参数里取帖子 ID', () => {
    const r = GetXiaoHeiHeID('https://api.xiaoheihe.cn/v3/bbs/app/api/web/share?link_id=1234567')
    expect(isParseSucceeded(r)).toBe(true)
    if (isParseSucceeded(r)) expect(r.value).toMatchObject({ linkId: '1234567' })
  })

  it('从 /app/bbs/link/ 路径里取帖子 ID', () => {
    const r = GetXiaoHeiHeID('https://www.xiaoheihe.cn/app/bbs/link/7654321')
    expect(isParseSucceeded(r)).toBe(true)
    if (isParseSucceeded(r)) expect(r.value).toMatchObject({ linkId: '7654321' })
  })

  it('非小黑盒链接返回解析失败', () => {
    const r = GetXiaoHeiHeID('https://example.com/x')
    expect(r.outcome).toBe('unresolved')
  })

  it('小黑盒链接里没有帖子 ID 时返回解析失败', () => {
    const r = GetXiaoHeiHeID('https://www.xiaoheihe.cn/home')
    expect(r.outcome).toBe('unresolved')
  })
})

describe('小黑盒签名', () => {
  it('hkey 与参考实现一致', () => {
    // 参考实现（rconsole-plugin utils/xiaoheihe.js HA()）用同一组输入算出的结果
    expect(buildXiaoHeiHeHkey('bbs/app/link/tree', '1798566299', 'DF750CEB0593DBE06B6DE537B4368687')).toBe('YDXV768')
  })

  it('参数包含 bbs 接口需要的全部字段', () => {
    const params = buildXiaoHeiHeParams('1234567', 1798566299000)
    expect(params.link_id).toBe('1234567')
    expect(params.os_type).toBe('web')
    expect(params.version).toBe('999.0.4')
    expect(params.hkey).toMatch(/^[0-9A-Z]{7}$/)
  })
})

describe('normalizeXiaoHeiHePost', () => {
  it('从 link/tree 响应里抽出标题、作者、正文与图片', () => {
    const raw = {
      result: {
        link: {
          linkid: '1234567',
          title: '标题',
          description: '简介',
          text: '<p>第一段</p><p>第二段</p>',
          image_url: 'https://cdn.xiaoheihe.cn/cover.jpg',
          user: { username: '作者', avatar: 'https://cdn.xiaoheihe.cn/avatar.jpg' }
        }
      }
    }
    const post = normalizeXiaoHeiHePost(raw, '1234567')
    expect(post?.title).toBe('标题')
    expect(post?.author).toBe('作者')
    expect(post?.text).toContain('第一段')
    expect(post?.images).toContain('https://cdn.xiaoheihe.cn/cover.jpg')
  })
})

describe('optimizeXiaoHeiHeImageUrl', () => {
  it('带查询参数的地址追加反斜杠以取原图', () => {
    expect(optimizeXiaoHeiHeImageUrl('https://cdn.xiaoheihe.cn/a.jpg?x=1')).toBe('https://cdn.xiaoheihe.cn/a.jpg?x=1\\')
  })

  it('不带查询参数时原样返回', () => {
    expect(optimizeXiaoHeiHeImageUrl('https://cdn.xiaoheihe.cn/a.jpg')).toBe('https://cdn.xiaoheihe.cn/a.jpg')
  })
})
