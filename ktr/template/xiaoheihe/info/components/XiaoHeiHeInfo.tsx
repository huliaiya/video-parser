import React from 'react'

import { DefaultLayout } from '../../../components/DefaultLayout'
import type { PosterProps } from '../../../types/ctx'

import type { XiaoHeiHeInfoData } from './types'

/**
 * 小黑盒帖子信息卡片
 */
export const XiaoHeiHeInfo: React.FC<PosterProps<XiaoHeiHeInfoData>> = React.memo((props) => {
  const { data, ctx } = props
  return (
    <DefaultLayout ctx={ctx}>
      <div className="flex flex-col gap-6 p-10 text-foreground">
        <div className="flex items-center gap-4">
          {data.authorAvatar
            ? (
              <img src={data.authorAvatar} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
            )
            : null}
          <div className="text-[32px] font-bold">{data.author}</div>
        </div>
        <div className="text-[44px] font-bold leading-snug break-words select-text">{data.title}</div>
        {data.text
          ? <div className="whitespace-pre-wrap text-[28px] leading-relaxed text-muted break-words select-text">{data.text}</div>
          : null}
        {data.images.length > 0
          ? (
            <div className="flex flex-wrap gap-4">
              {data.images.map((img, index) => (
                <img key={index} src={img} alt="" className="max-h-[560px] w-full rounded-2xl object-cover" referrerPolicy="no-referrer" />
              ))}
            </div>
          )
          : null}
        <div className="text-[22px] text-muted break-all">{data.url}</div>
      </div>
    </DefaultLayout>
  )
})

XiaoHeiHeInfo.displayName = 'XiaoHeiHeInfo'

export default XiaoHeiHeInfo
