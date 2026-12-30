import { afterEach, describe, expect, it, vi } from 'vitest'

const getDataMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/module/utils/Network/index', () => ({
  Networks: vi.fn(function (this: unknown) {
    return { getData: getDataMock }
  })
}))

import { fetchDouyinWorkDetailBySSR, parseRouterData, parseRouterDataItem } from '../../src/module/platform/douyin/shared/ssr-detail'

const page = (item: Record<string, unknown>): string => {
  const inner = { loaderData: { 'video_(id)/page': { videoInfoRes: { item_list: [item] } } } }
  return `<html><script>window._ROUTER_DATA = ${JSON.stringify(inner)}</script></html>`
}

describe('parseRouterData', () => {
  it('对象字面量形式：字符串里的括号不干扰', () => {
    const parsed = parseRouterData(page({ aweme_id: '1', desc: 'a } b { c' }))
    expect(parsed).toBeTypeOf('object')
  })

  it('没有标记时返回 undefined', () => {
    expect(parseRouterData('<html></html>')).toBeUndefined()
  })
})

describe('parseRouterDataItem', () => {
  it('从 loaderData 里找出 item_list 第一条', () => {
    expect(parseRouterDataItem(page({ aweme_id: '42' }))).toEqual({ aweme_id: '42' })
  })

  it('_ROUTER_DATA 是 JSON 字符串时也能解出作品', () => {
    const inner = { loaderData: { 'video_(id)/page': { videoInfoRes: { item_list: [{ aweme_id: '7' }] } } } }
    const html = `window._ROUTER_DATA = ${JSON.stringify(JSON.stringify(inner))}`
    expect(parseRouterDataItem(html)).toEqual({ aweme_id: '7' })
  })
})

describe('fetchDouyinWorkDetailBySSR', () => {
  afterEach(() => getDataMock.mockReset())

  it('抓到分享页后返回 aweme_detail 包装', async () => {
    getDataMock.mockResolvedValue(page({ aweme_id: '9' }))
    await expect(fetchDouyinWorkDetailBySSR('9')).resolves.toEqual({ data: { aweme_detail: { aweme_id: '9' } } })
    expect(getDataMock).toHaveBeenCalledTimes(1)
  })

  it('页面没带 _ROUTER_DATA 时返回 undefined', async () => {
    getDataMock.mockResolvedValue('<html>no data</html>')
    await expect(fetchDouyinWorkDetailBySSR('123')).resolves.toBeUndefined()
  })

  it('请求异常时吞掉错误返回 undefined', async () => {
    getDataMock.mockImplementation(async () => { throw new Error('boom') })
    const result = await fetchDouyinWorkDetailBySSR('123')
    expect(result).toBeUndefined()
  })
})
