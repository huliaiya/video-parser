/**
 * 插件自更新：直接从仓库拉取最新版。
 *
 * 两种安装形态分开处理：
 * - git 安装（插件目录自己是 git 仓库）：`git fetch <origin> <branch>` + `git reset --hard FETCH_HEAD`；
 * - 压缩包安装（无 .git）：下载仓库对应分支的 tarball，解压后覆盖插件文件，
 *   保留用户的 `config/config`、`data`、`node_modules` 等本地内容。
 */
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PluginPath } from '../../dir.js';
import { getBuildMetadata } from './build-metadata.js';
import { getInstallState } from './release-channel.js';
import Config, { resolveProxy } from '../utils/config/Config.js';
import Version from '../utils/diagnostics/Version.js';
import { Networks } from '../utils/Network/index.js';
import { vpLogger } from '../utils/primitives/logger.js';
const GIT_TIMEOUT_MS = 120000;
const DOWNLOAD_TIMEOUT_MS = 120000;
const TAR_TIMEOUT_MS = 120000;
/** 解压覆盖时保持原样的顶层条目：用户数据、依赖与本地缓存 */
const PRESERVED_TOP_LEVEL = new Set([
    'config', // 单独处理：只覆盖 default_config，config/config 是用户配置
    'data',
    'node_modules',
    '.git',
    '.hulicode',
    'temp',
    '.ktr',
    '.vitest'
]);
let updating = false;
/** 把代理配置转成 git 子进程要用的环境变量；没开代理时沿用父进程环境 */
const gitEnv = () => {
    const proxy = resolveProxy(Config.request?.proxy);
    if (!proxy)
        return process.env;
    const auth = proxy.auth?.username || proxy.auth?.password
        ? `${encodeURIComponent(proxy.auth?.username ?? '')}:${encodeURIComponent(proxy.auth?.password ?? '')}@`
        : '';
    const url = `${proxy.protocol}://${auth}${proxy.host}:${proxy.port}`;
    return { ...process.env, http_proxy: url, https_proxy: url, HTTP_PROXY: url, HTTPS_PROXY: url };
};
/** 跑一条 git 命令，失败时抛出带 stderr 的错误 */
const runGit = (args) => new Promise((resolve, reject) => {
    execFile('git', args, {
        cwd: PluginPath,
        env: gitEnv(),
        encoding: 'utf8',
        timeout: GIT_TIMEOUT_MS,
        maxBuffer: 8 * 1024 * 1024
    }, (error, stdout, stderr) => {
        if (error) {
            const detail = stderr.trim().split('\n').slice(-1)[0] || error.message;
            reject(new Error(detail));
            return;
        }
        resolve(stdout.trim());
    });
});
const resolveBranch = () => {
    const state = getInstallState();
    return state.branch || getBuildMetadata()?.branch || 'master';
};
/** 仓库地址 → 对应分支的 tarball 下载地址 */
const archiveUrlOf = (branch) => {
    const raw = Version.repository;
    if (!raw)
        throw new Error('package.json 缺少 repository 字段，无法确定更新仓库');
    const repo = raw.replace(/\.git$/i, '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(repo))
        throw new Error(`不支持的仓库地址：${raw}`);
    return `${repo}/archive/refs/heads/${encodeURIComponent(branch)}.tar.gz`;
};
const toBuffer = (data) => {
    if (Buffer.isBuffer(data))
        return data;
    if (data instanceof ArrayBuffer)
        return Buffer.from(data);
    if (ArrayBuffer.isView(data))
        return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    return undefined;
};
/** 统计 src 里与 dest 不同的文件数（dest 缺失的文件也算不同） */
const diffCount = (src, dest) => {
    const sourceStat = statSync(src);
    if (sourceStat.isDirectory()) {
        const destExists = existsSync(dest) && statSync(dest).isDirectory();
        if (!destExists)
            return countFiles(src);
        return readdirSync(src).reduce((total, name) => total + diffCount(join(src, name), join(dest, name)), 0);
    }
    if (!existsSync(dest) || !statSync(dest).isFile())
        return 1;
    return readFileSync(src).equals(readFileSync(dest)) ? 0 : 1;
};
const countFiles = (root) => readdirSync(root).reduce((total, name) => {
    const full = join(root, name);
    return total + (statSync(full).isDirectory() ? countFiles(full) : 1);
}, 0);
/** 用 src 整个替换 dest，返回变化的文件数 */
const replacePath = (src, dest) => {
    const changed = diffCount(src, dest);
    rmSync(dest, { recursive: true, force: true });
    cpSync(src, dest, { recursive: true });
    return changed;
};
/** git 安装：fetch 指定分支并硬重置到远端最新 */
const updateByGit = async (branch) => {
    const before = await runGit(['rev-parse', 'HEAD']);
    await runGit(['fetch', '--depth=1', 'origin', branch]);
    await runGit(['reset', '--hard', 'FETCH_HEAD']);
    const after = await runGit(['rev-parse', 'HEAD']);
    if (before === after)
        return { ok: true, updated: false, message: `当前已是最新版本（${branch}）` };
    return { ok: true, updated: true, message: `更新成功：${before.slice(0, 7)} → ${after.slice(0, 7)}，发送 #vp重载 或重启 Bot 后生效` };
};
/** 压缩包安装：下载 tarball 解压后覆盖插件目录 */
const updateByArchive = async (branch) => {
    const url = archiveUrlOf(branch);
    const response = await new Networks({ url, type: 'arraybuffer', timeout: DOWNLOAD_TIMEOUT_MS, maxRetries: 2 }).request();
    const buffer = toBuffer(response.data);
    if (!buffer || buffer.length === 0)
        throw new Error('下载的更新包为空');
    const workDir = mkdtempSync(join(tmpdir(), 'vp-update-'));
    try {
        const archivePath = join(workDir, 'update.tar.gz');
        writeFileSync(archivePath, buffer);
        await new Promise((resolve, reject) => {
            execFile('tar', ['-xzf', archivePath, '-C', workDir], { timeout: TAR_TIMEOUT_MS }, (error, _stdout, stderr) => {
                if (error) {
                    reject(new Error(stderr.trim().split('\n').slice(-1)[0] || error.message));
                    return;
                }
                resolve();
            });
        });
        const roots = readdirSync(workDir).filter(name => name !== 'update.tar.gz');
        const root = roots.length === 1 && statSync(join(workDir, roots[0])).isDirectory() ? join(workDir, roots[0]) : workDir;
        let changed = 0;
        for (const name of readdirSync(root)) {
            if (PRESERVED_TOP_LEVEL.has(name)) {
                if (name === 'config') {
                    const srcDefault = join(root, 'config', 'default_config');
                    if (existsSync(srcDefault))
                        changed += replacePath(srcDefault, join(PluginPath, 'config', 'default_config'));
                }
                continue;
            }
            changed += replacePath(join(root, name), join(PluginPath, name));
        }
        if (changed === 0)
            return { ok: true, updated: false, message: `当前已是最新版本（${branch}）` };
        return { ok: true, updated: true, message: `更新成功（${branch}），共更新 ${changed} 个文件，发送 #vp重载 或重启 Bot 后生效` };
    }
    finally {
        rmSync(workDir, { recursive: true, force: true });
    }
};
/**
 * 执行一次自更新：有 git 仓库走 git，否则走压缩包覆盖
 * @returns 更新结果
 */
export const runSelfUpdate = async () => {
    if (updating)
        return { ok: false, updated: false, message: '正在更新中，请稍后再试' };
    updating = true;
    try {
        const branch = resolveBranch();
        const useGit = getInstallState().source === 'git';
        vpLogger.mark(`[更新] 开始从仓库拉取最新版本（${branch}，${useGit ? 'git' : '压缩包'}）`);
        return useGit ? await updateByGit(branch) : await updateByArchive(branch);
    }
    catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        vpLogger.error(`[更新] 更新失败：${reason}`);
        return { ok: false, updated: false, message: `更新失败：${reason}` };
    }
    finally {
        updating = false;
    }
};
