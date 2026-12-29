import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const FACEBOOK_LINK = /^https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch|fb\.com)\//i;
/**
 * 校验并规范化 Facebook 分享链接
 * @param url 分享链接
 * @returns 成功时携带规范化链接，无法识别时为 unresolved
 */
export function GetFacebookLink(url) {
    const normalized = url.trim();
    if (!FACEBOOK_LINK.test(normalized))
        return parseUnresolved(`不是 Facebook 链接: ${url}`);
    return parseSucceeded({ url: normalized });
}
