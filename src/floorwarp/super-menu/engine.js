/**
 * 超级右键菜单 · VM 操作层。
 * 所有方法都返回结构化结果，不弹窗、不直接改 React 状态，方便单测与复用。
 */
import Thread from 'scratch-vm/src/engine/thread.js';

import {FLOORWARP_CATALOG} from '../extensions/catalog.js';
import {PACK_SOURCE_BY_ID} from '../extensions/3d-pack/index.js';
import {loadVersions, saveVersion, removeVersion} from '../shell/versions.js';
import {clearCompileErrors, readErrors, recordCompileError} from './core.js';

const catalogById = id => FLOORWARP_CATALOG.find(item => item.id === id) || null;

const ensureVM = vm => vm || (typeof window !== 'undefined' ? window.vm : null);

const errText = e => String((e && e.message) || e || '未知错误');

/* ------------------------------------------------------------------ */
/* 内置扩展源码（webpack 打包时以 raw-loader 内联）                        */
/* ------------------------------------------------------------------ */
/** 扩展 ID → src/floorwarp/extensions 下的目录名（与 register.js 一致） */
const EXTENSION_DIR_BY_ID = {
    fwcolor: 'color',
    shovelColorPicker: 'colorpicker',
    fwfiletree: 'filetree',
    fwgeo: 'geo',
    gsaColors: 'gsacolor',
    jgEasySave: 'jgeasysave',
    jgScripts: 'jgscripts',
    jgShaders: 'jgshaders',
    jgPrism: 'jg_prism',
    jgJavascript: 'jg_javascript',
    jgFiles: 'jg_files',
    jwXml: 'jw_xml',
    jwUnite: 'jw_unite',
    jgStorage: 'jgstorage',
    jwDate: 'jwdate',
    jwEncrypt: 'jwencrypt',
    jwReflex: 'jwreflex',
    fwlist: 'list',
    fwmath: 'math',
    fwpath: 'path',
    jwArray: 'pmarray',
    jgClones: 'pmclones',
    jwColor: 'pmcolor',
    pmColors: 'pmcolors',
    pmEventsExpansion: 'pmevents',
    jwInt: 'pmint',
    jgJSON: 'pmjson',
    lmsutilsblocks: 'pmlms',
    pmMotionExpansion: 'pmmotion',
    jwNum: 'pmnum',
    pmOperatorsExpansion: 'pmops',
    jwProto: 'pmproto',
    jwStructs: 'pmstruct',
    jgTailgating: 'pmtailgate',
    pmTempVars: 'pmtempvars',
    lmsTempVars2: 'pmtempvars2',
    jgTimers: 'pmtimer',
    jgTween: 'pmtween',
    jwVector: 'pmvector',
    jwXML: 'pmxml',
    fwrandom: 'random',
    sharkpoolPrinting: 'sharkprint',
    fwsys: 'sys',
    fwterm: 'term',
    fwtext: 'text',
    fwtime: 'time',
    fwSkybox: '3d/skybox',
    fwTerrain: '3d/terrain',
    fwSpatialAudio: '3d/audio',
    fw3DTemplates: '3d/templates',
    fw3DFX: '3d/fx',
    fw3DMath: '3d/math',
    fw3DLighting: '3d/lighting',
    fw3DAnimation: '3d/animation',
    ...PACK_SOURCE_BY_ID
};

let bundledSources = null;

/** 供测试或非 webpack 环境注入扩展源码 */
export const setBundledExtensionSource = (id, code) => {
    if (!bundledSources) bundledSources = {};
    bundledSources[id] = String(code);
};

const getBundledSources = () => {
    if (bundledSources) return bundledSources;
    bundledSources = {};
    try {
        // webpack 打包时把所有内置扩展源码以 raw-loader 内联，供右键「查看扩展源代码」离线使用；
        // Node 单测环境没有 require.context，异常会被吞掉并走注入/外链兜底。
        const ctx = require.context('!!raw-loader!../extensions', true, /(?:index|3d-pack\/specs\/[a-z]+)\.js$/);
        const byDir = {};
        ctx.keys().forEach(key => {
            const dir = key.replace(/^\.\//, '').replace(/\/index\.js$/, '');
            byDir[dir] = String(ctx(key));
        });
        Object.keys(EXTENSION_DIR_BY_ID).forEach(id => {
            const code = byDir[EXTENSION_DIR_BY_ID[id]];
            if (code) bundledSources[id] = code;
        });
    } catch (e) {
        bundledSources = {};
    }
    return bundledSources;
};

/* ------------------------------------------------------------------ */
/* 编译 / 运行 / 机器码版本                                               */
/* ------------------------------------------------------------------ */

export const listMachineVersions = () => loadVersions();

/** 编译：把当前项目保存成一个机器码版本 */
export const compileMachine = (vm, options = {}) => {
    const target = ensureVM(vm);
    if (!target || typeof target.toJSON !== 'function') {
        return {ok: false, error: '还没有打开项目'};
    }
    try {
        const res = saveVersion(target, options);
        return {ok: true, version: res.version, duplicate: res.duplicate, list: res.list};
    } catch (e) {
        return {ok: false, error: errText(e)};
    }
};

/** 软编译：测试编译一次，编译完之后立刻删掉结果，不留版本 */
export const softCompile = vm => {
    const res = compileMachine(vm, {force: true});
    if (!res.ok) return res;
    const remaining = removeVersion(res.version.id);
    return {
        ok: true,
        name: res.version.name,
        size: res.version.size,
        remaining: remaining.length
    };
};

/** 运行：绿旗 */
export const runMachine = vm => {
    const target = ensureVM(vm);
    if (!target || typeof target.greenFlag !== 'function') {
        return {ok: false, error: '当前没有可运行的 VM'};
    }
    try {
        if (typeof target.start === 'function') target.start();
        target.greenFlag();
        return {ok: true};
    } catch (e) {
        return {ok: false, error: errText(e)};
    }
};

/** 重新运行：先停后跑 */
export const rerunMachine = vm => {
    const target = ensureVM(vm);
    if (!target || typeof target.greenFlag !== 'function') {
        return {ok: false, error: '当前没有可运行的 VM'};
    }
    try {
        if (typeof target.stopAll === 'function') target.stopAll();
        if (typeof target.start === 'function') target.start();
        target.greenFlag();
        return {ok: true};
    } catch (e) {
        return {ok: false, error: errText(e)};
    }
};

export const stopProject = vm => {
    const target = ensureVM(vm);
    if (!target || typeof target.stopAll !== 'function') return {ok: false};
    try {
        target.stopAll();
        return {ok: true};
    } catch (e) {
        return {ok: false, error: errText(e)};
    }
};

const findVersion = versionOrId => {
    const list = loadVersions();
    if (versionOrId && typeof versionOrId === 'object' && versionOrId.json) return versionOrId;
    return list.find(item => item.id === versionOrId) || list[list.length - 1] || null;
};

/** 切换到某个版本的机器码：把该版本的 sb3 装进当前 VM（不自动运行） */
export const switchVersion = (vm, versionOrId) => {
    const target = ensureVM(vm);
    const version = findVersion(versionOrId);
    if (!version) return Promise.resolve({ok: false, error: '找不到这个机器码版本'});
    if (!target || typeof target.loadProject !== 'function') {
        return Promise.resolve({ok: false, error: '当前没有可载入的 VM'});
    }
    try {
        if (typeof target.stopAll === 'function') target.stopAll();
        return Promise.resolve(target.loadProject(version.json))
            .then(() => ({ok: true, version}))
            .catch(e => ({ok: false, error: errText(e)}));
    } catch (e) {
        return Promise.resolve({ok: false, error: errText(e)});
    }
};

/** 某个版本的机器码重新运行：载入该版本并立即绿旗运行 */
export const runVersion = (vm, versionOrId) => {
    const target = ensureVM(vm);
    return switchVersion(target, versionOrId).then(res => {
        if (!res.ok) return res;
        const runRes = runMachine(target);
        return {...runRes, version: res.version};
    });
};

/**
 * 选择编译：只编译之前报错的脚本，其他脚本不动（沿用 VM 已有的编译缓存）。
 * 每条报错记录形如 {targetId, topBlockId}。
 */
export const selectiveCompile = (vm, errors = readErrors()) => {
    const target = ensureVM(vm);
    const list = Array.isArray(errors) ? errors : [];
    if (!target || !target.runtime) return {ok: false, error: '当前没有运行中的项目', compiled: 0};
    if (!list.length) return {ok: false, error: '没有之前的报错记录，无需选择编译', compiled: 0};

    const runtime = target.runtime;
    const seen = new Set();
    const results = [];
    let compiled = 0;
    let failed = 0;

    list.forEach(entry => {
        const targetId = String((entry && entry.targetId) || '');
        const topBlockId = String((entry && entry.topBlockId) || '');
        const key = `${targetId}:${topBlockId}`;
        if (!targetId || !topBlockId || seen.has(key)) return;
        seen.add(key);

        const sprite = (runtime.targets || []).find(t => t.id === targetId);
        if (!sprite || !sprite.blocks || !sprite.blocks.getBlock(topBlockId)) {
            results.push({targetId, topBlockId, ok: false, error: '脚本已不存在'});
            return;
        }
        // 清掉这段脚本的失败缓存，其它脚本的缓存保持原样
        const cache = sprite.blocks._cache && sprite.blocks._cache.compiledScripts;
        if (cache) delete cache[topBlockId];

        try {
            const thread = new Thread(topBlockId);
            thread.target = sprite;
            thread.blockContainer = sprite.blocks;
            thread.pushStack(topBlockId);
            thread.tryCompile();
            const cached = sprite.blocks.getCachedCompileResult(topBlockId);
            const ok = Boolean(thread.isCompiled && (!cached || cached.success));
            if (ok) compiled += 1;
            else failed += 1;
            results.push({
                targetId,
                topBlockId,
                ok,
                error: ok ? '' : (cached && cached.value && cached.value.message) || '仍然编译失败'
            });
        } catch (e) {
            failed += 1;
            results.push({targetId, topBlockId, ok: false, error: errText(e)});
        }
    });

    return {ok: compiled > 0, compiled, failed, total: seen.size, results};
};

/** 监听 VM 编译错误，供「选择编译」使用 */
export const attachErrorTracker = vm => {
    const target = ensureVM(vm);
    if (!target || typeof target.on !== 'function') return () => {};
    const onCompileError = (sprite, error) => {
        // thread.js 在 emitCompileError 之前会调用 blocks.cacheCompileError(topBlock, error)，
        // 借这个缓存反查到底是哪一段脚本编译失败。
        let topBlockId = (error && (error.topBlockId || error.blockId)) || '';
        const compiled = sprite && sprite.blocks && sprite.blocks._cache && sprite.blocks._cache.compiledScripts;
        if (!topBlockId && compiled) {
            const hit = Object.keys(compiled).find(key => compiled[key] && !compiled[key].success && compiled[key].value === error);
            if (hit) topBlockId = hit;
        }
        recordCompileError({
            targetId: (sprite && sprite.id) || '',
            topBlockId,
            opcode: (error && error.opcode) || '',
            message: errText(error)
        });
    };
    target.on('COMPILE_ERROR', onCompileError);
    return () => {
        if (typeof target.off === 'function') target.off('COMPILE_ERROR', onCompileError);
    };
};

export {clearCompileErrors, readErrors, recordCompileError};

/* ------------------------------------------------------------------ */
/* 扩展：卸载 / 源码 / 事例 / 问 Soner                                     */
/* ------------------------------------------------------------------ */

/** 取扩展信息（内置目录 + VM 已加载分类合并） */
export const getExtensionMeta = (vm, id) => {
    const catalog = catalogById(id);
    const runtime = ensureVM(vm) && ensureVM(vm).runtime;
    const category = runtime && Array.isArray(runtime._blockInfo)
        ? runtime._blockInfo.find(info => info && info.id === id)
        : null;
    const manager = ensureVM(vm) && ensureVM(vm).extensionManager;
    const loaded = Boolean(manager && typeof manager.isExtensionLoaded === 'function' && manager.isExtensionLoaded(id));
    const blocks = category && Array.isArray(category.blocks)
        ? category.blocks.filter(b => b && b.info && b.info.opcode)
        : [];
    return {
        id,
        name: (category && category.name) || (catalog && catalog.name) || id,
        desc: (catalog && catalog.desc) || '',
        loaded,
        builtin: Boolean(manager && typeof manager.isBuiltinExtension === 'function' && manager.isBuiltinExtension(id)),
        category,
        blocks
    };
};

/** 取扩展源码：优先打包进来的内置源码，外链扩展给出来源地址 */
export const getExtensionSource = (vm, id) => {
    const bundled = getBundledSources()[id];
    if (bundled) {
        return {ok: true, kind: 'builtin', filename: `src/floorwarp/extensions/${id}/index.js`, code: bundled};
    }
    const manager = ensureVM(vm) && ensureVM(vm).extensionManager;
    let url = '';
    try {
        if (manager && typeof manager.getExtensionURLs === 'function') {
            const urls = manager.getExtensionURLs() || {};
            url = urls[id] || '';
        }
    } catch (e) {
        // ignore
    }
    if (!url && /^https?:\/\//i.test(id)) url = id;
    if (url) {
        return {
            ok: true,
            kind: 'url',
            filename: url,
            code: `// 第三方扩展来自网络，源码地址：\n// ${url}\n//\n// 点击下方「问 Soner」可以让 AI 帮你分析这个扩展的用法，\n// 或在浏览器新标签页直接打开上面的地址查看原始源代码。\n`
        };
    }
    return {
        ok: true,
        kind: 'url',
        filename: 'https://github.com/TurboWarp/scratch-vm/tree/dev/src/extensions',
        code: [
            `// 扩展「${id}」是 Scratch VM / TurboWarp 内置扩展，不在 FloorWarp 扩展目录里。`,
            '// 其源代码在 scratch-vm 的 src/extensions/ 目录中，也可以在「问 Soner」里让它讲解用法。',
            '',
            '// 下载与查看：https://github.com/TurboWarp/scratch-vm/tree/dev/src/extensions'
        ].join('\n')
    };
};

/** 生成扩展的事例：从已注册积木定义里挑代表性积木，拼成可读示例 */
export const getExtensionExamples = (vm, id) => {
    const meta = getExtensionMeta(vm, id);
    if (!meta.loaded) {
        return {ok: false, error: `扩展「${meta.name}」尚未加载，请先添加扩展`};
    }
    const renderBlock = block => {
        const info = block.info || {};
        let text = String(info.text || info.opcode || '');
        const args = info.arguments || {};
        Object.keys(args).forEach(argName => {
            const spec = args[argName] || {};
            const sample = /menu|dropdown/i.test(spec.type || '') ? '选项' : '10';
            text = text.replace(new RegExp(`\\[${argName}\\]`, 'g'), sample);
        });
        return text.trim();
    };
    const samples = meta.blocks.slice(0, 8).map(renderBlock).filter(Boolean);
    const lines = [
        `# ${meta.name}（${id}）· 积木事例`,
        meta.desc ? `# ${meta.desc}` : '',
        '',
        ...samples.map(line => `• ${line}`),
        '',
        '# 提示：直接把左侧扩展分类里的积木拖进脚本区即可使用；',
        '# 想看具体项目示例，可以在「问 Soner」里输入扩展名要一个可运行的示例脚本。'
    ].filter(line => line !== '');
    return {ok: true, name: meta.name, blocks: samples, text: lines.join('\n')};
};

/** 问 Soner：把问题预填进 Sonar 输入框并唤起 Sonar 面板 */
export const askSonar = (text, emitEvent = true) => {
    const question = String(text || '').trim();
    if (!question) return {ok: false, error: '问题为空'};
    if (typeof window !== 'undefined') {
        window.__fwSonarPendingAsk = question;
        if (emitEvent && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('fw:sonar-pending'));
            window.dispatchEvent(new CustomEvent('fw:ask-sonar', {detail: {text: question}}));
        }
    }
    return {ok: true, text: question};
};

/** 卸载扩展：删除积木实例、分类、原语与加载记录，并刷新工具箱 */
export const uninstallExtension = (vm, id) => {
    const target = ensureVM(vm);
    const manager = target && target.extensionManager;
    const runtime = target && target.runtime;
    if (!manager || !runtime || typeof manager.isExtensionLoaded !== 'function' || !manager.isExtensionLoaded(id)) {
        return {ok: false, error: `扩展「${id}」未加载`};
    }
    const prefix = `${id}_`;
    let removedBlocks = 0;

    // 1. 删掉所有角色 / 舞台里属于该扩展的积木实例与编译缓存
    (runtime.targets || []).forEach(sprite => {
        const blocks = sprite && sprite.blocks;
        if (!blocks || !blocks._blocks) return;
        Object.keys(blocks._blocks).forEach(blockId => {
            const block = blocks.getBlock(blockId);
            if (block && typeof block.opcode === 'string' && block.opcode.startsWith(prefix)) {
                try {
                    blocks.deleteBlock(blockId);
                    removedBlocks += 1;
                } catch (e) {
                    // ignore
                }
            }
        });
        const cache = blocks._cache && blocks._cache.compiledScripts;
        if (cache) {
            Object.keys(cache).forEach(topBlockId => {
                const top = blocks.getBlock(topBlockId);
                if (!top) delete cache[topBlockId];
            });
        }
    });

    // 2. 删掉 VM 的加载记录 / 分类 / 原语
    try {
        if (manager._loadedExtensions && typeof manager._loadedExtensions.delete === 'function') {
            manager._loadedExtensions.delete(id);
        }
    } catch (e) {
        // ignore
    }
    if (Array.isArray(runtime._blockInfo)) {
        const category = runtime._blockInfo.find(info => info && info.id === id);
        runtime._blockInfo = runtime._blockInfo.filter(info => !info || info.id !== id);
        if (category && runtime._primitives) {
            (category.blocks || []).forEach(block => {
                const opcode = block && block.info && block.info.opcode;
                if (opcode) delete runtime._primitives[`${id}_${opcode}`];
            });
        }
    }

    // 3. 通知 GUI 重建工具箱（传空分类即可触发 getToolboxXML 刷新）
    try {
        if (typeof target.emit === 'function') {
            target.emit('EXTENSION_ADDED', {
                id,
                name: '',
                blocks: [],
                menus: [],
                customFieldTypes: {}
            });
        }
        if (typeof target.emitTargetsUpdate === 'function') target.emitTargetsUpdate();
    } catch (e) {
        // ignore
    }

    // 4. 清掉扩展中心里保存的自定义 URL
    if (/^https?:\/\//i.test(id) && typeof window !== 'undefined' && window.localStorage) {
        try {
            const raw = window.localStorage.getItem('fw.ext.custom.v1');
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) {
                window.localStorage.setItem('fw.ext.custom.v1', JSON.stringify(list.filter(url => url !== id)));
            }
        } catch (e) {
            // ignore
        }
    }

    return {ok: true, id, removedBlocks};
};
