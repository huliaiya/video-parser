import { Networks } from '../../../utils/Network/index.js';
const HUISEN_COMMENT_API = 'https://h5.getkwai.com/hey-comment-server/api/v1/comments';
const HUISEN_APP = 'highsheng';
/** 回森 H5 接口要求的手机 UA */
export const HUISEN_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
/** 回森 H5 接口的 Referer */
export const HUISEN_REFERER = 'https://h5.getkwai.com/';
const normalizeHuisenComment = (raw) => ({
    cmtId: String(raw.cmtId ?? ''),
    nickname: String(raw.nickName ?? ''),
    headUrl: raw.headUrls?.[0]?.url ?? '',
    content: String(raw.content ?? ''),
    likeCnt: Number(raw.likeCnt) || 0,
    createTime: Number(raw.createTime) || 0,
    isAuthor: raw.author === true,
    replyCnt: Number(raw.replyCnt) || 0
});
/**
 * 取回森作品评论（免登录）。
 *
 * 接口一页只给 9~10 条根评论，按 nextCursor 翻页直到凑够 limit 或没有更多。
 * 取数失败直接返回已取得的评论（可能为空），由调用方决定是否渲染评论图。
 *
 * @param itemId 作品 ID
 * @param limit 目标条数
 * @returns 归一化后的评论列表
 */
export async function fetchHuisenComments(itemId, limit) {
    if (limit <= 0)
        return [];
    const comments = [];
    let cursor = '';
    // 上限 10 页（≈100 条）兜底，避免接口异常返回同一个 cursor 时死循环
    for (let page = 0; page < 10 && comments.length < limit; page++) {
        const query = new URLSearchParams({ itemId, type: '0', cursor, app: HUISEN_APP });
        const response = await new Networks({
            url: `${HUISEN_COMMENT_API}?${query.toString()}`,
            headers: { 'User-Agent': HUISEN_UA, Referer: HUISEN_REFERER },
            timeout: 15000
        }).getData();
        if (response?.status !== 0 || !response.data)
            break;
        const payload = response.data;
        for (const rawId of payload.rootCmts ?? []) {
            const raw = payload.cmtMap?.[String(rawId)];
            if (!raw)
                continue;
            comments.push(normalizeHuisenComment(raw));
            if (comments.length >= limit)
                break;
        }
        if (!payload.hasMore || !payload.nextCursor)
            break;
        cursor = payload.nextCursor;
    }
    return comments;
}
