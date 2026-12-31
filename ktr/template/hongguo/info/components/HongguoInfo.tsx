import { Flame, Heart, Play } from 'lucide-react'
import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import type { PosterProps } from '../../../types/ctx'
import type { HongguoInfoData } from './types'

const formatCount = (value: number): string => {
  const count = Math.max(0, Math.trunc(Number(value) || 0))
  if (count >= 100000000) return `${(count / 100000000).toFixed(1)}亿`
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  return String(count)
}

/**
 * 统计小卡
 * @param props 组件属性
 * @returns JSX元素
 */
const StatItem: React.FC<{ icon: React.ReactNode, label: string, value: string }> = ({ icon, label, value }) => (
  <div className="flex min-w-0 flex-1 items-center gap-5 rounded-3xl bg-surface/70 px-8 py-6">
    <div className="shrink-0 text-primary">{icon}</div>
    <div className="flex min-w-0 flex-col">
      <span className="text-[28px] text-muted">{label}</span>
      <span className="text-[42px] font-semibold text-foreground select-text">{value}</span>
    </div>
  </div>
)

/**
 * 信息行
 * @param props 组件属性
 * @returns JSX元素
 */
const InfoLine: React.FC<{ label: string, children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start gap-5 text-[40px] leading-snug">
    <span className="shrink-0 text-muted">{label}</span>
    <span className="min-w-0 break-all text-foreground/85 select-text">{children}</span>
  </div>
)

/**
 * 红果短剧剧集信息卡
 * @param props 组件属性
 * @returns JSX元素
 */
export const HongguoInfo: React.FC<PosterProps<HongguoInfoData>> = React.memo((props) => {
  const { data } = props
  const hasEpisode = data.currentEpisode > 0 || data.totalEpisodes > 0

  return (
    <DefaultLayout ctx={props.ctx}>
      <div className="relative z-10 p-18">
        <div className="flex items-center gap-6">
          <span className="rounded-full bg-primary/15 px-6 py-2 text-[34px] font-semibold text-primary">红果短剧</span>
          <span className="text-[30px] text-muted">剧集信息</span>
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
            <div
              className="text-[64px] font-bold leading-snug text-foreground select-text"
              style={{ wordBreak: 'break-word' }}
            >
              {data.title}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {data.category && (
                <span className="rounded-2xl bg-primary/10 px-5 py-2 text-[34px] text-primary">{data.category}</span>
              )}
              {hasEpisode && (
                <span className="rounded-2xl bg-surface/80 px-5 py-2 text-[34px] text-foreground/80">
                  第 {data.currentEpisode || 1} 集{data.totalEpisodes > 0 ? ` / 共 ${data.totalEpisodes} 集` : ''}
                </span>
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-5">
              <StatItem icon={<Flame size={52} />} label="热度" value={formatCount(data.popularity)} />
              <StatItem icon={<Play size={52} />} label="播放" value={formatCount(data.playCount)} />
              <StatItem icon={<Heart size={52} />} label="点赞" value={formatCount(data.likeCount)} />
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 rounded-3xl bg-surface/70 p-10">
          {data.width > 0 && data.height > 0 && (
            <InfoLine label="规格">{data.width}×{data.height}</InfoLine>
          )}
          {data.bookId && <InfoLine label="内容ID">{data.bookId}</InfoLine>}
          {data.vid && <InfoLine label="当前集VID">{data.vid}</InfoLine>}
        </div>

        {data.intro && (
          <div className="mt-10">
            <div className="text-[34px] font-semibold text-muted">简介</div>
            <div
              className="mt-4 whitespace-pre-wrap text-[38px] leading-relaxed text-foreground/90 select-text"
              style={{ wordBreak: 'break-word' }}
            >
              {data.intro}
            </div>
          </div>
        )}

        {data.hasPreview && (
          <div className="mt-10 rounded-2xl bg-surface/70 px-8 py-6 text-[30px] leading-snug text-muted">
            提示：试看为 30 秒切片，全集需「红果免费短剧」App 内观看；直链签名会过期，过期后重新解析即可。
          </div>
        )}
      </div>
    </DefaultLayout>
  )
})

HongguoInfo.displayName = 'HongguoInfo'

export default HongguoInfo
