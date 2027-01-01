/**
 * FloorWarp 单文件 HTML 作品导出。
 *
 * 把当前项目连同播放器（index.html 播放页）打包成一个可双击打开的 .html 文件：
 * - 项目 .sb3 以 base64 内嵌，加载时通过 window.FW_STANDALONE_PROJECT 注入
 *   （project-fetcher-hoc 会优先使用它，绕开远端项目仓库）；
 * - player 页引用的 js 全部转成 data: URL（保留 defer 语义，避免 file:// 下
 *   跨域拦截），css 内联为 <style>；
 * - 移除依赖 http 服务的内联缓存刷新脚本与 manifest，避免双击打开时刷新循环。
 */

import log from '../lib/log';

const sb3ToBase64 = buffer => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
};

const fetchText = async url => {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`获取 ${url} 失败：HTTP ${response.status}`);
    }
    return response.text();
};

/** 把 JS 分块里引用的 static/assets 资源（字体、光标、图片）转成 data: URL */
const inlineJsAssets = async (code, origin) => {
    const pattern = /static\/assets\/[\w.-]+\.(?:woff2|woff|ttf|otf|png|gif|jpe?g|webp|svg|cur)/g;
    const found = Array.from(new Set(code.match(pattern) || []));
    let result = code;
    for (const rel of found) {
        const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
        const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
        try {
             
            const response = await fetch(`${origin}/${rel}`);
            if (!response.ok) continue;
             
            const buffer = await response.arrayBuffer();
            result = result.split(rel).join(`data:${mime};base64,${sb3ToBase64(buffer)}`);
        } catch (e) {
            log.warn(`FloorWarp 导出：内联资源失败 ${rel}`);
        }
    }
    return result;
};

/** 把 <script src="js/xxx.js"> 替换成 data: URL，保持 defer 与执行顺序 */
// 页面入口与 Worker 脚本不参与单文件内联
const ENTRY_SKIP = new Set([
    'js/editor.js',
    'js/player.js',
    'js/fullscreen.js',
    'js/embed.js',
    'js/addon-settings.js',
    'js/credits.js',
    'js/iframe-extension-worker.js'
]);

let staticScriptRels = [];

const inlineScriptTags = async (doc, origin) => {
    const scripts = Array.from(doc.querySelectorAll('script[src]'));
    const codes = [];
    staticScriptRels = [];
    for (const script of scripts) {
        const src = script.getAttribute('src');
        if (!/^(https?:)?\//.test(src) && !src.startsWith('js/')) continue;
        const rel = src.replace(/^\//, '');
        staticScriptRels.push(rel);
        const url = src.startsWith('http') ? src : `${origin}/${rel}`;
        const code = await inlineJsAssets(await fetchText(url), origin);
        codes.push(code);
        script.setAttribute('src', `data:text/javascript;base64,${btoa(unescape(encodeURIComponent(code)))}`);
    }
    return codes;
};

/** 把 <link rel="stylesheet"> 替换成内联 <style> */
const MIME_BY_EXT = {
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.cur': 'image/x-icon',
    '.ico': 'image/x-icon'
};

/** 把 CSS 里的相对 url() 资源转成 data: URL（file:// 下字体/图片会被 CORS 拦截） */
const inlineCssUrls = async (css, baseUrl) => {
    const pattern = /url\((['"]?)([^'")]+)\1\)/g;
    const replacements = [];
    let match;
    while ((match = pattern.exec(css)) !== null) {
        const target = match[2];
        if (!target || target.startsWith('data:') || target.startsWith('http')) continue;
        const ext = target.slice(target.lastIndexOf('.')).toLowerCase();
        if (!MIME_BY_EXT[ext]) continue;
        const url = `${baseUrl.replace(/\/[^/]*$/, '')}/${target.replace(/^\.\//, '')}`;
        replacements.push([match[0], target, url, MIME_BY_EXT[ext]]);
    }
    let result = css;
    for (const [whole, target, url, mime] of replacements) {
        try {
             
            const response = await fetch(url);
            if (!response.ok) continue;
             
            const buffer = await response.arrayBuffer();
            const dataUrl = `url("data:${mime};base64,${sb3ToBase64(buffer)}")`;
            result = result.split(whole).join(dataUrl);
        } catch (e) {
            log.warn(`FloorWarp 导出：内联资源失败 ${target}`);
        }
    }
    return result;
};

const inlineStyleTags = async (doc, origin) => {
    const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'));
    for (const link of links) {
        const href = link.getAttribute('href');
        const url = href.startsWith('http') ? href : `${origin}/${href.replace(/^\//, '')}`;
        const css = await inlineCssUrls(await fetchText(url), url);
        const style = doc.createElement('style');
        style.textContent = css;
        link.parentNode.replaceChild(style, link);
    }
};

/**
 * 收集运行时会动态 import 的分块（webpack __webpack_require__.e）。
 * 播放器运行时映射为 js/<chunkId>.js（无内容哈希）；把这些分块的代码也一并内联，
 * 它们会通过 webpackChunk 数组自注册，file:// 下的动态加载就不会失败。
 */
const collectDynamicChunks = async (codeTexts, origin) => {
    const seenIds = new Set();
    const results = [];
    const queue = [];
    const idPattern = /\.e\(\s*(\d+|"[^"]+"|'[^']+')\s*\)/g;
    const scan = code => {
        let match;
        idPattern.lastIndex = 0;
        while ((match = idPattern.exec(code)) !== null) {
            const id = match[1].replace(/["']/g, '');
            if (!seenIds.has(id)) {
                seenIds.add(id);
                queue.push(id);
            }
        }
    };
    codeTexts.forEach(scan);
    while (queue.length > 0) {
        const chunkId = queue.shift();
        const rel = `js/${chunkId}.js`;
        if (results.some(item => item.rel === rel)) continue;
        let code;
        try {
             
            code = await fetchText(`${origin}/${rel}`);
        } catch (e) {
            continue;
        }
        results.push({rel, code});
        scan(code);
    }
    return results;
};

/** 去掉依赖 http 服务的标签与内联脚本 */
const stripNetworkBits = doc => {
    doc.querySelectorAll('link[rel="manifest"]').forEach(node => node.remove());
    doc.querySelectorAll('script:not([src])').forEach(node => {
        const text = node.textContent || '';
        if (text.includes('tw_clear_cache_once') || text.includes('serviceWorker')) {
            node.remove();
        }
    });
};

/**
 * 导出当前项目为单文件 HTML。
 * @param {VirtualMachine} vm
 * @param {object} options - {projectName?: string}
 * @returns {Promise<{html: string, name: string, size: number}>}
 */
export const buildStandaloneHtml = async (vm, options = {}) => {
    if (!vm || typeof vm.saveProjectSb3 !== 'function') {
        throw new Error('虚拟机未就绪，无法导出');
    }
    const origin = typeof location !== 'undefined' ? location.origin : '';
    const sb3 = await vm.saveProjectSb3('arraybuffer');
    const projectBase64 = sb3ToBase64(sb3);

    const html = await fetchText(`${origin}/index.html`);
    const doc = new DOMParser().parseFromString(html, 'text/html');

    stripNetworkBits(doc);
    await inlineStyleTags(doc, origin);
    const staticCodes = await inlineScriptTags(doc, origin);
    const inlined = new Set(staticScriptRels);
    const dynamicChunks = await collectDynamicChunks(staticCodes, origin);
    const head0 = doc.head || doc.documentElement;
    const appendChunk = async (rel, code) => {
        if (inlined.has(rel)) return;
        inlined.add(rel);
        const withAssets = await inlineJsAssets(code, origin);
        const extra = doc.createElement('script');
        extra.setAttribute('defer', '');
        extra.setAttribute('src', `data:text/javascript;base64,${btoa(unescape(encodeURIComponent(withAssets)))}`);
        extra.setAttribute('data-fw-chunk', rel);
        head0.appendChild(extra);
    };
    for (const {rel, code} of dynamicChunks) {
         
        await appendChunk(rel, code);
    }
    // 兜底：按构建清单把其余可能被运行时拼接 id 动态加载的分块一并内联
    // （如 addon-l10n-<语言>；editor 入口只服务于编辑页，跳过）
    try {
         
        const manifest = JSON.parse(await fetchText(`${origin}/js/chunks.json`));
        for (const file of manifest.chunks || []) {
            const rel = file.startsWith('js/') ? file : `js/${file}`;
            // 各页面入口文件会在加载时渲染自己的 React 应用，内联会互相覆盖；
            // iframe-extension-worker 只能以真实文件跑 Worker，二者都不内联。
            if (inlined.has(rel) || ENTRY_SKIP.has(rel)) continue;
            try {
                 
                const code = await fetchText(`${origin}/${rel}`);
                 
                await appendChunk(rel, code);
            } catch (e) {
                // 单个分块缺失不影响导出
            }
        }
    } catch (e) {
        // 没有清单（如旧构建）时退回仅静态 + 动态收集
        log.warn('FloorWarp 导出：读取分块清单失败，动态分块可能不完整');
    }

    const bootstrap = doc.createElement('script');
    bootstrap.textContent =
        `// FloorWarp 单文件作品（由 FloorWarp 导出）\n` +
        `window.FW_STANDALONE_PROJECT = Uint8Array.from(atob("${projectBase64}"), c => c.charCodeAt(0));`;
    const head = doc.head || doc.documentElement;
    head.insertBefore(bootstrap, head.firstChild);

    if (options.projectName) {
        if (doc.title) doc.title = `${options.projectName} - FloorWarp 作品`;
    }

    const result = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
    const name = `${(options.projectName || 'FloorWarp 作品').replace(/[\\/:*?"<>|]/g, '_')}.html`;
    return {html: result, name, size: result.length};
};

/** 触发浏览器下载 */
export const downloadStandaloneHtml = (html, name) => {
    const blob = new Blob([html], {type: 'text/html; charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
};

/** 供外壳命令调用：导出并下载，出错时返回错误信息 */
export const exportStandaloneHtml = async (vm, projectName) => {
    try {
        const {html, name, size} = await buildStandaloneHtml(vm, {projectName});
        downloadStandaloneHtml(html, name);
        log.info(`FloorWarp 导出单文件作品 ${name}（${Math.round(size / 1024 / 1024 * 10) / 10} MB）`);
        return {ok: true, name, size};
    } catch (error) {
        log.error('FloorWarp 导出单文件作品失败', error);
        return {ok: false, error: (error && error.message) || String(error)};
    }
};

if (typeof window !== "undefined") {
    // 供控制台调试与无头测试使用
    window.FW_exportStandaloneHtml = exportStandaloneHtml;
}
