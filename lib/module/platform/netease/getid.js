import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const NETEASE_ID_PATTERN = /[?&]id=(\d+)/;
const NETEASE_SHORT_LINK = /https?:\/\/(?:163cn\.tv|y\.music\.163\.com\/[a-z]+\/)\S+/i;
const NETEASE_HOST_PATTERN = /(?:^|\/\/)(?:music\.163\.com|y\.music\.163\.com|163cn\.tv)\//i;
/** 从网易云链接中提取歌曲 ID */
export const GetNeteaseID = (url) => {
    const normalized = url.trim();
    if (!NETEASE_HOST_PATTERN.test(normalized))
        return parseUnresolved(`不是网易云音乐链接: ${url}`);
    const match = NETEASE_ID_PATTERN.exec(normalized);
    if (!match?.[1])
        return parseUnresolved(`网易云链接里取不到歌曲 ID: ${url}`);
    return parseSucceeded({ songId: match[1], url: normalized });
};
/** 短链判定，供入口层决定是否要走网络还原 */
export const isNeteaseShortLink = (url) => NETEASE_SHORT_LINK.test(url.trim());
