/**
 * 抖音作品详情取数：amagi 的 `parseWork` 偶发 `risk/SIGNATURE_REFUSED`（a_bogus 签名被平台拒）时，
 * 改用抖音手机网页版的免签名组合再取一次。
 *
 * 免签名组合的 query / UA / Origin / Referer 必须整套照搬：上游 amagi 7.0.0-beta.12 起在
 * `webMobileWorkDetailRequest` 里验证过「只改 UA 或 aid 不生效」，这里逐字段抄下来。
 */
import Config from '../../../utils/config/Config.js';
import { Networks } from '../../../utils/Network/index.js';
import { AmagiError } from '../../../utils/amagi/soft-error.js';
import { vpLogger } from '../../../utils/primitives/logger.js';
import { isRecord } from '../../../utils/primitives/record.js';
import { fetchDouyinWorkDetailBySSR } from './ssr-detail.js';
const DOUYIN_DETAIL_URL = 'https://www.douyin.com/aweme/v1/web/aweme/detail/';
/** 与下面的 query 成套配对，换 UA 会让整套组合失效 */
const MOBILE_WEB_UA = 'Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36';
const MOBILE_WEB_QUERY = {
    aid: '1128',
    app_name: 'aweme',
    version_code: '400700',
    version_name: '40.7.0',
    update_version_code: '40709900',
    device_platform: 'android',
    os: 'android',
    os_version: '13',
    channel: 'googleplay',
    device_type: 'SM-G998B',
    device_brand: 'samsung',
    language: 'zh',
    region: 'CN'
};
/**
 * 这次失败是不是「签名被拒」。
 * @param error 捕获到的异常
 * @returns 是 `AmagiError` 且 v7 错误码为 `SIGNATURE_REFUSED` 时为 true
 */
export const isDouyinSignatureRefused = (error) => error instanceof AmagiError && error.amagiCode === 'SIGNATURE_REFUSED';
/**
 * 抖音手机网页版详情接口（免签名组合）。
 * @param awemeId 作品 ID
 * @returns 与 amagi `parseWork` 一致的 `{ data: { aweme_detail } }`；取不到详情时 undefined
 */
export const fetchDouyinWorkDetailByMobileWeb = async (awemeId) => {
    const cookie = Config.cookies?.douyin?.trim();
    const query = new URLSearchParams({ aweme_id: awemeId, ...MOBILE_WEB_QUERY });
    const data = await new Networks({
        url: `${DOUYIN_DETAIL_URL}?${query.toString()}`,
        headers: {
            'User-Agent': MOBILE_WEB_UA,
            Origin: 'https://open.douyin.com',
            Referer: 'https://open.douyin.com/',
            ...cookie ? { Cookie: cookie } : {}
        },
        timeout: 20000
    }).getData();
    if (!isRecord(data) || !isRecord(data.aweme_detail))
        return undefined;
    return { data: { aweme_detail: data.aweme_detail } };
};
/**
 * 取抖音作品详情，签名被拒时自动走免签名兜底。
 * @param awemeId 作品 ID
 * @param parseWork 原 amagi 调用（通常是 `parseWork({ aweme_id }, buildAmagiRequestConfig())`）
 * @returns amagi 的返回值，或兜底接口拼出的同形状结果
 */
export const fetchDouyinWorkDetail = async (awemeId, parseWork) => {
    try {
        return await parseWork();
    }
    catch (error) {
        if (!isDouyinSignatureRefused(error))
            throw error;
        vpLogger.warn(`[抖音] parseWork 签名被拒，改用手机网页版免签名接口兜底: aweme_id=${awemeId}`);
        const fallback = await fetchDouyinWorkDetailByMobileWeb(awemeId);
        if (fallback)
            return fallback;
        const ssr = await fetchDouyinWorkDetailBySSR(awemeId);
        if (ssr) {
            vpLogger.warn(`[抖音] 手机网页版也取不到，改用 SSR 分享页兜底（免 Cookie）: aweme_id=${awemeId}`);
            return ssr;
        }
        throw error;
    }
};
