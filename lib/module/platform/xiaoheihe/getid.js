import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const XIAOHEIHE_LINK_ID = /(?:link_id=|\/bbs\/link\/|\/link\/)(\d+)/i;
const XIAOHEIHE_LINK = /(?:https?:\/\/)?(?:[\w-]+\.)*(?:xiaoheihe\.cn)\/\S*/i;
/**
 * 从小黑盒分享链接里提取帖子 ID。
 * @param url 用户发来的链接
 * @returns 作品 ID 或解析失败结果
 */
export const GetXiaoHeiHeID = (url) => {
    const normalized = url.trim();
    if (!XIAOHEIHE_LINK.test(normalized))
        return parseUnresolved(`不是小黑盒链接: ${url}`);
    const match = XIAOHEIHE_LINK_ID.exec(normalized);
    if (!match?.[1])
        return parseUnresolved(`小黑盒链接里取不到帖子ID: ${url}`);
    return parseSucceeded({ linkId: match[1], url: normalized });
};
