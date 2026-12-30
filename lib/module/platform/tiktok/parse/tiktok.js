/**
 * TikTok 视频解析。
 *
 * 分享短链（`/t/xxxx`、`vm.tiktok.com/...`）会 302 到作品页，页面内嵌的
 * `__UNIVERSAL_DATA_FOR_REHYDRATION__` 里 `webapp.video-detail.itemInfo.itemStruct`
 * （移动端 SSR 页是 `webapp.reflow.video.detail`）带着视频直链、封面、作者、互动数据与音乐信息。
 *
 * 两个坑：
 * 1. 视频 CDN 与评论接口都认 `tt_chain_token` 这个 cookie，只带 UA 会 403 / 空响应，
 *    所以抓页时把响应头里的 set-cookie 收下来，后面的下载与评论请求复用同一份 Cookie；
 * 2. 评论接口 `www.tiktok.com/api/comment/list/` 只要带 cookie 与 `aid=1988` 就能拿到数据，
 *    不需要签名。
 */
import axios, {} from 'axios';
import { Base } from '../../../utils/host/Base.js';
import Config, { resolveProxy } from '../../../utils/config/Config.js';
import { fromSeconds, reportMedia } from '../../../utils/statistics/media-metrics.js';
import { Networks } from '../../../utils/Network/index.js';
import { createConnectTunnelAgent, resolveConnectProxy } from '../../../utils/Network/tunnel-agent.js';
import { downloadVideo } from '../../../utils/host/upload.js';
import { Render } from '../../../utils/render/Render.js';
import { wasMessageSent } from '../../../utils/primitives/send-result.js';
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '../../../utils/parse/media-tasks.js';
import { parseSucceeded, parseUnresolved } from '../../../utils/parse/parse-outcome.js';
import { vpLogger } from '../../../utils/primitives/logger.js';
import { tiktokCommentLimit } from '../../common/comment-limit.js';
export const TIKTOK_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
/** 移动端 UA：`m.tiktok.com/v/<id>.html` 的 SSR 页只有移动端 UA 才拿得到完整数据 */
export const TIKTOK_MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export const TIKTOK_REFERER = 'https://www.tiktok.com/';
/** 评论接口一页最多给这么多条 */
const TIKTOK_COMMENT_PAGE_SIZE = 20;
/** 封面 / 头像体积上限：超过就当取不到，不往 payload 里塞巨型 base64 */
const TIKTOK_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** 图集最多发多少张：与抖音 / 小红书的图集上限对齐，避免几十张一次性刷屏 */
const TIKTOK_GALLERY_MAX_IMAGES = 9;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const readString = (value) => typeof value === 'string' ? value : '';
/** TikTok 把一部分数字写成字符串（`collectCount: "12401"`），统一转成有限数字 */
const readNumber = (value) => {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : 0;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
};
const readFirstString = (...values) => {
    for (const value of values) {
        const text = readString(value);
        if (text !== '')
            return text;
    }
    return '';
};
/** 页面里内嵌的数据脚本，键固定为 `__UNIVERSAL_DATA_FOR_REHYDRATION__` */
const extractRehydrationData = (html) => {
    const match = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
    const raw = match?.[1];
    if (!raw)
        return undefined;
    try {
        return JSON.parse(raw);
    }
    catch {
        return undefined;
    }
};
const readVideoUrls = (video) => {
    const urls = [];
    const push = (url) => {
        const text = readString(url);
        if (text !== '' && !urls.includes(text))
            urls.push(text);
    };
    push(video.playAddr);
    push(video.downloadAddr);
    const bitrateInfo = Array.isArray(video.bitrateInfo) ? video.bitrateInfo : [];
    for (const item of bitrateInfo) {
        if (!isRecord(item))
            continue;
        const playAddr = isRecord(item.PlayAddr) ? item.PlayAddr : undefined;
        const urlList = Array.isArray(playAddr?.UrlList) ? playAddr.UrlList : [];
        for (const url of urlList)
            push(url);
    }
    return urls;
};
const readImageUrls = (item) => {
    const imagePost = isRecord(item.imagePost) ? item.imagePost : undefined;
    const images = Array.isArray(imagePost?.images) ? imagePost.images : [];
    const urls = [];
    for (const image of images) {
        if (!isRecord(image))
            continue;
        const imageUrl = isRecord(image.imageURL) ? image.imageURL : undefined;
        const urlList = Array.isArray(imageUrl?.urlList) ? imageUrl.urlList : [];
        const url = readFirstString(...urlList);
        if (url !== '' && !urls.includes(url))
            urls.push(url);
    }
    return urls;
};
const readDetailItem = (scope, detailKeys) => {
    for (const key of detailKeys) {
        const detail = scope[key];
        if (!isRecord(detail))
            continue;
        const itemInfo = isRecord(detail.itemInfo) ? detail.itemInfo : undefined;
        const videoDetail = isRecord(detail.videoDetail) ? detail.videoDetail : undefined;
        const videoItemInfo = videoDetail && isRecord(videoDetail.itemInfo) ? videoDetail.itemInfo : undefined;
        for (const candidate of [itemInfo?.itemStruct, videoItemInfo?.itemStruct, detail.itemStruct]) {
            if (isRecord(candidate))
                return candidate;
        }
    }
    return undefined;
};
/**
 * 把页面内嵌数据归一化成 TikTok 视频信息
 * @param html 作品页 HTML
 * @param pageUrl 页面最终地址（canonical 链接兜底）
 * @returns 取不到作品数据时为 undefined
 */
export const normalizeTikTokItem = (html, pageUrl = '') => {
    const data = extractRehydrationData(html);
    if (!isRecord(data))
        return undefined;
    const scope = isRecord(data.__DEFAULT_SCOPE__) ? data.__DEFAULT_SCOPE__ : undefined;
    const item = scope ? readDetailItem(scope, ['webapp.video-detail', 'webapp.reflow.video.detail']) : undefined;
    if (!item)
        return undefined;
    const video = isRecord(item.video) ? item.video : undefined;
    const author = isRecord(item.author) ? item.author : undefined;
    const stats = isRecord(item.stats) ? item.stats : undefined;
    const music = isRecord(item.music) ? item.music : undefined;
    const id = readString(item.id);
    const videoUrls = video ? readVideoUrls(video) : [];
    const imageUrls = readImageUrls(item);
    if (videoUrls.length === 0 && imageUrls.length === 0)
        return undefined;
    const uniqueId = readString(author?.uniqueId);
    const nickname = readString(author?.nickname);
    const shareUrl = pageUrl || (uniqueId && id ? `https://www.tiktok.com/@${uniqueId}/video/${id}` : '');
    return {
        id,
        title: readString(item.desc),
        videoUrls,
        imageUrls,
        cover: video ? readFirstString(video.cover, video.originCover, video.dynamicCover) : '',
        author: nickname || uniqueId,
        authorUniqueId: uniqueId,
        authorAvatar: readFirstString(author?.avatarLarger, author?.avatarMedium, author?.avatarThumb),
        likeCount: readNumber(stats?.diggCount),
        commentCount: readNumber(stats?.commentCount),
        shareCount: readNumber(stats?.shareCount),
        collectCount: readNumber(stats?.collectCount),
        playCount: readNumber(stats?.playCount),
        width: video ? readNumber(video.width) : 0,
        height: video ? readNumber(video.height) : 0,
        duration: video ? readNumber(video.duration) : 0,
        musicTitle: readString(music?.title),
        musicAuthor: readString(music?.authorName),
        shareUrl,
        createTime: readNumber(item.createTime)
    };
};
const cookieHeaderOf = (setCookie) => {
    const list = Array.isArray(setCookie) ? setCookie : typeof setCookie === 'string' ? [setCookie] : [];
    return list
        .map(item => String(item).split(';')[0]?.trim() ?? '')
        .filter(Boolean)
        .join('; ');
};
/** 锅巴「基础配置」里填的 TikTok Cookie（未填为空串） */
export const configuredTikTokCookie = () => Config.cookies.tiktok;
/**
 * 合并两段 Cookie 头，同名键以后一段为准。
 * @param base 基础 Cookie（如响应 set-cookie）
 * @param override 覆盖 Cookie（如用户配置）
 * @returns 拼接好的 Cookie 头
 */
export const mergeCookieHeaders = (base, override) => {
    const merged = new Map();
    for (const header of [base, override]) {
        for (const pair of header.split(';')) {
            const trimmed = pair.trim();
            if (!trimmed)
                continue;
            const index = trimmed.indexOf('=');
            if (index <= 0)
                continue;
            merged.set(trimmed.slice(0, index), trimmed.slice(index + 1));
        }
    }
    return [...merged.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
};
/** 经插件代理（CONNECT 隧道）发 GET；TikTok 在容器直连不通 */
const tiktokGet = async (url, headers, timeout = 20000) => {
    const proxy = resolveConnectProxy(resolveProxy(Config.request?.proxy));
    return await axios.get(url, {
        httpsAgent: proxy ? createConnectTunnelAgent(proxy) : undefined,
        proxy: false,
        headers,
        timeout,
        maxRedirects: 6,
        validateStatus: () => true
    });
};
/**
 * 抓 TikTok 页面（跟随短链 302 跳转）
 * @param url 分享链接
 * @returns 最终地址、页面 HTML 与 Cookie；请求失败时为 undefined
 */
export const fetchTikTokPage = async (url) => {
    try {
        const configured = configuredTikTokCookie();
        const headers = {
            'User-Agent': TIKTOK_UA,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            Referer: TIKTOK_REFERER
        };
        if (configured)
            headers.Cookie = configured;
        const response = await tiktokGet(url, headers);
        if (response.status !== 200) {
            vpLogger.warn(`[TikTok] 页面抓取返回 ${response.status}${response.status === 401 || response.status === 403 || response.status === 429 ? '，可能被风控限制，请在锅巴基础配置填写 TikTok Cookie' : ''}`);
            return undefined;
        }
        const html = typeof response.data === 'string' ? response.data : String(response.data ?? '');
        const finalUrl = String(response.request?.res?.responseUrl || url);
        return { html, finalUrl, cookie: mergeCookieHeaders(cookieHeaderOf(response.headers?.['set-cookie']), configured) };
    }
    catch (error) {
        vpLogger.warn('[TikTok] 页面抓取失败', error);
        return undefined;
    }
};
/** 从作品链接里抽作品 id（短链没有 id，返回 undefined） */
export const extractTikTokAwemeId = (url) => url.match(/\/(?:video|photo)\/(\d{10,})/)?.[1];
/** 图片作品的 `/photo/<id>` 页不内嵌作品数据，同 id 的 `/video/<id>` 页才带 `imagePost` */
export const toTikTokVideoPageUrl = (url) => url.replace(/\/photo\/(\d{10,})/, '/video/$1');
/**
 * 移动端 SSR 页兜底：抓 `m.tiktok.com/v/<id>.html`，用移动端 UA 拿 `webapp.reflow.video.detail`。
 * 桌面页改版后不再带 `webapp.video-detail`，抓页拿不到数据时靠这条兜底。
 * @param awemeId 作品 id
 * @returns 与 fetchTikTokPage 同形状；取不到时 undefined
 */
export const fetchTikTokSsrPage = async (awemeId) => {
    if (!/^\d{10,}$/.test(awemeId))
        return undefined;
    try {
        const response = await tiktokGet(`https://m.tiktok.com/v/${awemeId}.html`, {
            'User-Agent': TIKTOK_MOBILE_UA,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            Referer: TIKTOK_REFERER
        });
        const html = typeof response.data === 'string' ? response.data : '';
        if (html === '')
            return undefined;
        const finalUrl = String(response.request?.res?.responseUrl ?? `https://m.tiktok.com/v/${awemeId}.html`);
        return {
            html,
            finalUrl,
            cookie: mergeCookieHeaders(cookieHeaderOf(response.headers?.['set-cookie']), configuredTikTokCookie())
        };
    }
    catch (error) {
        vpLogger.warn('[TikTok] SSR 兜底页抓取失败', error);
        return undefined;
    }
};
/** 抓取并解析 TikTok 作品 */
export const fetchTikTokVideo = async (url) => {
    const page = await fetchTikTokPage(url);
    const direct = page ? normalizeTikTokItem(page.html, page.finalUrl) : undefined;
    if (direct && page)
        return { video: direct, cookie: page.cookie };
    const resolvedUrl = page?.finalUrl || url;
    const videoPageUrl = toTikTokVideoPageUrl(resolvedUrl);
    if (videoPageUrl !== resolvedUrl) {
        const videoPage = await fetchTikTokPage(videoPageUrl);
        const videoItem = videoPage ? normalizeTikTokItem(videoPage.html, videoPage.finalUrl) : undefined;
        if (videoItem && videoPage)
            return { video: videoItem, cookie: videoPage.cookie };
    }
    const awemeId = extractTikTokAwemeId(url) ?? extractTikTokAwemeId(resolvedUrl);
    if (!awemeId)
        return undefined;
    const ssr = await fetchTikTokSsrPage(awemeId);
    if (!ssr)
        return undefined;
    const video = normalizeTikTokItem(ssr.html, ssr.finalUrl);
    if (!video)
        return undefined;
    return { video, cookie: ssr.cookie };
};
const normalizeTikTokComment = (raw) => {
    if (!isRecord(raw))
        return undefined;
    const user = isRecord(raw.user) ? raw.user : undefined;
    const avatarThumb = user && isRecord(user.avatar_thumb) ? user.avatar_thumb : undefined;
    const avatarList = Array.isArray(avatarThumb?.url_list) ? avatarThumb.url_list : [];
    const text = readString(raw.text);
    if (text === '')
        return undefined;
    return {
        id: readString(raw.cid),
        author: readString(user?.nickname) || readString(user?.unique_id),
        authorAvatar: readFirstString(...avatarList),
        text,
        likes: readNumber(raw.digg_count),
        createTime: readNumber(raw.create_time),
        ipLabel: readString(raw.ip_label),
        replyCount: readNumber(raw.reply_comment_total)
    };
};
/**
 * 抓取 TikTok 作品评论
 * @param awemeId 作品 ID
 * @param cookie 抓页拿到的 Cookie 头
 * @param limit 最多取几条
 * @returns 评论数组；请求失败时返回空数组（不阻断视频发送）
 */
export const fetchTikTokComments = async (awemeId, cookie, limit) => {
    if (!awemeId || limit <= 0)
        return [];
    const comments = [];
    let cursor = 0;
    try {
        while (comments.length < limit) {
            // 接口的 count 是每页上限、实际可能给不满（实测要 3 条只返 2 条），固定按整页要、由本地截断
            const url = `https://www.tiktok.com/api/comment/list/?aweme_id=${encodeURIComponent(awemeId)}&count=${TIKTOK_COMMENT_PAGE_SIZE}&cursor=${cursor}&aid=1988`;
            const response = await tiktokGet(url, {
                'User-Agent': TIKTOK_UA,
                Referer: TIKTOK_REFERER,
                Cookie: cookie,
                Accept: 'application/json, text/plain, */*'
            }, 15000);
            if (response.status !== 200 || !isRecord(response.data))
                break;
            const list = Array.isArray(response.data.comments) ? response.data.comments : [];
            for (const raw of list) {
                const comment = normalizeTikTokComment(raw);
                if (!comment)
                    continue;
                comments.push(comment);
                if (comments.length >= limit)
                    break;
            }
            const hasMore = response.data.has_more === true || Number(response.data.has_more) === 1;
            if (!hasMore || list.length === 0)
                break;
            const nextCursor = readNumber(response.data.cursor);
            if (nextCursor <= cursor)
                break;
            cursor = nextCursor;
        }
    }
    catch (error) {
        vpLogger.warn('[TikTok] 评论获取失败，本次不附带评论', error);
    }
    return comments.slice(0, limit);
};
/**
 * 把 TikTok CDN 图片（封面 / 头像 / 评论头像）转成 data URL。
 * 模板侧直连 TikTok CDN 不通，拉不到就返回空串，模板在对应格子为空时整块不画。
 * @param url 图片地址
 * @returns `data:image/...;base64,...` 或空串
 */
export const fetchTikTokImageAsDataUrl = async (url) => {
    if (!url || !/^https?:\/\//i.test(url))
        return '';
    try {
        const response = await new Networks({
            url,
            headers: { Referer: TIKTOK_REFERER, 'User-Agent': TIKTOK_UA },
            type: 'arraybuffer',
            timeout: 15000,
            maxRetries: 1
        }).request();
        const raw = response.data;
        const buffer = Buffer.isBuffer(raw)
            ? raw
            : raw instanceof ArrayBuffer
                ? Buffer.from(raw)
                : ArrayBuffer.isView(raw)
                    ? Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
                    : undefined;
        if (!buffer || buffer.length === 0 || buffer.length > TIKTOK_IMAGE_MAX_BYTES)
            return '';
        const contentType = String(response.headers?.['content-type'] ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
        const mime = /^image\/(?:jpeg|jpg|png|webp|gif)$/.test(contentType) ? contentType : 'image/jpeg';
        return `data:${mime};base64,${buffer.toString('base64')}`;
    }
    catch (error) {
        vpLogger.warn(`[TikTok] 图片转 data URL 失败，模板将跳过该图: ${url}`, error);
        return '';
    }
};
export class TikTok extends Base {
    /** 本次解析的内容形态，供统计埋点读取 */
    workType;
    async parse(data, context) {
        if (Config.app.parseTip || Config.tiktok.tip)
            await this.e.reply('检测到 TikTok 链接，开始解析');
        const fetched = await fetchTikTokVideo(data.url);
        if (!fetched) {
            const hint = configuredTikTokCookie()
                ? '；若仍失败可更新锅巴「基础配置」里的 TikTok Cookie'
                : '，可在锅巴「基础配置」填写 TikTok Cookie 后重试';
            await this.e.reply(`TikTok 视频数据获取失败，链接可能已失效或需要登录${hint}`);
            return parseUnresolved(`TikTok 页面未返回视频数据: ${data.url}`);
        }
        const { video, cookie } = fetched;
        this.workType = video.imageUrls.length > 0 && video.videoUrls.length === 0 ? 'gallery' : 'video';
        let producedOutput = false;
        // TikTok CDN 在容器直连不通，封面与头像先用插件网络层（带代理）拉回来内联成 data URL
        const [coverDataUrl, authorAvatarDataUrl] = await Promise.all([
            fetchTikTokImageAsDataUrl(video.cover),
            fetchTikTokImageAsDataUrl(video.authorAvatar)
        ]);
        const commentLimit = tiktokCommentLimit();
        const rawComments = commentLimit > 0 ? await fetchTikTokComments(video.id, cookie, commentLimit) : [];
        const comments = await Promise.all(rawComments.map(async (comment) => ({
            ...comment,
            authorAvatar: comment.authorAvatar ? await fetchTikTokImageAsDataUrl(comment.authorAvatar) : ''
        })));
        const sendInfo = async (signal) => {
            if (signal.aborted)
                return;
            const img = await Render('tiktok/info', {
                title: video.title,
                author: video.author,
                authorAvatar: authorAvatarDataUrl,
                cover: coverDataUrl,
                likeCount: video.likeCount,
                commentCount: video.commentCount,
                shareCount: video.shareCount,
                collectCount: video.collectCount,
                playCount: video.playCount,
                width: video.width,
                height: video.height,
                mediaId: video.id,
                shareUrl: video.shareUrl,
                createTime: video.createTime,
                musicTitle: video.musicTitle,
                musicAuthor: video.musicAuthor,
                comments
            });
            const result = await this.e.reply(img);
            if (!signal.aborted && wasMessageSent(result))
                producedOutput = true;
        };
        const sendVideo = video.videoUrls.length > 0
            ? async (signal) => {
                if (signal.aborted)
                    return;
                const sent = await downloadVideo(this.e, {
                    video_url: video.videoUrls[0],
                    title: {
                        timestampTitle: `tmp_${Date.now()}.mp4`,
                        originTitle: `${video.title.slice(0, 60) || 'TikTok视频'}.mp4`
                    },
                    headers: {
                        ...this.headers,
                        'User-Agent': TIKTOK_UA,
                        Cookie: cookie,
                        Referer: TIKTOK_REFERER
                    },
                    candidates: video.videoUrls,
                    resource: `tiktok:${video.id || data.url}:video`,
                    signal
                }, {
                    // TikTok CDN 在容器 / 宿主侧直连不通，只能经插件自己的代理下载
                    forceLocal: true
                });
                if (sent) {
                    producedOutput = true;
                    reportMedia({ kind: 'video', durationMs: fromSeconds(video.duration) });
                }
            }
            : undefined;
        // 图集作品：图片同样走插件网络层拉回并内联成 base64，宿主直连 TikTok CDN 拿不到
        const sendImages = video.imageUrls.length > 0
            ? async (signal) => {
                if (signal.aborted)
                    return;
                const targets = video.imageUrls.slice(0, TIKTOK_GALLERY_MAX_IMAGES);
                const dataUrls = await Promise.all(targets.map(async (url) => await fetchTikTokImageAsDataUrl(url)));
                const segments = dataUrls
                    .filter(url => url !== '')
                    .map(url => segment.image(url.replace(/^data:image\/[^;]+;base64,/, 'base64://')));
                if (segments.length === 0)
                    return;
                const result = await this.e.reply(segments);
                if (!signal.aborted && wasMessageSent(result)) {
                    producedOutput = true;
                    for (let i = 0; i < segments.length; i += 1)
                        reportMedia({ kind: 'image' });
                }
            }
            : undefined;
        await runMediaTasks({
            poster: sendInfo,
            video: sendVideo,
            image: sendImages
        }, {
            context,
            taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
            onTaskFailure: ({ task, error }) => {
                const taskLabel = task === 'video' ? '视频下载与发送' : task === 'image' ? '图集图片发送' : '信息卡渲染与发送';
                vpLogger.error(`[TikTok] ${taskLabel}任务失败`, error);
            }
        });
        if (!producedOutput)
            return parseUnresolved('TikTok 视频没有产生可发送内容');
        return parseSucceeded();
    }
}
