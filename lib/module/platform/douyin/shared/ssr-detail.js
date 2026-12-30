/**
 * 抖音作品详情取数（SSR 免 Cookie 兜底）。
 *
 * 手机网页版免签名接口也失败时，抓 `iesdouyin.com/share/video/<id>/` 分享页，
 * 页面内嵌的 `window._ROUTER_DATA` 里带着作品完整 JSON。全程不需要 Cookie / a_bogus。
 */
import { Networks } from '../../../utils/Network/index.js';
import { isRecord } from '../../../utils/primitives/record.js';
const SSR_SHARE_PAGE_URL = 'https://www.iesdouyin.com/share/video/';
/** 分享页按移动端 UA 返回，其它 UA 可能拿到不含数据的空壳页 */
const SSR_SHARE_UA = 'Mozilla/5.0 (Linux; Android 13; SM-G998B; Build/TP1A.220624.014) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.0.0 Mobile Safari/537.36';
/**
 * 从 `window._ROUTER_DATA = ...` 的赋值里解析出对象。
 *
 * 分享页有两种写法：直接对象字面量，以及整段被 `JSON.stringify` 过一遍的 JSON 字符串
 * （`window._ROUTER_DATA = "{\"loaderData\":...}"`）。后者要先按 JS 字符串字面量取出再解一次。
 */
export const parseRouterData = (html) => {
    const markerIndex = html.indexOf('window._ROUTER_DATA');
    if (markerIndex === -1)
        return undefined;
    const assignIndex = html.indexOf('=', markerIndex);
    if (assignIndex === -1)
        return undefined;
    let i = assignIndex + 1;
    while (i < html.length && /\s/.test(html.charAt(i)))
        i++;
    if (html.charAt(i) === '"') {
        let j = i + 1;
        let escaped = false;
        for (; j < html.length; j++) {
            const c = html.charAt(j);
            if (escaped) {
                escaped = false;
                continue;
            }
            if (c === '\\') {
                escaped = true;
                continue;
            }
            if (c === '"')
                break;
        }
        try {
            const inner = JSON.parse(html.slice(i, j + 1));
            if (typeof inner !== 'string')
                return undefined;
            return JSON.parse(inner);
        }
        catch {
            return undefined;
        }
    }
    if (html.charAt(i) !== '{')
        return undefined;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let j = i; j < html.length; j++) {
        const c = html.charAt(j);
        if (inString) {
            if (escaped)
                escaped = false;
            else if (c === '\\')
                escaped = true;
            else if (c === '"')
                inString = false;
            continue;
        }
        if (c === '"')
            inString = true;
        else if (c === '{')
            depth++;
        else if (c === '}') {
            depth--;
            if (depth === 0) {
                try {
                    return JSON.parse(html.slice(i, j + 1));
                }
                catch {
                    return undefined;
                }
            }
        }
    }
    return undefined;
};
/** 逐层找带 `item_list` 的 `videoInfoRes`，取第一条作品；loader 键名随页面类型变化，不能写死 */
export const findRouterDataItem = (payload) => {
    const stack = [payload];
    const seen = new Set();
    while (stack.length > 0) {
        const cur = stack.pop();
        if (!isRecord(cur) || seen.has(cur))
            continue;
        seen.add(cur);
        const infoRes = cur.videoInfoRes;
        if (isRecord(infoRes) && Array.isArray(infoRes.item_list)) {
            const first = infoRes.item_list.find(isRecord);
            if (first)
                return first;
        }
        for (const value of Object.values(cur)) {
            if (Array.isArray(value))
                stack.push(...value);
            else if (isRecord(value))
                stack.push(value);
        }
    }
    return undefined;
};
export const parseRouterDataItem = (html) => findRouterDataItem(parseRouterData(html));
/**
 * 抓分享页取作品详情。
 * @param awemeId 作品 ID
 * @returns 与 amagi `parseWork` 一致的 `{ data: { aweme_detail } }`；取不到时 undefined
 */
export const fetchDouyinWorkDetailBySSR = async (awemeId) => {
    try {
        const html = await new Networks({
            url: `${SSR_SHARE_PAGE_URL}${awemeId}/`,
            type: 'text',
            headers: { 'User-Agent': SSR_SHARE_UA, Referer: 'https://www.douyin.com/' }
        }).getData();
        if (typeof html !== 'string' || html === '')
            return undefined;
        const item = parseRouterDataItem(html);
        if (!item)
            return undefined;
        return { data: { aweme_detail: item } };
    }
    catch {
        return undefined;
    }
};
