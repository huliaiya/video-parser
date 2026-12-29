import { beforeEach, describe, expect, it, vi } from 'vitest'

const requestMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/module/utils/Network/index', () => ({
  Networks: class {
    constructor (_options: unknown) {}
    request = requestMock
  }
}))

const { buildFacebookCommentsBody, fetchFacebookComments, toFacebookCommentItem } = await import('../../src/module/platform/facebook/parse/comments')

const commentNode = (text: string, name = 'Alice', likes = 0) => ({
  body: { text },
  author: { name, profile_picture_depth_0: { uri: `https://avatar.example/${name}.jpg` } },
  created_time: 1798532543,
  feedback: {
    top_reactions: { edges: likes > 0 ? [{ reaction_count: likes }] : [] },
    reactors: { count_reduced: String(likes) }
  }
})

const page = (nodes: unknown[], cursor: string | null) => ({
  data: JSON.stringify({
    data: {
      node: {
        comment_rendering_instance_for_feed_location: {
          comments: { edges: nodes.map(node => ({ node })), page_info: { end_cursor: cursor } }
        }
      }
    }
  })
})

beforeEach(() => {
  requestMock.mockReset()
})

describe('Facebook 评论 GraphQL 取数', () => {
  it('请求体带 doc_id、feedback id 与翻页游标', () => {
    const form = new URLSearchParams(buildFacebookCommentsBody('ZmVlZGJhY2s6cGZiaWQ', 'CURSOR_1'))
    expect(form.get('doc_id')).toBe('27806180149070312')
    expect(form.get('av')).toBe('0')
    const variables = JSON.parse(form.get('variables') ?? '{}')
    expect(variables.id).toBe('ZmVlZGJhY2s6cGZiaWQ')
    expect(variables.commentsAfterCursor).toBe('CURSOR_1')
    expect(variables.feedLocation).toBe('POST_PERMALINK_DIALOG')
    expect(variables).toHaveProperty('__relay_internal__pv__IsWorkUserrelayprovider')
  })

  it('评论节点转成模板评论项：作者、头像、正文、点赞与时间', () => {
    expect(toFacebookCommentItem(commentNode('你好', 'Bob', 5))).toEqual({
      author: 'Bob',
      authorAvatar: 'https://avatar.example/Bob.jpg',
      text: '你好',
      likes: 5,
      createdTime: 1798532543
    })
  })

  it('没有正文的节点直接丢掉', () => {
    expect(toFacebookCommentItem({ ...commentNode(''), body: { text: '' } })).toBeUndefined()
    expect(toFacebookCommentItem(null)).toBeUndefined()
  })

  it('按 limit 翻页取够条数就停', async () => {
    requestMock
      .mockResolvedValueOnce(page([commentNode('第一条'), commentNode('第二条')], 'CURSOR_1'))
      .mockResolvedValueOnce(page([commentNode('第三条')], null))

    const list = await fetchFacebookComments('FBID', 3, 'https://www.facebook.com/reel/1/')

    expect(list.map(item => item.text)).toEqual(['第一条', '第二条', '第三条'])
    expect(requestMock).toHaveBeenCalledTimes(2)
  })

  it('limit 小于第一页时只取前 limit 条且不翻页', async () => {
    requestMock.mockResolvedValueOnce(page([commentNode('a'), commentNode('b'), commentNode('c')], 'CURSOR_1'))

    const list = await fetchFacebookComments('FBID', 2)

    expect(list.map(item => item.text)).toEqual(['a', 'b'])
    expect(requestMock).toHaveBeenCalledTimes(1)
  })

  it('请求失败时吞掉异常，返回已取到的评论', async () => {
    requestMock.mockRejectedValueOnce(new Error('network down'))

    await expect(fetchFacebookComments('FBID', 5)).resolves.toEqual([])
  })

  it('没有 feedback_id 或限制为 0 时不发请求', async () => {
    await expect(fetchFacebookComments('', 5)).resolves.toEqual([])
    await expect(fetchFacebookComments('FBID', 0)).resolves.toEqual([])
    expect(requestMock).not.toHaveBeenCalled()
  })
})
