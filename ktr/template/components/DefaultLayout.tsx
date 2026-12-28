import React from 'react'

import type { PosterContext } from '../types/ctx'
import { cn } from '../../utils/cn'

/**
 * 默认布局组件属性接口
 */
interface DefaultLayoutProps {
  /** 子组件 */
  children: React.ReactNode
  /** ktr 注入的运行时上下文（scale/theme + vp 扩展字段） */
  ctx: PosterContext
  /** 额外的CSS类名 */
  className?: string
  /** 自定义样式 */
  style?: React.CSSProperties
}

/** 发布通道徽章文案，页脚与 `#vp版本` 共用；键随 ctx 的 releaseType 联合走，漏一个分支就编不过 */
export const RELEASE_TYPE_LABEL: Record<NonNullable<NonNullable<PosterContext['version']>['releaseType']>, string> = {
  Stable: '正式版',
  Preview: '预览版',
  Dev: '开发版',
  Local: '本地版'
}

export const frameworkLogo = (poweredBy: string | undefined) => poweredBy === 'JiuLi' ? '/image/jiuli-logo.gif' : '/image/frame-logo.png'

/**
 * 默认布局组件
 * @param props 组件属性
 * @returns JSX元素
 */
export const DefaultLayout: React.FC<DefaultLayoutProps> = ({ children, ctx, className = '', style = {} }) => {
  const { version } = ctx

  return (
    <div
      className={cn(
        // 圆角/裁剪/relative 都落在模板根元素：根元素当绝对定位包含块，模板里 inset-0 的氛围层才锚在卡片矩形上并被圆角裁掉，而不是锚到视口逃逸出去；圆角外那圈透明像素只有 png 留得住，宿主一见 multiPage 为真就强制转 jpeg（renderers/puppeteer/lib/puppeteer.js:212-215）把它合成成纯白，所以本仓一律单张元素截图、超高再自己用 zlib 切
        'relative w-360 shrink-0 overflow-hidden rounded-[5rem] bg-background bg-clip-padding text-foreground',
        className
      )}
      style={{
        // renderScale 由 ktr 外壳的 #container 统一施加，模板根元素再加 zoom/transform 会叠成 scale²；层叠上下文由外壳的 isolation: isolate 补回，模板里的负 z-index 元素不会逃逸到 <html> 层被外层背景盖住
        width: '1440px',
        minWidth: '1440px',
        maxWidth: '1440px',
        ...style
      }}
    >
      {children}
      {version ? (
        <div className="relative z-50 pt-32 pb-20" aria-hidden="true">
          <div className="h-18" />
        </div>
      ) : (
        <div className="h-24" aria-hidden="true" />
      )}
    </div>
  )
}
