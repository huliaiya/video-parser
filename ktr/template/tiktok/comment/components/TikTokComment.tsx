import { differenceInSeconds, format, formatDistanceToNow } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { Heart, MessageCircle } from 'lucide-react'
import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import { QRCodeWithAvatar } from '../../../components/QRCodeWithAvatar'
import type { PosterProps } from '../../../types/ctx'
import { isDark as isDarkMode } from '../../../../utils/theme'
import type { TikTokCommentData } from './types'

const formatCount = (value?: number): string => {
  const count = Number(value) || 0
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  return String(count)
}

const formatTime = (timestamp: number): string => {
  if (!timestamp) return ''
  const date = new Date(timestamp * 1000)
  const diffSeconds = differenceInSeconds(new Date(), date)
  if (diffSeconds < 30) return '刚刚'
  if (diffSeconds < 7776000) return formatDistanceToNow(date, { locale: zhCN, addSuffix: true })
  return format(date, 'yyyy-MM-dd')
}

/**
 * 作品信息头部
 * @param props 组件属性
 * @returns JSX元素
 */
const TikTokInfoHeader: React.FC<TikTokCommentData & { useDarkTheme: boolean }> = (props) => {
  return (
    <div className="max-w-350 mx-auto px-10 pt-14">
      <div className="flex items-start justify-between gap-10">
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <div className="flex items-center gap-6">
            {props.AuthorAvatar && (
              <div className="h-30 w-30 shrink-0 overflow-hidden rounded-full bg-surface-secondary ring-2 ring-border/40">
                <img src={props.AuthorAvatar} className="h-full w-full object-cover" alt={props.Author} />
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-4">
                <span className="truncate text-5xl font-medium text-foreground">{props.Author}</span>
                <span className="rounded-lg bg-primary/15 px-3 py-1 text-[30px] text-primary">TikTok</span>
              </div>
              <span className="text-4xl text-muted">{formatTime(props.CreateTime)}</span>
            </div>
          </div>

          {props.title && (
            <div className="text-4xl leading-snug text-foreground/85 select-text" style={{ wordBreak: 'break-word' }}>
              {props.title}
            </div>
          )}

          <div className="grid grid-cols-2 gap-6">
            <div className="flex items-center gap-4 text-foreground/60">
              <Heart size={44} />
              <span className="text-4xl font-medium text-foreground/90">{formatCount(props.likeCount)}</span>
            </div>
            <div className="flex items-center gap-4 text-foreground/60">
              <MessageCircle size={44} />
              <span className="text-4xl font-medium text-foreground/90">{formatCount(props.CommentLength)}</span>
            </div>
            <div className="flex items-center gap-4 text-foreground/60">
              <span className="text-[32px] text-muted">分享</span>
              <span className="text-4xl font-medium text-foreground/90">{formatCount(props.shareCount)}</span>
            </div>
            <div className="flex items-center gap-4 text-foreground/60">
              <span className="text-[32px] text-muted">收藏</span>
              <span className="text-4xl font-medium text-foreground/90">{formatCount(props.collectCount)}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-muted">
            <span className="text-4xl">{props.Type}</span>
            <span className="text-4xl text-border">·</span>
            <span className="text-4xl">评论 {props.CommentLength} 条</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-3">
          <div className="h-40 w-40 overflow-hidden rounded-3xl bg-surface/70">
            <QRCodeWithAvatar
              value={props.share_url}
              avatarUrl={props.AuthorAvatar}
              useDarkTheme={props.useDarkTheme}
              alt="二维码"
              className="h-full w-full object-contain"
            />
          </div>
          <span className="text-[28px] text-muted">扫码查看</span>
        </div>
      </div>
    </div>
  )
}

/**
 * 单条评论
 * @param props 组件属性
 * @returns JSX元素
 */
const TikTokCommentItemComponent: React.FC<TikTokCommentData['CommentsData'][0] & { isLast?: boolean }> = (
  { isLast = false, ...props }
) => {
  return (
    <div className={`flex px-10 pt-10 ${isLast ? 'pb-0' : 'pb-10'}`}>
      {props.authorAvatar ? (
        <img
          src={props.authorAvatar}
          className="mr-8 mb-12.5 h-[150px] w-[150px] rounded-full object-cover shadow-lg"
          alt="用户头像"
        />
      ) : (
        <div className="mr-8 mb-12.5 h-[150px] w-[150px] shrink-0 rounded-full bg-surface-secondary" />
      )}

      <div className="min-w-0 flex-1">
        <div className="mb-6 flex items-center gap-4 text-[44px] text-foreground/70">
          <span className="font-medium">{props.author}</span>
          {props.ipLabel && <span className="text-[32px] text-muted">{props.ipLabel}</span>}
        </div>

        <div
          className="mb-2 whitespace-pre-wrap text-[52px] leading-relaxed text-foreground select-text"
          style={{ wordBreak: 'break-word', overflowWrap: 'break-word' }}
        >
          {props.text}
        </div>

        <div className="mt-4 flex items-center justify-between text-muted">
          <div className="flex items-center gap-6">
            <span className="text-[38px] select-text">{formatTime(props.createTime)}</span>
            {props.replyCount ? (
              <span className="text-[34px] text-foreground/70">共{props.replyCount}条回复</span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Heart size={48} className="stroke-current" />
            <span className="text-[42px] select-text">{formatCount(props.likes)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * TikTok 评论图组件
 * @param props 组件属性
 * @returns JSX元素
 */
export const TikTokComment: React.FC<PosterProps<TikTokCommentData>> = React.memo((props) => {
  const commentsArray = Array.isArray(props.data?.CommentsData) ? props.data.CommentsData : []
  const useDarkTheme = isDarkMode(props.ctx)

  return (
    <DefaultLayout ctx={props.ctx}>
      {/* 随机背景图：通过 t.alcy.cc 接口每次渲染取一张，蒙版压淡保证文字可读 */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src="https://t.alcy.cc/mp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-50"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-background/25" />
      </div>
      <div className="relative z-10 p-5">
        <div className="h-20"></div>
        <TikTokInfoHeader {...props.data} useDarkTheme={useDarkTheme} />

        <div className="mt-8 overflow-hidden">
          {commentsArray.length > 0 ? (
            commentsArray.map((comment, index) => (
              <TikTokCommentItemComponent
                key={comment.id || index}
                {...comment}
                isLast={index === commentsArray.length - 1}
              />
            ))
          ) : (
            <div className="flex items-center justify-center py-20 text-muted">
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

TikTokComment.displayName = 'TikTokComment'

export default TikTokComment
