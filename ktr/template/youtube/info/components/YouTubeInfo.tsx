import { Clock, Eye } from 'lucide-react'
import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import { cn } from '../../../../utils/cn'
import type { YouTubeInfoData } from './types'

const formatCount = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`
  if (value >= 10000) return `${(value / 10000).toFixed(1)}万`
  return String(value)
}

const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number): string => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export const YouTubeInfo = React.memo(({ data, ctx }: { data: YouTubeInfoData, ctx?: unknown }) => {
  const duration = formatDuration(data.durationSeconds)
  return (
    <DefaultLayout ctx={ctx as never}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {data.authorAvatar
            ? (
              <img
                src={data.authorAvatar}
                alt=""
                className="h-16 w-16 shrink-0 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            )
            : null}
          <div className="flex flex-col">
            <span className="text-[30px] font-semibold text-foreground">{data.author || '未知作者'}</span>
            <span className="text-[22px] text-muted">YouTube</span>
          </div>
        </div>

        {data.cover
          ? (
            <div className="overflow-hidden rounded-2xl">
              <img
                src={data.cover}
                alt=""
                className="w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )
          : null}

        <div
          className={cn('text-[34px] font-bold leading-snug text-foreground select-text')}
          style={{ wordBreak: 'break-word' }}
        >
          {data.title}
        </div>

        <div className="flex items-center gap-6 text-[24px] text-muted">
          {duration
            ? (
              <span className="flex items-center gap-1">
                <Clock size={24} />
                {duration}
              </span>
            )
            : null}
          <span className="flex items-center gap-1">
            <Eye size={24} />
            {formatCount(data.viewCount)}
          </span>
        </div>

        {data.description
          ? (
            <div className="text-[24px] leading-relaxed text-muted" style={{ wordBreak: 'break-word' }}>
              {data.description.slice(0, 300)}
            </div>
          )
          : null}

        <div className="text-[22px] text-muted break-all">{data.shareUrl}</div>
      </div>
    </DefaultLayout>
  )
})

YouTubeInfo.displayName = 'YouTubeInfo'

export default YouTubeInfo
