import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import type { PosterProps } from '../../../types/ctx'

import type { NeteaseInfoData } from './types'

const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s < 10 ? `0${s}` : s}`
}

/**
 * 网易云音乐信息卡
 * @param props 组件属性
 * @returns JSX元素
 */
export const NeteaseInfo: React.FC<PosterProps<NeteaseInfoData>> = React.memo((props) => {
  const { data, ctx } = props
  const duration = formatDuration(data.durationMs)
  return (
    <DefaultLayout ctx={ctx}>
      <div className="flex flex-col gap-6 p-10">
        <div className="flex items-center gap-6">
          {data.cover
            ? (
              <img src={data.cover} alt="" className="h-40 w-40 shrink-0 rounded-2xl object-cover" referrerPolicy="no-referrer" />
            )
            : null}
          <div className="min-w-0 flex-1">
            <div className="text-[44px] font-bold leading-snug text-foreground break-words">{data.title}</div>
            <div className="mt-2 text-[28px] text-muted">{data.artists.join(' / ')}</div>
            <div className="mt-1 text-[24px] text-muted">{data.album}{duration ? ` · ${duration}` : ''}</div>
          </div>
        </div>
        {data.lyric
          ? (
            <div className="whitespace-pre-line rounded-2xl bg-muted/10 p-6 text-[26px] leading-relaxed text-foreground/90">{data.lyric}</div>
          )
          : null}
        <div className="text-[22px] text-muted break-all">{data.shareUrl}</div>
      </div>
    </DefaultLayout>
  )
})

NeteaseInfo.displayName = 'NeteaseInfo'

export default NeteaseInfo
