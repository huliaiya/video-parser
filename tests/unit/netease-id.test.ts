import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ParseAttempt } from '@/module/utils/parse/parse-outcome'

const getLongLink = vi.hoisted(() => vi.fn<() => Promise<string>>())

vi.mock('@/module/utils/Network/index', () => ({
  baseHeaders: {},
  Networks: class NetworksMock {
    getLongLink () {
      return getLongLink()
    }
  }
}))

const { GetNeteaseID } = await import('@/module/platform/netease/getid')

describe('GetNeteaseID', () => {
  beforeEach(() => {
    getLongLink.mockReset()
  })

  it('reads the song id straight from a long link without touching the network', async () => {
    const attempt: ParseAttempt<{ songId: string, url: string }> =
      await GetNeteaseID('https://music.163.com/song?id=3395040341&userid=1')

    expect(attempt).toEqual({ outcome: 'succeeded', value: { songId: '3395040341', url: 'https://music.163.com/song?id=3395040341&userid=1' } })
    expect(getLongLink).not.toHaveBeenCalled()
  })

  it('follows 163cn.tv short links and reads the id off the landing page', async () => {
    getLongLink.mockResolvedValue('https://y.music.163.com/m/song?id=3395040341&uct2=abc&sc=wm')

    const attempt = await GetNeteaseID('https://163cn.tv/bosa8ovn')

    expect(attempt).toEqual({ outcome: 'succeeded', value: { songId: '3395040341', url: 'https://163cn.tv/bosa8ovn' } })
    expect(getLongLink).toHaveBeenCalledTimes(1)
  })

  it('stays unresolved when the redirect target still carries no id', async () => {
    getLongLink.mockResolvedValue('https://y.music.163.com/m/')

    const attempt = await GetNeteaseID('https://163cn.tv/deadbeef')

    expect(attempt.outcome).toBe('unresolved')
  })

  it('rejects links outside the NetEase Cloud Music hosts before any request', async () => {
    const attempt = await GetNeteaseID('https://example.com/song?id=1')

    expect(attempt.outcome).toBe('unresolved')
    expect(getLongLink).not.toHaveBeenCalled()
  })
})
