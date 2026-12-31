import { Base } from '../../../utils/host/Base.js';
import Config from '../../../utils/config/Config.js';
import { downloadVideo } from '../../../utils/host/upload.js';
import { wasMessageSent } from '../../../utils/primitives/send-result.js';
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '../../../utils/parse/media-tasks.js';
import { reportMedia } from '../../../utils/statistics/media-metrics.js';
import { Render } from '../../../utils/render/Render.js';
import { hongguoCommentLimit } from '../../common/comment-limit.js';
import { parseSucceeded, parseUnresolved } from '../../../utils/parse/parse-outcome.js';
import { vpLogger } from '../../../utils/primitives/logger.js';
import { isRecord } from '../../../utils/primitives/record.js';
const toStringValue = (value) => typeof value === 'string' ? value.trim() : '';
const toNumberValue = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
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
 * 把 pageData 归一化成剧集信息（纯函数）
 * @param data 落地页地址与 pageData
 * @returns 归一化后的剧集信息
 */
export const normalizeHongguoSeries = (data) => {
    const pageData = data.pageData;
    const seriesData = isRecord(pageData.series_data) ? pageData.series_data : {};
    const videoMeta = isRecord(seriesData.video_meta) ? seriesData.video_meta : {};
    const chapterIds = Array.isArray(pageData.chapter_ids) ? pageData.chapter_ids.map(String) : [];
    const order = toNumberValue(pageData.chapter_order);
    const commentSection = isRecord(pageData.comment_section) ? pageData.comment_section : undefined;
    const comments = Array.isArray(commentSection?.comments)
        ? commentSection.comments.filter(isRecord)
        : [];
    return {
        title: toStringValue(seriesData.title),
        intro: toStringValue(seriesData.series_intro),
        cover: toStringValue(seriesData.series_cover),
        category: toStringValue(seriesData.category),
        totalEpisodes: toNumberValue(seriesData.serial_count),
        currentEpisode: order || (chapterIds.length ? 1 : 0),
        chapterCount: chapterIds.length,
        bookId: extractQuery(data.finalUrl, 'video_id'),
        vid: extractQuery(data.finalUrl, 'vid') || toStringValue(pageData.used_chapter_id) || chapterIds[0] || '',
        popularity: toNumberValue(seriesData.popularity),
        playCount: toNumberValue(seriesData.series_play_cnt),
        likeCount: toNumberValue(seriesData.like_count),
        commentCount: toNumberValue(seriesData.comment_count),
        width: toNumberValue(videoMeta.width),
        height: toNumberValue(videoMeta.height),
        playUrl: toStringValue(seriesData.play_url),
        comments
    };
};
/**
 * 组装给模板 `hongguo/info` 的剧集信息数据
 * @param series 归一化后的剧集信息
 * @returns 模板数据
 */
export const buildHongguoInfoData = (series) => ({
    title: series.title,
    currentEpisode: series.currentEpisode,
    totalEpisodes: series.totalEpisodes,
    category: series.category,
    popularity: series.popularity,
    playCount: series.playCount,
    likeCount: series.likeCount,
    width: series.width,
    height: series.height,
    bookId: series.bookId,
    vid: series.vid,
    intro: series.intro,
    cover: series.cover,
    hasPreview: Boolean(series.playUrl)
});
/** 分享页的 comment_date 是 YYYY-MM-DD，转成评论模板用的毫秒时间戳 */
const parseHongguoCommentTime = (value) => {
    const text = toStringValue(value);
    const time = Date.parse(`${text}T00:00:00`);
    return Number.isFinite(time) ? time : 0;
};
/** 把分享页的原始评论归一化成评论模板的字段形状 */
export const normalizeHongguoComments = (raw) => raw.map(item => ({
    cmtId: toStringValue(item.comment_id),
    nickname: toStringValue(item.nickname),
    headUrl: toStringValue(item.avatar),
    content: toStringValue(item.content),
    likeCnt: toNumberValue(item.digg_count),
    createTime: parseHongguoCommentTime(item.comment_date)
}));
/**
 * 组装给模板 `hongguo/comment` 的作品评论数据
 * @param series 归一化后的剧集信息
 * @param comments 已归一化的评论列表
 * @returns 模板数据
 */
export const buildHongguoCommentData = (series, comments) => ({
    title: series.title,
    intro: series.intro,
    cover: series.cover,
    popularity: series.popularity,
    playCount: series.playCount,
    likeCount: series.likeCount,
    CommentLength: series.commentCount || comments.length,
    CommentsData: comments
});
export class Hongguo extends Base {
    /** 本次解析的内容形态，供统计埋点读取 */
    workType;
    async parse(data, context) {
        if (Config.app.parseTip || Config.hongguo.tip)
            await this.e.reply('检测到红果短剧链接，开始解析');
        const series = normalizeHongguoSeries(data);
        if (!series.title && !series.playUrl) {
            await this.e.reply('红果短剧数据解析失败，链接可能已失效');
            return parseUnresolved(`红果短剧页面未返回可解析数据: ${data.finalUrl}`);
        }
        this.workType = 'video';
        const infoData = buildHongguoInfoData(series);
        let producedOutput = false;
        const sendInfo = async (signal) => {
            if (signal.aborted)
                return;
            const img = await Render('hongguo/info', infoData);
            if (!img || signal.aborted)
                return;
            const replyResult = await this.e.reply(img);
            if (!signal.aborted && wasMessageSent(replyResult))
                producedOutput = true;
        };
        const sendVideo = series.playUrl
            ? async (signal) => {
                const sent = await downloadVideo(this.e, {
                    video_url: series.playUrl,
                    title: {
                        timestampTitle: `tmp_${Date.now()}.mp4`,
                        originTitle: `${series.title || '红果短剧'}.mp4`
                    },
                    headers: {
                        ...this.headers,
                        Referer: data.finalUrl
                    },
                    signal
                });
                if (sent) {
                    producedOutput = true;
                    reportMedia({ kind: 'video' });
                }
            }
            : undefined;
        const limit = Config.hongguo.comment === false ? 0 : hongguoCommentLimit();
        const sendComment = limit > 0 && series.comments.length > 0
            ? async (signal) => {
                if (signal.aborted)
                    return;
                const comments = normalizeHongguoComments(series.comments.slice(0, limit));
                const img = await Render('hongguo/comment', buildHongguoCommentData(series, comments));
                if (!img || signal.aborted)
                    return;
                if (wasMessageSent(await this.e.reply(img)))
                    producedOutput = true;
            }
            : undefined;
        await runMediaTasks({
            poster: sendInfo,
            video: sendVideo,
            comment: sendComment
        }, {
            context,
            taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
            onTaskFailure: ({ task, error }) => {
                const taskLabel = task === 'video' ? '试看片段下载与发送' : task === 'comment' ? '评论图渲染与发送' : '剧集信息发送';
                vpLogger.error(`[红果短剧] ${taskLabel}任务失败`, error);
            }
        });
        if (!producedOutput)
            return parseUnresolved('红果短剧没有产生可发送内容');
        return parseSucceeded();
    }
}
