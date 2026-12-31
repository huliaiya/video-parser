import { expect, it, vi } from 'vitest'
import { Hongguo } from '../../src/module/platform/hongguo/parse/hongguo'

const config = vi.hoisted(() => ({ app: {}, hongguo: { comment: true, numcomment: 1 } }))

vi.mock('../../src/module/utils/config/Config', () => ({ default: config }))
vi.mock('../../src/module/utils/render/Render', () => ({
  Render: async (route: string, data: unknown) => ({ route, data })
}))
vi.mock('../../src/module/utils/host/upload', () => ({ downloadVideo: async () => false }))
vi.mock('../../src/module/utils/primitives/send-result', () => ({ wasMessageSent: (r: unknown) => Boolean(r) }))

it.each([
  [true, 1, 2, true],
  [false, 1, 2, false],
  [true, 0, 2, false],
  [true, 1, 0, false]
] as const)('红果评论开关 %s，上限 %i，原始条数 %i', async (comment, numcomment, count, enabled) => {
  config.hongguo = { comment, numcomment }
  const reply = vi.fn().mockResolvedValue({ message_id: 1 })
  const parser = Object.assign(new Hongguo(), { e: { reply } })
  await parser.parse({
    finalUrl: '',
    pageData: {
      series_data: { title: '短剧', comment_count: 12 },
      comment_section: { comments: Array.from({ length: count }, (_, i) => ({ content: `评论${i}` })) }
    }
  })
  expect(reply).toHaveBeenCalledWith(expect.objectContaining({ route: 'hongguo/info' }))
  expect(reply).toHaveBeenCalledTimes(enabled ? 2 : 1)
  if (enabled) {
    expect(reply).toHaveBeenCalledWith({
      route: 'hongguo/comment',
      data: expect.objectContaining({
        CommentLength: 12,
        CommentsData: [expect.objectContaining({ content: '评论0' })]
      })
    })
  }
})
