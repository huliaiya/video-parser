import { readdirSync, readFileSync, statSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '..', '..')
const templateRoot = resolve(root, 'ktr')
const imageRoot = resolve(root, 'resources', 'image')

const readSource = (path: string) => readFileSync(resolve(root, path), 'utf8')

const DEFAULT_LAYOUT = 'ktr/template/components/DefaultLayout.tsx'
const HANDLER_ERROR = 'ktr/template/other/handlerError/components/handlerError.tsx'
const VERSION_WARNING = 'ktr/template/other/version_warning/components/VersionWarning.tsx'
const QR_LOGIN = 'ktr/template/other/qrlogin/components/qrlogin.tsx'
const LIVE_PHOTO_TIP = 'ktr/template/other/live-photo-tip/components/LivePhotoTip.tsx'
const VP_LOGO = 'ktr/template/components/VpLogo.tsx'
const CHANGELOG = 'ktr/template/other/changelog/components/changelog.tsx'
const RUNTIME = 'ktr/template/other/runtime/components/runtime.tsx'

/** 插件品牌图（PNG）：所有模板都画 VpLogo 矢量图，模板里不应再引用它 */
const PLUGIN_LOGO = '/image/logo.png'
/** 云崽框架品牌图 */
const FRAMEWORK_LOGO = '/image/frame-logo.png'
/** 页脚改版前用过的矢量品牌图文件，现在已经零引用 */
const RETIRED_LOGOS = ['video-parser-logo.svg', 'yunzai-logo.svg']
/**
 * vp 矢量品牌图的路径数据（照搬上游 DefaultLayout）。
 *
 * 整个 ktr/ 里只允许出现在 components/VpLogo.tsx 这一个文件：需要它的模板一律 import
 * 那个共享组件（DefaultLayout 的共享页脚、handlerError 的版本网格、version_warning 与 qrlogin 的自绘页脚）。
 * 路径数据一旦散落到多个文件，以后换 logo 就得改多处，必然漏一处、图上出现两个版本的品牌。
 */
const INLINE_PLUGIN_LOGO_PATH_DATA = 'M132.75,87.37l-53.72-53.37'
/** 共享矢量品牌组件的渲染点：路径数据搬走以后，用它来定位「这里画了 vp 的 logo」 */
const VP_LOGO_TAG = '<VpLogo'
/** 自绘品牌的模板用这个 ctx 覆写关掉 DefaultLayout 的页脚 */
const FOOTER_SUPPRESSION = /ctx=\{\{\s*\.\.\.props\.ctx,\s*version:\s*undefined\s*\}\}/

const defaultLayout = readSource(DEFAULT_LAYOUT)
const handlerError = readSource(HANDLER_ERROR)
const versionWarning = readSource(VERSION_WARNING)
const qrLogin = readSource(QR_LOGIN)
const livePhotoTip = readSource(LIVE_PHOTO_TIP)
const changelog = readSource(CHANGELOG)
const runtime = readSource(RUNTIME)

const countOf = (source: string, needle: string) => source.split(needle).length - 1

const collectTemplateFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry): string[] => {
    const target = resolve(directory, entry.name)
    if (entry.isDirectory()) return collectTemplateFiles(target)
    return /\.(?:tsx?|css)$/.test(entry.name) ? [target] : []
  })

const templateSources = collectTemplateFiles(templateRoot).map(file => ({
  file: relative(root, file).split('\\').join('/'),
  source: readFileSync(file, 'utf8')
}))

/** 注释里的资源路径不会被渲染，所以扫描前先剥掉，避免把注释当成契约 */
const stripComments = (source: string) => source
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[\s(,{[;])\/\/[^\n]*/gm, '$1')

interface AssetReference {
  /** 引用它的模板文件（仓库相对路径） */
  file: string
  /** 以 /image/ 开头的站内资源路径，可能含模板字符串插值 */
  path: string
}

const assetReferences: AssetReference[] = templateSources.flatMap(({ file, source }) => {
  const pattern = /(["'`])(\/image\/[^"'`\n)]*)\1|url\(\s*(\/image\/[^)\s'"]*)\s*\)/g
  const found: AssetReference[] = []
  let match: RegExpExecArray | null
  while ((match = pattern.exec(stripComments(source))) !== null) {
    found.push({ file, path: match[2] ?? match[3] })
  }
  return found
})

const filesReferencing = (assetPath: string) =>
  [...new Set(assetReferences.filter(reference => reference.path === assetPath).map(reference => reference.file))].sort()

/** 逐段比对目录列表，这样 Windows 上写错大小写也会在这里失败，而不是等到 Linux 上渲染出空图 */
const resolveExactly = (segments: string[]) => {
  let current = imageRoot
  for (const segment of segments) {
    if (!readdirSync(current).includes(segment)) return undefined
    current = resolve(current, segment)
  }
  return current
}

describe('React template branding contract', () => {
  it('keeps the shared default layout free of any brand footer', () => {
    expect(defaultLayout).not.toContain(INLINE_PLUGIN_LOGO_PATH_DATA)
    expect(defaultLayout).not.toContain("from './VpLogo'")
    expect(defaultLayout).not.toContain(VP_LOGO_TAG)
    expect(defaultLayout).not.toContain(PLUGIN_LOGO)
    expect(defaultLayout).not.toContain('version.poweredBy')
    expect(defaultLayout).not.toContain('Power By')
    expect(defaultLayout).not.toContain('YUNZAI-PLUGIN')

    // frameworkLogo 仍从 DefaultLayout 导出，供 handlerError 的版本网格使用
    expect(defaultLayout).toContain('export const frameworkLogo')
    expect(filesReferencing(FRAMEWORK_LOGO)).toEqual([DEFAULT_LAYOUT])
    expect(filesReferencing('/image/jiuli-logo.gif')).toEqual([DEFAULT_LAYOUT])
    expect(templateSources.filter(({ source }) => /src=\{frameworkLogo\(/.test(source)).map(({ file }) => file).sort())
      .toEqual([HANDLER_ERROR])
  })

  it('keeps the original footer height as a silent spacer in DefaultLayout', () => {
    expect(defaultLayout).toContain('pt-32 pb-20')
    expect(defaultLayout).toContain('h-18')
    expect(defaultLayout).toContain('h-24')
    expect(defaultLayout).toContain('aria-hidden="true"')
    expect(defaultLayout).not.toContain('Power By')
    expect(defaultLayout).not.toContain(VP_LOGO_TAG)
  })

  it('keeps one framework mark and one vector plugin mark in the error poster version grid', () => {
    // 正文那份是出错环境的框架/插件版本（截图报 bug 最先要读的），页脚那份是品牌带，
    // 不算重复：上游同样是页脚 + 正文各一份，本仓照上游来。
    expect(handlerError).toContain('ctx={props.ctx}')
    expect(handlerError).not.toMatch(FOOTER_SUPPRESSION)

    expect(handlerError).not.toContain(PLUGIN_LOGO)
    expect(handlerError).not.toContain(INLINE_PLUGIN_LOGO_PATH_DATA)
    expect(countOf(handlerError, VP_LOGO_TAG)).toBe(1)
    expect(handlerError).toContain('<VpLogo className="h-16 w-auto" color={accentColor} viewBox="0 0 230 221" />')
    expect(handlerError).toContain("import { DefaultLayout, frameworkLogo } from '../../../components/DefaultLayout'")
    expect(countOf(handlerError, 'src={frameworkLogo(props.ctx.version?.poweredBy)}')).toBe(1)
    expect(handlerError).not.toContain(FRAMEWORK_LOGO)
    expect(handlerError).not.toContain('/image/jiuli-logo.gif')

    // 除了版本网格那张框架图，其余资源都必须是这张海报自己目录下的（适配器角标等）
    const errorAssets = assetReferences.filter(reference => reference.file === HANDLER_ERROR)
    expect(errorAssets.length).toBeGreaterThan(0)
    for (const reference of errorAssets) {
      expect(reference.path).toMatch(/^\/image\/other\/handlerError\//)
    }
  })

  it('removes the self-drawn brand footers from version warning and qrlogin', () => {
    expect(filesReferencing(PLUGIN_LOGO)).toEqual([])

    for (const source of [versionWarning, qrLogin]) {
      expect(source).not.toContain(VP_LOGO_TAG)
      expect(source).not.toContain('components/VpLogo')
      expect(source).not.toContain('YUNZAI-PLUGIN')
      expect(source).toMatch(FOOTER_SUPPRESSION)
      expect(source).not.toContain(FRAMEWORK_LOGO)
      expect(source).toContain('aria-hidden="true"')
    }

    for (const source of [versionWarning, qrLogin]) {
      expect(source).toMatch(/tracking-\[0\.3em\][^>]*>\s*video-parser\s*</)
    }
  })

  it('keeps live-photo-tip on the shared footer instead of drawing its own plugin mark', () => {
    // 照搬上游重写版之后这张海报不再自绘页脚，而是把品牌整段交还 DefaultLayout。
    // 「一张图上只出现一组品牌」这条不变量还在，只是换了满足方式：原先靠自绘 + ctx 覆写，
    // 现在靠「自己一个品牌元素都不画」，所以三条断言全部翻面，而不是删掉或改成永真。
    expect(livePhotoTip).not.toContain(PLUGIN_LOGO)
    expect(livePhotoTip).not.toContain(INLINE_PLUGIN_LOGO_PATH_DATA)
    expect(livePhotoTip).not.toContain(VP_LOGO_TAG)
    expect(livePhotoTip).not.toContain('components/VpLogo')
    expect(livePhotoTip).not.toContain(FRAMEWORK_LOGO)

    // 关键的一条：既然自己不画品牌，就绝不能再关掉共享页脚，否则这张图上一个品牌都不剩
    expect(livePhotoTip).not.toMatch(FOOTER_SUPPRESSION)
    expect(livePhotoTip).toMatch(/<DefaultLayout\s+\{\.\.\.props\}/)
  })

  it('leaves no template on the retired svg brand artwork', () => {
    for (const logo of RETIRED_LOGOS) {
      expect(filesReferencing(`/image/${logo}`)).toEqual([])
      expect(templateSources.filter(({ source }) => source.includes(logo)).map(({ file }) => file)).toEqual([])
    }

    // vp 矢量图的路径数据只允许待在共享组件 VpLogo.tsx 里，抄第二份出去就等于埋下两版品牌
    expect(templateSources.filter(({ source }) => source.includes(INLINE_PLUGIN_LOGO_PATH_DATA)).map(({ file }) => file))
      .toEqual([VP_LOGO])
  })

  it('resolves every template image path to a real file under resources/image', () => {
    expect(templateSources.length).toBeGreaterThan(50)
    expect(assetReferences.length).toBeGreaterThan(20)

    const unresolved = assetReferences.filter(({ path }) => {
      const withoutPrefix = path.replace(/^\/image\//, '')
      const interpolation = withoutPrefix.indexOf('${')
      // 路径里带插值时只能校验静态前缀那一段目录，例如 level/lv${level}.svg 校验 level/
      const segments = interpolation >= 0
        ? withoutPrefix.slice(0, withoutPrefix.lastIndexOf('/', interpolation)).split('/').filter(Boolean)
        : withoutPrefix.split('/')
      const target = segments.length > 0 ? resolveExactly(segments) : undefined
      if (!target) return true
      return interpolation >= 0 ? !statSync(target).isDirectory() : !statSync(target).isFile()
    })

    expect(unresolved).toEqual([])
  })

  it('routes error-report help to this Yunzai port instead of the Karin upstream', () => {
    expect(handlerError).toContain('https://github.com/huliaiya/video-parser/issues/new/choose')
    expect(handlerError).toContain('https://github.com/huliaiya/video-parser')
    expect(handlerError).not.toContain('https://github.com/ikenxuan/karin-plugin-kkk')
  })

  it('uses Yunzai and Guoba branding in every user-visible utility poster', () => {
    expect(changelog).toContain('锅巴')
    expect(changelog).toContain('git pull')
    expect(changelog).not.toMatch(/Karin WebUI|Karin 根目录|karin-plugin-kkk/)

    // 正面断言只剩 qrlogin：live-photo-tip 照搬上游重写版后整张图不再写框架名，页脚那一份由
    // DefaultLayout 出（已被上面 version.poweredBy 那条守着）。反面断言两张都留着 —— 「不许把
    // Karin 的字样带进来」与自绘不自绘无关，是照搬上游时最容易漏的一条。
    expect(qrLogin).not.toContain('YUNZAI-PLUGIN')
    for (const source of [qrLogin, livePhotoTip]) {
      expect(source).not.toContain('KARIN-PLUGIN')
      expect(source).not.toContain('karin-plugin-kkk')
    }

    expect(qrLogin).toContain('video-parser')
    expect(runtime).toContain('Yunzai 版本')
    expect(runtime).not.toContain('Karin 版本')
  })
})
