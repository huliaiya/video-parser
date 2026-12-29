import { Clock, Heart, MessageCircle, Share2 } from 'lucide-react'
import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import type { PosterProps } from '../../../types/ctx'
import type { FacebookInfoData } from './types'

const formatCount = (value: number): string =>
  String(Math.max(0, Math.trunc(Number(value) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const formatDuration = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.round((Number(ms) || 0) / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * 统计小卡
 * @param props 组件属性
 * @returns JSX元素
 */
const StatItem: React.FC<{ icon: React.ReactNode, label: string, value: string }> = ({ icon, label, value }) => (
  <div className="flex flex-1 items-center gap-5 rounded-3xl bg-surface/70 px-8 py-6">
    <div className="text-primary">{icon}</div>
    <div className="flex flex-col">
      <span className="text-[28px] text-muted">{label}</span>
      <span className="text-[42px] font-semibold text-foreground select-text">{value}</span>
    </div>
  </div>
)

/**
 * Facebook 视频信息卡
 * @param props 组件属性
 * @returns JSX元素
 */
export const FacebookInfo: React.FC<PosterProps<FacebookInfoData>> = React.memo((props) => {
  const { data } = props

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
      <div className="relative z-10 p-18">
        <div className="flex items-center gap-6">
          <span className="rounded-full bg-primary/15 px-6 py-2 text-[34px] font-semibold text-primary">Facebook</span>
          <span className="text-[30px] text-muted">视频信息</span>
        </div>

        <div className="mt-10 flex gap-10">
          {data.cover && (
            <img
              src={data.cover}
              alt=""
              className="h-180 w-130 shrink-0 rounded-3xl object-cover shadow-lg"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            {data.author && (
              <div className="flex items-center gap-5">
                {data.authorAvatar && (
                  <img
                    src={data.authorAvatar}
                    alt=""
                    className="h-20 w-20 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                <span className="text-[44px] font-semibold text-foreground/90 select-text">{data.author}</span>
              </div>
            )}
            <div
              className="mt-6 text-[52px] font-bold leading-snug text-foreground select-text"
              style={{ wordBreak: 'break-word' }}
            >
              {data.title}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-3 rounded-2xl bg-surface/80 px-5 py-2 text-[34px] text-foreground/80">
                <Clock size={40} />
                {formatDuration(data.durationMs)}
              </span>
              {data.width > 0 && data.height > 0 && (
                <span className="rounded-2xl bg-surface/80 px-5 py-2 text-[34px] text-foreground/80">
                  {data.width}×{data.height}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex gap-5">
          <StatItem icon={<Heart size={52} />} label="点赞" value={formatCount(data.likeCount)} />
          <StatItem icon={<MessageCircle size={52} />} label="评论" value={formatCount(data.commentCount)} />
          <StatItem icon={<Share2 size={52} />} label="分享" value={formatCount(data.shareCount)} />
        </div>

        {(data.videoId || data.shareUrl) && (
          <div className="mt-10 flex flex-col gap-4 rounded-3xl bg-surface/70 p-10">
            {data.videoId && (
              <div className="flex items-start gap-5 text-[40px] leading-snug">
                <span className="shrink-0 text-muted">视频ID</span>
                <span className="min-w-0 break-all text-foreground/85 select-text">{data.videoId}</span>
              </div>
            )}
            {data.shareUrl && (
              <div className="flex items-start gap-5 text-[36px] leading-snug">
                <span className="shrink-0 text-muted">链接</span>
                <span className="min-w-0 break-all text-foreground/70 select-text">{data.shareUrl}</span>
              </div>
            )}
          </div>
        )}

        {data.comments && data.comments.length > 0 && (
          <div className="mt-10 flex flex-col gap-5">
            <div className="flex items-center gap-4 text-[34px] font-semibold text-muted">
              <MessageCircle size={40} />
              评论区 · 前 {data.comments.length} 条
            </div>
            {data.comments.map((comment, index) => (
              <div key={index} className="flex gap-5 rounded-3xl bg-surface/70 p-8">
                {comment.authorAvatar && (
                  <img
                    src={comment.authorAvatar}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-4">
                    <span className="text-[32px] font-semibold text-foreground/85 select-text">{comment.author}</span>
                    {comment.likes > 0 && (
                      <span className="text-[26px] text-muted">赞 {formatCount(comment.likes)}</span>
                    )}
                  </div>
                  <div
                    className="mt-2 text-[34px] leading-snug text-foreground/90 select-text"
                    style={{ wordBreak: 'break-word' }}
                  >
                    {comment.text}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DefaultLayout>
  )
})

FacebookInfo.displayName = 'FacebookInfo'

export default FacebookInfo
