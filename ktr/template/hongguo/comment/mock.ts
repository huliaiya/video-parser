/**
 * 「红果短剧评论列表」(`hongguo/comment`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/hongguo/parse/hongguo.ts 的 Render 调用：
 * 评论的 `cmtId` 是字符串、`createTime` 是毫秒时间戳、`likeCnt` 是数字。
 */
import { mockAvatar, mockCover } from '../../_mock/media'
import type { HongguoCommentData } from './components/types'

export const hongguoCommentBasic: HongguoCommentData = {
  title: '夏沫历险记',
  intro: '夏沫踏上寻找故乡的旅程。',
  cover: mockCover('夏沫历险记', 20),
  CommentLength: 1844,
  likeCount: 12453,
  playCount: 919715,
  popularity: 43926184,
  CommentsData: [
    {
      cmtId: '7692429518440481560',
      nickname: '乱磕两楠的爬',
      headUrl: mockAvatar('乱磕', 60),
      content: '超级好看，强烈推荐！',
      likeCnt: 142,
      createTime: 1791000000000
    },
    {
      cmtId: '7692429518440481561',
      nickname: '蝴蝶相逢',
      headUrl: mockAvatar('蝴蝶', 200),
      content: '剧情很精彩，演员演技在线。',
      likeCnt: 9,
      createTime: 1787000000000
    }
  ]
}
