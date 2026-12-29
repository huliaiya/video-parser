import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const TIKTOK_LINK = /^https?:\/\/(?:[\w-]+\.)*tiktok\.com\//i;
/**
 * 校验并规范化 TikTok 分享链接
 * @param url 分享链接
 * @returns 成功时携带规范化链接，无法识别时为 unresolved
 */
export function GetTikTokLink(url) {
    const normalized = url.trim();
    if (!TIKTOK_LINK.test(normalized))
        return parseUnresolved(`不是 TikTok 链接: ${url}`);
    return parseSucceeded({ url: normalized });
}
