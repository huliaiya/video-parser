import { Networks } from '../../utils/Network/index.js';
import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const HUISEN_SHORT_LINK = /^https?:\/\/s\.viviv\.com\//i;
const extractQuery = (url, key) => {
    try {
        return new URL(url).searchParams.get(key) ?? '';
    }
    catch {
        const matched = new RegExp(`[?&]${key}=([^&#]+)`).exec(url)?.[1];
        return matched ? decodeURIComponent(matched) : '';
    }
};
/**
 * 解析回森分享链接：短链跟随 302 拿到带 itemId 的落地页，直链直接取查询参数。
 * @param url 回森分享链接（短链 s.viviv.com/xxx 或带 itemId 的 h5 链接）
 * @returns 成功时携带作品 ID 与签名参数，无法识别时为 unresolved
 */
export async function GetHuiSenID(url) {
    let finalUrl = url;
    if (HUISEN_SHORT_LINK.test(url) || !extractQuery(url, 'itemId')) {
        finalUrl = await new Networks({ url }).getLongLink();
    }
    const itemId = extractQuery(finalUrl, 'itemId');
    if (!itemId)
        return parseUnresolved(`回森链接里取不到作品ID: ${url}`);
    const st = extractQuery(finalUrl, 'st');
    return parseSucceeded(st ? { itemId, st } : { itemId });
}
