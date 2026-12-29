import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  cookie: 'SESSDATA=fixture',
  networks: [] as Array<{ url: string, options: Record<string, unknown> }>,
  sign: vi.fn(async (_url: string, _cookie: string): Promise<string> => '&wts=1&w_rid=fixture'),
  getData: vi.fn(async (): Promise<unknown> => ({ code: 0, message: 'OK', data: { bvid: 'BV1xx411c7mD', title: '标题' } })),
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), mark: vi.fn() }
}))

vi.mock('../../src/module/utils/Network/index', () => ({
  Networks: class {
    constructor (options: Record<string, unknown>) {
      h.networks.push({ url: String(options.url ?? ''), options })
    }

    async getData (): Promise<unknown> {
      return await h.getData()
    }
  }
}))

vi.mock('../../src/module/platform/bilibili/gen-params', () => ({
  getWbiSign: () => h.sign
}))

vi.mock('../../src/module/utils/amagi/amagi-client', async () => ({
  AmagiError: (await import('../../src/module/utils/amagi/soft-error')).AmagiError
}))

vi.mock('../../src/module/utils/config/Config', () => ({
  default: {
    cookies: { get bilibili (): string { return h.cookie } },
    request: { timeout: 15000 }
  }
}))

vi.mock('../../src/module/utils/primitives/logger', () => ({ vpLogger: h.logger }))

const { AmagiError } = await import('../../src/module/utils/amagi/soft-error')
const { fetchBilibiliVideoInfo, fetchVideoInfoByWbi, isBilibiliVideoInfoRiskBlocked } = await import('../../src/module/platform/bilibili/shared/video-info-fallback')

type FailureEnvelope = ConstructorParameters<typeof AmagiError>[0]

const makeAmagiError = (platformCode: number, httpStatus: number): InstanceType<typeof AmagiError> => new AmagiError({
  success: false,
  message: 'request was banned',
  error: {
    kind: 'risk',
    code: 'RISK_CONTROL',
    message: 'request was banned',
    retryable: true,
    platform: { code: platformCode, message: 'request was banned' },
    http: { status: httpStatus, statusText: 'Precondition Failed' }
  }
} as unknown as FailureEnvelope)

beforeEach(() => {
  h.networks.length = 0
  h.sign.mockClear()
  h.getData.mockClear()
  h.logger.warn.mockClear()
})

describe('isBilibiliVideoInfoRiskBlocked', () => {
  it('认 -412 平台码或 HTTP 412 的 AmagiError', () => {
    expect(isBilibiliVideoInfoRiskBlocked(makeAmagiError(-412, 412))).toBe(true)
    expect(isBilibiliVideoInfoRiskBlocked(makeAmagiError(-412, 200))).toBe(true)
    expect(isBilibiliVideoInfoRiskBlocked(makeAmagiError(-500, 412))).toBe(true)
    expect(isBilibiliVideoInfoRiskBlocked(makeAmagiError(-352, 200))).toBe(false)
    expect(isBilibiliVideoInfoRiskBlocked(new Error('boom'))).toBe(false)
  })
})

describe('fetchVideoInfoByWbi', () => {
  it('带 WBI 签名请求 wbi/view，并把结果包回 { data }', async () => {
    const result = await fetchVideoInfoByWbi('BV1xx411c7mD')

    expect(h.sign).toHaveBeenCalledWith(
      'https://api.bilibili.com/x/web-interface/wbi/view?bvid=BV1xx411c7mD',
      'SESSDATA=fixture'
    )
    expect(h.networks[0]?.url).toBe('https://api.bilibili.com/x/web-interface/wbi/view?bvid=BV1xx411c7mD&wts=1&w_rid=fixture')
    expect(result).toEqual({ data: { code: 0, message: 'OK', data: { bvid: 'BV1xx411c7mD', title: '标题' } } })
  })

  it('接口返回非 0 code 时抛错', async () => {
    h.getData.mockResolvedValueOnce({ code: -404, message: '啥都木有' })

    await expect(fetchVideoInfoByWbi('BV1xx411c7mD')).rejects.toThrow('-404')
  })
})

describe('fetchBilibiliVideoInfo', () => {
  it('首跳成功时原样返回，不打 WBI 接口', async () => {
    const ok = { success: true, data: { code: 0, message: 'OK', data: { bvid: 'BV1xx411c7mD' } } }

    await expect(fetchBilibiliVideoInfo('BV1xx411c7mD', async () => ok)).resolves.toBe(ok)
    expect(h.networks).toHaveLength(0)
    expect(h.logger.warn).not.toHaveBeenCalled()
  })

  it('-412 时改用 WBI 接口兜底并记 warn', async () => {
    const result = await fetchBilibiliVideoInfo('BV1xx411c7mD', async () => { throw makeAmagiError(-412, 412) })

    expect(result).toEqual({ data: { code: 0, message: 'OK', data: { bvid: 'BV1xx411c7mD', title: '标题' } } })
    expect(h.logger.warn).toHaveBeenCalledTimes(1)
    expect(String(h.logger.warn.mock.calls[0]?.[0])).toContain('WBI')
  })

  it('非风控失败照旧抛出', async () => {
    const boom = makeAmagiError(-352, 200)

    await expect(fetchBilibiliVideoInfo('BV1xx411c7mD', async () => { throw boom })).rejects.toBe(boom)
    expect(h.networks).toHaveLength(0)
  })
})
