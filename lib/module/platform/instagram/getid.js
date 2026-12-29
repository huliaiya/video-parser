import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const INSTAGRAM_LINK = /^https?:\/\/(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\//i;
/**
 * 校验并规范化 Instagram 分享链接
 * @param url 分享链接
 * @returns 成功时携带规范化链接，无法识别时为 unresolved
 */
export function GetInstagramLink(url) {
    const normalized = url.trim();
    if (!INSTAGRAM_LINK.test(normalized))
        return parseUnresolved(`不是 Instagram 链接: ${url}`);
    return parseSucceeded({ url: normalized });
}
