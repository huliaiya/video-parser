import { differenceInSeconds, format, formatDistanceToNow } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { Heart } from 'lucide-react'
import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import type { PosterProps } from '../../../types/ctx'
import type { HongguoCommentData } from './types'

const formatHongguoCommentTime = (timestamp: number): string => {
  if (!timestamp) {
    return ''
  }

  const commentDate = new Date(timestamp)
  const diffSeconds = differenceInSeconds(new Date(), commentDate)

  if (diffSeconds < 30) {
    return '刚刚'
  }

  if (diffSeconds < 7776000) {
    return formatDistanceToNow(commentDate, {
      locale: zhCN,
      addSuffix: true
    })
  }

  return format(commentDate, 'yyyy-MM-dd')
}

const formatHongguoCount = (count?: number): string => {
  const value = Number(count) || 0
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}w`
  }

  return String(value)
}

/**
 * 红果短剧作品信息头部
 * @param props 组件属性
 * @returns JSX元素
 */
const HongguoInfoHeader: React.FC<HongguoCommentData> = (props) => {
  return (
    <div className="flex items-center gap-8 p-5">
      <img
        src={props.cover}
        alt="作品封面"
        className="w-[160px] h-[160px] rounded-3xl object-cover shadow-lg"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-4 text-[50px] text-foreground/80">
          <span className="font-medium">{props.title}</span>
          <span className="px-3 py-1 text-[36px] rounded-lg bg-primary/15 text-primary">红果短剧</span>
        </div>
        <div
          className="mt-3 text-[45px] text-foreground leading-snug"
          style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}
        >
          {props.intro}
        </div>
        <div className="mt-4 flex gap-8 text-[40px] text-foreground/70">
          <span>播放 {formatHongguoCount(props.playCount)}</span>
          <span>点赞 {formatHongguoCount(props.likeCount)}</span>
          <span>评论 {formatHongguoCount(props.CommentLength)}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * 红果短剧单个评论组件
 * @param props 组件属性
 * @returns JSX元素
 */
const HongguoCommentItemComponent: React.FC<HongguoCommentData['CommentsData'][0] & { isLast?: boolean }> = (
  { isLast = false, ...props }
) => {
  return (
    <div className={`flex px-10 pt-10 ${isLast ? 'pb-0' : 'pb-10'}`}>
      <img
        src={props.headUrl}
        className="mb-12.5 w-[187.5px] h-[187.5px] rounded-full mr-8 object-cover shadow-lg"
        alt="用户头像"
      />

      <div className="flex-1 min-w-0">
        <div className="mb-12.5 text-[50px] text-foreground/70 relative flex items-center">
          <span className="font-medium">{props.nickname}</span>
        </div>

        <div
          className="text-[60px] text-foreground leading-relaxed mb-2 whitespace-pre-wrap select-text"
          style={{
            wordBreak: 'break-word',
            overflowWrap: 'break-word'
          }}
        >
          {props.content}
        </div>

        <div className="flex justify-between items-center mt-6 text-muted">
          <div className="flex items-center space-x-6">
            <span className="text-[45px] select-text">{formatHongguoCommentTime(props.createTime)}</span>
          </div>

          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2 transition-colors cursor-pointer hover:text-danger">
              <Heart size={60} className="stroke-current" />
              <span className="text-[50px] select-text">{formatHongguoCount(props.likeCnt)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * 红果短剧评论组件
 * @param props 组件属性
 * @returns JSX元素
 */
export const HongguoComment: React.FC<PosterProps<HongguoCommentData>> = React.memo((props) => {
  const commentsArray = Array.isArray(props.data?.CommentsData) ? props.data.CommentsData : []

  return (
    <DefaultLayout ctx={props.ctx}>
      {/* 随机背景图：通过 t.alcy.cc 接口每次渲染取一张，蒙版压淡保证文字可读 */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src="https://t.alcy.cc/mp"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-50"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-background/25" />
      </div>
      <div className="relative z-10 p-5">
        <div className="h-20"></div>
        {/* 作品信息头部 */}
        <HongguoInfoHeader {...props.data} />

        {/* 评论列表 */}
        <div className="overflow-hidden mt-8">
          {commentsArray.length > 0 ? (
            commentsArray.map((comment, index) => (
              <HongguoCommentItemComponent
                key={comment.cmtId || index}
                {...comment}
                isLast={index === commentsArray.length - 1}
              />
            ))
          ) : (
            <div className="flex items-center justify-center h-60 text-muted">
              <div className="text-center">
                <p className="text-xl">暂无评论数据</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </DefaultLayout>
  )
})

export default HongguoComment
