import { parseSucceeded, parseUnresolved } from '../../utils/parse/parse-outcome.js';
const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
    'www.youtu.be'
]);
const pickYouTubeId = (url) => {
    let parsed;
    try {
        parsed = new URL(url);
    }
    catch {
        return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host))
        return undefined;
    if (host === 'youtu.be' || host === 'www.youtu.be') {
        const id = parsed.pathname.split('/').filter(Boolean)[0];
        return id && YOUTUBE_ID_PATTERN.test(id) ? id : undefined;
    }
    const v = parsed.searchParams.get('v');
    if (v && YOUTUBE_ID_PATTERN.test(v))
        return v;
    const segments = parsed.pathname.split('/').filter(Boolean);
    const marker = segments[0];
    if ((marker === 'shorts' || marker === 'live' || marker === 'embed') && segments[1] && YOUTUBE_ID_PATTERN.test(segments[1])) {
        return segments[1];
    }
    return undefined;
};
/** 解析 YouTube 链接，抽出视频 ID */
export const GetYouTubeID = (url) => {
    const normalized = url.trim();
    const videoId = pickYouTubeId(normalized);
    if (!videoId)
        return parseUnresolved(`不是有效的 YouTube 视频链接: ${url}`);
    return parseSucceeded({ videoId });
};
