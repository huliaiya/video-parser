/**
 * 「回森评论列表」(`huisen/comment`) 的开发面板 mock。
 *
 * 形状照抄 src/module/platform/huisen/parse/huisen.ts 的 Render 调用与 comments 的产出：
 * 评论的 `cmtId` 是字符串、`createTime` 是毫秒时间戳、`likeCnt` 是数字。
 */
import { mockAvatar } from '../../_mock/media'
import type { HuisenCommentData } from './components/types'

export const huisenCommentBasic: HuisenCommentData = {
  title: '夜之光 - 花姐/石雪峰',
  authorName: '烬霜',
  authorAvatar: mockAvatar('烬霜', 280),
  CommentLength: 63,
  likeCount: 1164,
  viewCount: 26907,
  danmuCount: 2029,
  shareCount: 87,
  share_url: 'https://h5.getkwai.com/html/mulight-web/share/video/index.html?itemId=930608960970054329&st=6dd3b1a7f7e0a0c3',
  CommentsData: [
    {
      cmtId: '7433347698',
      nickname: '屿祎',
      headUrl: mockAvatar('屿祎', 20),
      content: '小霜[喜欢]',
      likeCnt: 2,
      createTime: 1798445261945,
      isAuthor: false,
      replyCnt: 1
    },
    {
      cmtId: '7436310140',
      nickname: '林北凯',
      headUrl: mockAvatar('林北凯', 150),
      content: '稀饭稀饭😍',
      likeCnt: 86,
      createTime: 1798462889744,
      isAuthor: true,
      replyCnt: 3
    },
    {
      cmtId: '7436986659',
      nickname: '一只会飞的土豆',
      headUrl: mockAvatar('土豆', 60),
      content: '这首歌真的百听不厌，求完整版',
      likeCnt: 12860,
      createTime: 1798400000000,
      isAuthor: false,
      replyCnt: 0
    }
  ]
}
