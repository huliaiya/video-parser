import { Base } from '../../../utils/host/Base.js';
import Config from '../../../utils/config/Config.js';
import { Networks } from '../../../utils/Network/index.js';
import { downloadVideo } from '../../../utils/host/upload.js';
import { Render } from '../../../utils/render/Render.js';
import { wasMessageSent } from '../../../utils/primitives/send-result.js';
import { runMediaTasks, VIDEO_DOWNLOAD_TIMEOUT_MS } from '../../../utils/parse/media-tasks.js';
import { fromSeconds, reportMedia } from '../../../utils/statistics/media-metrics.js';
import { parseSucceeded, parseUnresolved } from '../../../utils/parse/parse-outcome.js';
import { vpLogger } from '../../../utils/primitives/logger.js';
import { isRecord } from '../../../utils/primitives/record.js';
const YOUTUBE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const YOUTUBE_REFERER = 'https://www.youtube.com/';
const YOUTUBE_INNERTUBE = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
/** ANDROID_VR 客户端是实测唯一能拿到带直链格式的 innertube 客户端，WEB 会返回 UNPLAYABLE */
const ANDROID_VR_CONTEXT = {
    client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        androidSdkVersion: 32,
        osName: 'Android',
        osVersion: '12L',
        userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
        hl: 'en'
    }
};
const readString = (value) => (typeof value === 'string' ? value : '');
const readNumber = (value) => {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
};
const normalizeFormat = (raw) => {
    if (!isRecord(raw))
        return undefined;
    const url = readString(raw.url);
    if (url === '')
        return undefined;
    return {
        url,
        mimeType: readString(raw.mimeType),
        width: readNumber(raw.width),
        height: readNumber(raw.height),
        contentLength: readNumber(raw.contentLength),
        quality: readString(raw.qualityLabel) || readString(raw.quality)
    };
};
/** 从 innertube 响应里挑出可下载的视频流：优先 muxed（带音频，不用 ffmpeg 合并），没有才退回自适应流 */
const pickVideoUrls = (streamingData) => {
    const normalizeList = (list) => {
        if (!Array.isArray(list))
            return [];
        const result = [];
        for (const item of list) {
            const normalized = normalizeFormat(item);
            if (normalized)
                result.push(normalized);
        }
        return result;
    };
    const muxed = normalizeList(streamingData.formats)
        .filter(item => item.mimeType.startsWith('video/'))
        .sort((a, b) => b.height - a.height);
    if (muxed.length > 0)
        return muxed;
    return normalizeList(streamingData.adaptiveFormats)
        .filter(item => item.mimeType.startsWith('video/'))
        .sort((a, b) => b.height - a.height);
};
/** 拉取 YouTube 视频信息（innertube ANDROID_VR 客户端，无需 API key / yt-dlp） */
export const fetchYouTubeVideo = async (videoId) => {
    let response;
    try {
        const network = new Networks({
            url: YOUTUBE_INNERTUBE,
            method: 'POST',
            type: 'json',
            headers: {
                'User-Agent': YOUTUBE_UA,
                'Content-Type': 'application/json',
                Origin: 'https://www.youtube.com'
            },
            body: { context: ANDROID_VR_CONTEXT, videoId }
        });
        response = await network.getData();
    }
    catch (error) {
        vpLogger.warn(`[YouTube] innertube 请求失败: videoId=${videoId}`, error);
        return undefined;
    }
    const playability = isRecord(response.playabilityStatus) ? response.playabilityStatus : undefined;
    const status = readString(playability?.status);
    if (status !== 'OK') {
        vpLogger.warn(`[YouTube] innertube 返回不可播放: videoId=${videoId} status=${status}`);
        return undefined;
    }
    const details = isRecord(response.videoDetails) ? response.videoDetails : undefined;
    const streaming = isRecord(response.streamingData) ? response.streamingData : undefined;
    if (!details || !streaming)
        return undefined;
    const formats = pickVideoUrls(streaming);
    if (formats.length === 0) {
        vpLogger.warn(`[YouTube] 没有可用视频流: videoId=${videoId}`);
        return undefined;
    }
    const thumbnails = isRecord(details.thumbnail) && Array.isArray(details.thumbnail.thumbnails)
        ? details.thumbnail.thumbnails
        : [];
    const lastThumb = thumbnails.length > 0 ? thumbnails[thumbnails.length - 1] : undefined;
    const cover = isRecord(lastThumb) ? readString(lastThumb.url) : '';
    const best = formats[0];
    return {
        id: videoId,
        title: readString(details.title),
        author: readString(details.author),
        videoUrls: formats.map(item => item.url),
        cover,
        authorAvatar: '',
        durationSeconds: readNumber(details.lengthSeconds),
        viewCount: readNumber(details.viewCount),
        width: best.width,
        height: best.height,
        description: readString(details.shortDescription).slice(0, 500),
        shareUrl: `https://www.youtube.com/watch?v=${videoId}`
    };
};
const YOUTUBE_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** 把封面图转成 data URL；拉不到返回空串，模板对应格子不画 */
export const fetchYouTubeImageAsDataUrl = async (url) => {
    if (!url || !/^https?:\/\//i.test(url))
        return '';
    try {
        const network = new Networks({
            url,
            type: 'arraybuffer',
            timeout: 15000,
            headers: { 'User-Agent': YOUTUBE_UA, Referer: YOUTUBE_REFERER }
        });
        const buffer = await network.getData();
        if (!(buffer instanceof ArrayBuffer) || buffer.byteLength === 0 || buffer.byteLength > YOUTUBE_IMAGE_MAX_BYTES)
            return '';
        const bytes = Buffer.from(buffer);
        const mime = bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png' : 'image/jpeg';
        return `data:${mime};base64,${bytes.toString('base64')}`;
    }
    catch (error) {
        vpLogger.warn(`[YouTube] 图片转 data URL 失败，模板将跳过该图: ${url}`, error);
        return '';
    }
};
export class YouTube extends Base {
    /** 本次解析的内容形态，供统计埋点读取 */
    workType;
    async parse(data, context) {
        if (Config.app.parseTip || Config.youtube.tip)
            await this.e.reply('检测到 YouTube 链接，开始解析');
        const video = await fetchYouTubeVideo(data.videoId);
        if (!video) {
            await this.e.reply('YouTube 视频数据获取失败，链接可能已失效或视频不可播放');
            return parseUnresolved(`YouTube 视频数据获取失败: ${data.videoId}`);
        }
        this.workType = 'video';
        let producedOutput = false;
        const [coverDataUrl, authorAvatarDataUrl] = await Promise.all([
            fetchYouTubeImageAsDataUrl(video.cover),
            fetchYouTubeImageAsDataUrl(video.authorAvatar)
        ]);
        const sendInfo = async (signal) => {
            if (signal.aborted)
                return;
            const img = await Render('youtube/info', {
                title: video.title,
                author: video.author,
                authorAvatar: authorAvatarDataUrl,
                cover: coverDataUrl,
                durationSeconds: video.durationSeconds,
                viewCount: video.viewCount,
                width: video.width,
                height: video.height,
                description: video.description,
                mediaId: video.id,
                shareUrl: video.shareUrl
            });
            const result = await this.e.reply(img);
            if (!signal.aborted && wasMessageSent(result))
                producedOutput = true;
        };
        const sendVideo = video.videoUrls.length > 0
            ? async (signal) => {
                if (signal.aborted)
                    return;
                const sent = await downloadVideo(this.e, {
                    video_url: video.videoUrls[0],
                    title: {
                        timestampTitle: `tmp_${Date.now()}.mp4`,
                        originTitle: `${video.title.slice(0, 60) || 'YouTube视频'}.mp4`
                    },
                    headers: {
                        ...this.headers,
                        'User-Agent': YOUTUBE_UA,
                        Referer: YOUTUBE_REFERER
                    },
                    candidates: video.videoUrls,
                    resource: `youtube:${video.id || data.videoId}:video`,
                    signal
                }, {
                    forceLocal: true
                });
                if (sent) {
                    producedOutput = true;
                    reportMedia({ kind: 'video', durationMs: fromSeconds(video.durationSeconds) });
                }
            }
            : undefined;
        await runMediaTasks({
            poster: sendInfo,
            video: sendVideo
        }, {
            context,
            taskTimeoutMs: { video: VIDEO_DOWNLOAD_TIMEOUT_MS },
            onTaskFailure: ({ task, error }) => {
                const taskLabel = task === 'video' ? '视频下载与发送' : '信息卡渲染与发送';
                vpLogger.error(`[YouTube] ${taskLabel}任务失败`, error);
            }
        });
        if (!producedOutput)
            return parseUnresolved('YouTube 视频没有产生可发送内容');
        return parseSucceeded();
    }
}
