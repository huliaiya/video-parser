import { beforeEach, describe, expect, it, vi } from 'vitest'

const getDataMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/module/utils/Network/index', () => ({
  Networks: class {
    private readonly options: unknown
    constructor (options: unknown) {
      this.options = options
    }

    getData = getDataMock
    getOptions = () => this.options
  }
}))
vi.mock('../../src/module/utils/config/Config', () => ({
  default: { cookies: { douyin: '' } }
}))
vi.mock('../../src/module/utils/amagi/soft-error', () => ({
  AmagiError: class AmagiError extends Error {
    readonly amagiCode: string
    constructor (code: string) {
      super(code)
      this.amagiCode = code
    }
  }
}))

const { fetchDouyinWorkDetail, isDouyinSignatureRefused } = await import('../../src/module/platform/douyin/shared/work-detail')
const { AmagiError } = await import('../../src/module/utils/amagi/soft-error')

/** 替身构造函数收字符串码，而真实类型收的是失败信封，调用处按替身签名转一下 */
const makeAmagiError = (code: string): { amagiCode: string } =>
  new (AmagiError as unknown as new (code: string) => { amagiCode: string })(code)

beforeEach(() => {
  getDataMock.mockReset()
})

describe('抖音作品详情签名兜底', () => {
  it('parseWork 正常时直接返回，不发兜底请求', async () => {
    const result = { data: { aweme_detail: { aweme_id: '1' } } }
    const parsed = await fetchDouyinWorkDetail('1', async () => result)

    expect(parsed).toBe(result)
    expect(getDataMock).not.toHaveBeenCalled()
  })

  it('非签名类错误原样抛出', async () => {
    const error = new Error('boom')
    await expect(fetchDouyinWorkDetail('1', async () => { throw error })).rejects.toBe(error)
    expect(getDataMock).not.toHaveBeenCalled()
  })

  it('SIGNATURE_REFUSED 时改用手机网页版免签名接口', async () => {
    getDataMock.mockResolvedValue({ aweme_detail: { aweme_id: '1', desc: '兜底成功' }, status_code: 0 })

    const parsed = await fetchDouyinWorkDetail('1', async () => { throw makeAmagiError('SIGNATURE_REFUSED') }) as { data: { aweme_detail: { desc: string } } }

    expect(getDataMock).toHaveBeenCalledTimes(1)
    expect(parsed.data.aweme_detail.desc).toBe('兜底成功')
  })

  it('兜底接口也取不到详情时仍抛出原错误', async () => {
    getDataMock.mockResolvedValue({ aweme_detail: null, status_code: 0 })
    const original = makeAmagiError('SIGNATURE_REFUSED')

    await expect(fetchDouyinWorkDetail('1', async () => { throw original })).rejects.toBe(original)
  })

  it('isDouyinSignatureRefused 只认此码', () => {
    expect(isDouyinSignatureRefused(makeAmagiError('SIGNATURE_REFUSED'))).toBe(true)
    expect(isDouyinSignatureRefused(makeAmagiError('CAPTCHA_REQUIRED'))).toBe(false)
    expect(isDouyinSignatureRefused(new Error('x'))).toBe(false)
  })
})
