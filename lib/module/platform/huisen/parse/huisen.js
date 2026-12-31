import { Base } from '../../../utils/host/Base.js';
import Config from '../../../utils/config/Config.js';
import { Networks } from '../../../utils/Network/index.js';
import { downloadVideo } from '../../../utils/host/upload.js';
import { Render } from '../../../utils/render/Render.js';
import { wasMessageSent } from '../../../utils/primitives/send-result.js';
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '../../../utils/parse/media-tasks.js';
import { reportMedia } from '../../../utils/statistics/media-metrics.js';
import { parseSucceeded, parseUnresolved } from '../../../utils/parse/parse-outcome.js';
import { vpLogger } from '../../../utils/primitives/logger.js';
import { huisenCommentLimit } from '../../common/comment-limit.js';
import { fetchHuisenComments, HUISEN_REFERER, HUISEN_UA } from './comments.js';
const HUISEN_SHARE_API = 'https://h5.getkwai.com/hey-server/api/v1/share/video';
const HUISEN_APP = 'highsheng';
const fetchHuisenFeed = async (itemId, st) => {
    const query = new URLSearchParams({ itemId, app: HUISEN_APP });
    if (st)
        query.set('st', st);
    const response = await new Networks({
        url: `${HUISEN_SHARE_API}?${query.toString()}`,
        headers: { 'User-Agent': HUISEN_UA, Referer: HUISEN_REFERER },
        timeout: 15000
    }).getData();
    if (response?.status !== 0 || !response.data?.feedInfo)
        return undefined;
    return response.data.feedInfo;
};
/** 从作品主体里挑视频直链候选：优先高清，标清兜底，去重后保持原顺序 */
const pickHuisenVideoUrls = (feed) => {
    const info = feed.videoInfo;
    const urls = [
        ...(info?.videoUrls ?? []),
        ...(info?.sdVideoUrls ?? [])
    ].map(item => item?.url);
    return [...new Set(urls.filter((url) => typeof url === 'string' && url.length > 0))];
};
export class HuiSen extends Base {
    /** 本次解析的内容形态，供统计埋点读取 */
    workType;
    async parse(data, context) {
        if (Config.app.parseTip || Config.huisen.tip)
            await this.e.reply('检测到回森链接，开始解析');
        const feed = await fetchHuisenFeed(data.itemId, data.st);
        if (!feed) {
            await this.e.reply('回森作品数据获取失败，链接可能已失效');
            return parseUnresolved(`回森接口未返回作品数据: ${data.itemId}`);
        }
        const videoUrls = pickHuisenVideoUrls(feed);
        const videoUrl = videoUrls[0];
        if (!videoUrl) {
            await this.e.reply('不支持解析的视频');
            return parseUnresolved(`回森作品取不到视频直链: ${data.itemId}`);
        }
        this.workType = 'video';
        const itemId = feed.itemId || data.itemId;
        const commentLimit = huisenCommentLimit();
        const wantComment = Config.huisen.comment !== false && commentLimit > 0;
        let producedOutput = false;
        const sendVideo = async (signal) => {
            const sent = await downloadVideo(this.e, {
                video_url: videoUrl,
                title: {
                    timestampTitle: `tmp_${Date.now()}.mp4`,
                    originTitle: `${feed.caption || '回森视频'}.mp4`
                },
                headers: {
                    ...this.headers,
                    Referer: HUISEN_REFERER
                },
                candidates: videoUrls,
                resource: `huisen:${itemId}:video`,
                signal
            });
            if (sent) {
                producedOutput = true;
                reportMedia({ kind: 'video' });
            }
            else if (!signal.aborted) {
                vpLogger.warn(`[回森] 视频发送失败：downloadVideo 返回 false（itemId=${itemId}，候选地址数=${videoUrls.length}）`);
            }
        };
        const sendComment = wantComment
            ? async (signal) => {
                const comments = await fetchHuisenComments(data.itemId, commentLimit);
                if (signal.aborted)
                    return;
                const img = await Render('huisen/comment', {
                    title: feed.caption || feed.summary || '',
                    authorName: feed.authorInfo?.nickname || '',
                    authorAvatar: feed.authorInfo?.headUrls?.[0]?.url || '',
                    CommentLength: Number(feed.cmtCnt) || comments.length,
                    likeCount: Number(feed.likeCnt) || 0,
                    viewCount: Number(feed.viewCnt) || 0,
                    danmuCount: Number(feed.danmuCnt) || 0,
                    shareCount: Number(feed.shareCnt) || 0,
                    share_url: `https://h5.getkwai.com/html/mulight-web/share/video/index.html?itemId=${data.itemId}`,
                    CommentsData: comments
                });
                if (signal.aborted)
                    return;
                const replyResult = await this.e.reply(img);
                if (!signal.aborted && wasMessageSent(replyResult))
                    producedOutput = true;
            }
            : undefined;
        await runMediaTasks({
            video: sendVideo,
            comment: sendComment
        }, {
            context,
            taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
            onTaskFailure: ({ task, error }) => {
                const taskLabel = task === 'video' ? '视频下载与发送' : '评论图渲染与发送';
                vpLogger.error(`[回森] ${taskLabel}任务失败（itemId=${itemId}）`, error);
            }
        });
        if (!producedOutput)
            return parseUnresolved('回森作品没有产生可发送内容');
        return parseSucceeded();
    }
}
