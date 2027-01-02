/**
 * 超级右键菜单 · 纯逻辑层（不依赖 React / DOM 存在性，便于单测）。
 *
 * 设计：
 *  - isNativeMenuZone：这些「特别地方」保留浏览器 / Blockly 原生右键菜单；
 *  - classifyContext：根据右键落点识别绿旗、扩展、舞台、代码区、链接等区域；
 *  - buildSuperMenu：输出可直接渲染的菜单描述（子菜单用 items 表示，动作用 action 字符串表示）。
 */

export const ERROR_STORE_KEY = 'fw.super-menu.compile-errors.v1';
export const MAX_ERRORS = 40;

/** 保留原生右键菜单的区域：输入框、代码编辑器、Blockly 积木本身 */
export const NATIVE_MENU_SELECTORS = [
    'input',
    'textarea',
    'select',
    '[contenteditable="true"]',
    '[contenteditable=""]',
    '[role="textbox"]',
    '.blocklyHtmlInput',
    '.blocklyDraggable',
    '.blocklyBlockCanvas',
    '.monaco-editor',
    '.cm-editor',
    '.CodeMirror',
    '[data-fw-native-menu]'
];

export const ACTIONS = {
    COMPILE: 'compile',
    RUN: 'run',
    COMPILE_RUN: 'compileRun',
    RECOMPILE: 'recompile',
    RERUN: 'rerun',
    SOFT_COMPILE: 'softCompile',
    SELECTIVE_COMPILE: 'selectiveCompile',
    CLEAR_ERRORS: 'clearErrors',
    SWITCH_VERSION: 'switchVersion',
    RUN_VERSION: 'runVersion',
    MANAGE_VERSIONS: 'manageVersions',
    EXT_UNINSTALL: 'extUninstall',
    EXT_SOURCE: 'extSource',
    EXT_EXAMPLES: 'extExamples',
    EXT_ASK_SONAR: 'extAskSonar',
    EXT_COPY_ID: 'extCopyId',
    STOP: 'stop',
    ADD_NODE: 'addNode',
    NEW_SPRITE_2D: 'newSprite2D',
    NEW_SPRITE_3D: 'newSprite3D',
    ZOOM_STAGE: 'zoomStage',
    RESET_LAYOUT: 'resetLayout',
    OPEN_EXTENSION_HUB: 'openExtensionHub',
    OPEN_SETTINGS: 'openSettings',
    OPEN_TERMINAL: 'openTerminal',
    OPEN_SONAR: 'openSonar',
    OPEN_COMMAND: 'openCommand',
    EXPORT_HTML: 'exportHtml',
    SAVE_PROJECT: 'saveProject',
    COPY_TEXT: 'copyText',
    COPY_LINK: 'copyLink',
    OPEN_LINK: 'openLink',
    TOGGLE_TURBO: 'toggleTurbo',
    TOGGLE_FRAMERATE: 'toggleFramerate'
};

const isElement = node => Boolean(node && typeof node.nodeType === 'number' && typeof node.closest === 'function');

/** 右键落在输入框 / 代码编辑器 / 积木本体时，放行原生菜单 */
export const isNativeMenuZone = node => {
    if (!isElement(node)) return false;
    for (const selector of NATIVE_MENU_SELECTORS) {
        try {
            if (node.closest(selector)) return true;
        } catch (e) {
            // 旧内核不支持某些选择器时忽略
        }
    }
    return false;
};

/** 读取当前已加载的扩展分类（VM 侧 _blockInfo） */
export const getExtensionCategories = vm => {
    const info = vm && vm.runtime && vm.runtime._blockInfo;
    if (!Array.isArray(info)) return [];
    const loaded = vm && vm.extensionManager && typeof vm.extensionManager.isExtensionLoaded === 'function'
        ? id => vm.extensionManager.isExtensionLoaded(id)
        : () => false;
    return info.filter(cat => cat && cat.id && cat.blocks && loaded(cat.id));
};

/** 从落点向上找扩展 ID：显式 data 属性 > 分类 id > 卡片文案 */
export const findExtensionId = (node, vm) => {
    if (!isElement(node)) return null;
    const explicit = node.closest('[data-fw-extension-id]');
    if (explicit) {
        const id = explicit.getAttribute('data-fw-extension-id');
        if (id) return id;
    }
    const categories = getExtensionCategories(vm);
    let el = node;
    while (el && el.nodeType === 1) {
        const attr = el.getAttribute && (el.getAttribute('data-category') || el.getAttribute('id'));
        if (attr && categories.some(cat => cat.id === attr)) return attr;
        const cls = typeof el.className === 'string' ? el.className : '';
        if (/(blocklyTreeRow|extItem|storeCard|extensionCard)/.test(cls)) {
            const text = String(el.textContent || '');
            const hit = categories.find(cat => text.includes(String(cat.name || '')) && String(cat.name || '').length > 1);
            if (hit) return hit.id;
            const byId = categories.find(cat => text.includes(cat.id));
            if (byId) return byId.id;
        }
        el = el.parentElement;
    }
    return null;
};

/** 是否是绿旗 / 运行按钮区域 */
export const isGreenFlagZone = node => {
    if (!isElement(node)) return false;
    if (node.closest('[data-fw-green-flag]')) return true;
    let el = node;
    while (el && el.nodeType === 1) {
        const cls = typeof el.className === 'string' ? el.className : '';
        const title = el.getAttribute && (el.getAttribute('title') || '');
        if (/(green-flag_green-flag|greenFlagOverlay|greenFlagOverlayWrapper)/.test(cls)) return true;
        if (/当绿旗被点击|运行项目/.test(title)) return true;
        el = el.parentElement;
    }
    return false;
};

const matchesAny = (node, pattern) => {
    if (!isElement(node)) return false;
    let el = node;
    while (el && el.nodeType === 1) {
        const cls = typeof el.className === 'string' ? el.className : '';
        if (pattern.test(cls)) return true;
        el = el.parentElement;
    }
    return false;
};

/** 识别右键区域 */
export const classifyContext = (node, vm) => {
    const extensionId = findExtensionId(node, vm);
    if (extensionId) return {zone: 'extension', extensionId};
    if (isGreenFlagZone(node)) return {zone: 'green-flag'};

    const link = isElement(node) ? node.closest('a[href]') : null;
    if (link) return {zone: 'link', linkUrl: link.getAttribute('href')};

    if (matchesAny(node, /(stageView|stageDockBody|stageFullView|greenFlagOverlay)/)) return {zone: 'stage'};
    if (matchesAny(node, /(treeRow|sceneTree|godotLeft)/)) return {zone: 'tree'};
    if (matchesAny(node, /(blocksHost|blocklyWorkspace|blocklySvg|godotCodeBody)/)) return {zone: 'blocks'};
    if (matchesAny(node, /(subTabBar|stageTabsRow|godotTabbar|dockHeader|tabList)/)) return {zone: 'tabs'};
    return {zone: 'global'};
};

const item = (label, action, extra = {}) => ({label, action, ...extra});
const sep = () => ({separator: true});
const section = label => ({section: label});

/** 生成机器码版本子菜单 */
export const versionSubmenuItems = (versions, action) => {
    const list = Array.isArray(versions) ? versions : [];
    if (!list.length) return [item('（还没有已编译的机器码版本）', '', {disabled: true})];
    return list.map(version => item(
        version.name || '未命名版本',
        action,
        {payload: version.id, hint: version.time || ''}
    ));
};

/** 绿旗右键菜单：编译 / 运行 / 版本切换 / 软编译 / 选择编译 */
export const buildGreenFlagMenu = ({versions = [], errors = []} = {}) => [
    section('编译与运行'),
    item('编译', ACTIONS.COMPILE, {hint: '保存当前机器码'}),
    item('运行', ACTIONS.RUN, {hint: '绿旗'}),
    item('编译运行', ACTIONS.COMPILE_RUN),
    item('重新编译', ACTIONS.RECOMPILE, {hint: '强制新建版本'}),
    item('重新运行', ACTIONS.RERUN, {hint: '停止后重跑'}),
    sep(),
    section('机器码版本'),
    item('切换到某个版本的机器码', '', {
        items: versionSubmenuItems(versions, ACTIONS.SWITCH_VERSION),
        hint: `${versions.length} 个`
    }),
    item('某个版本的机器码重新运行', '', {
        items: versionSubmenuItems(versions, ACTIONS.RUN_VERSION)
    }),
    sep(),
    item('软编译', ACTIONS.SOFT_COMPILE, {
        title: '测试编译，编译完之后立即删除编译结果'
    }),
    item('选择编译', ACTIONS.SELECTIVE_COMPILE, {
        title: '只编译之前报错的地方，其他地方不编译',
        hint: errors.length ? `${errors.length} 处报错` : '暂无报错记录',
        disabled: !errors.length
    }),
    sep(),
    item('清空报错记录', ACTIONS.CLEAR_ERRORS, {disabled: !errors.length}),
    item('管理机器码版本…', ACTIONS.MANAGE_VERSIONS)
];

/** 扩展右键菜单：卸载 / 源代码 / 事例 / 问 Soner */
export const buildExtensionMenu = ({extensionId = '', isLoaded = true} = {}) => [
    section(`扩展 · ${extensionId}`),
    item('卸载扩展', ACTIONS.EXT_UNINSTALL, {danger: true, disabled: !isLoaded}),
    item('查看扩展源代码', ACTIONS.EXT_SOURCE),
    item('查看事例', ACTIONS.EXT_EXAMPLES),
    item('问 Soner', ACTIONS.EXT_ASK_SONAR, {hint: 'AI 助手'}),
    sep(),
    item('复制扩展 ID', ACTIONS.EXT_COPY_ID, {hint: extensionId})
];

/** 其它区域的通用超级菜单（按区域附加前缀项） */
export const buildGeneralMenu = ({zone = 'global', errors = [], selection = '', linkUrl = ''} = {}) => {
    const items = [];
    if (selection) {
        items.push(item('复制选中文本', ACTIONS.COPY_TEXT, {payload: selection}));
    }
    if (zone === 'link' && linkUrl) {
        items.push(item('复制链接', ACTIONS.COPY_LINK, {payload: linkUrl}));
        items.push(item('在新窗口打开', ACTIONS.OPEN_LINK, {payload: linkUrl}));
        items.push(sep());
    }
    if (zone === 'stage') {
        items.push(item('放大舞台', ACTIONS.ZOOM_STAGE));
        items.push(item('添加节点…', ACTIONS.ADD_NODE));
        items.push(item('新建 2D 角色', ACTIONS.NEW_SPRITE_2D));
        items.push(item('新建 3D 角色', ACTIONS.NEW_SPRITE_3D));
        items.push(sep());
    }
    if (zone === 'tree') {
        items.push(item('添加节点…', ACTIONS.ADD_NODE));
        items.push(item('新建 2D 角色', ACTIONS.NEW_SPRITE_2D));
        items.push(item('新建 3D 角色', ACTIONS.NEW_SPRITE_3D));
        items.push(sep());
    }
    items.push(section('编译与运行'));
    items.push(item('编译运行', ACTIONS.COMPILE_RUN));
    items.push(item('运行项目', ACTIONS.RUN));
    items.push(item('停止项目', ACTIONS.STOP));
    items.push(item('保存机器码', ACTIONS.COMPILE));
    items.push(item('选择编译', ACTIONS.SELECTIVE_COMPILE, {
        hint: errors.length ? `${errors.length} 处报错` : '暂无报错记录',
        disabled: !errors.length
    }));
    items.push(sep());
    items.push(section('超级工具'));
    items.push(item('扩展中心…', ACTIONS.OPEN_EXTENSION_HUB));
    items.push(item('终端…', ACTIONS.OPEN_TERMINAL));
    items.push(item('问 Soner…', ACTIONS.OPEN_SONAR));
    items.push(item('设置中心…', ACTIONS.OPEN_SETTINGS));
    items.push(item('命令面板…', ACTIONS.OPEN_COMMAND, {hint: 'Ctrl+K'}));
    items.push(sep());
    items.push(item('导出单文件 HTML', ACTIONS.EXPORT_HTML));
    items.push(item('保存项目', ACTIONS.SAVE_PROJECT, {hint: 'Ctrl+S'}));
    items.push(item('重置布局', ACTIONS.RESET_LAYOUT));
    return items;
};

/** 按区域分发菜单 */
export const buildSuperMenu = (context, extra = {}) => {
    if (context.zone === 'green-flag') return buildGreenFlagMenu(extra);
    if (context.zone === 'extension') return buildExtensionMenu(context);
    return buildGeneralMenu({zone: context.zone, linkUrl: context.linkUrl, ...extra});
};

/** 解析并规范化报错记录（localStorage 不可用时退化为内存数组） */
const memoryErrors = [];

export const readErrors = () => {
    try {
        const raw = window.localStorage.getItem(ERROR_STORE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return memoryErrors.slice();
    }
};

export const writeErrors = list => {
    const next = (Array.isArray(list) ? list : []).slice(-MAX_ERRORS);
    memoryErrors.length = 0;
    memoryErrors.push(...next);
    try {
        window.localStorage.setItem(ERROR_STORE_KEY, JSON.stringify(next));
    } catch (e) {
        // 隐私模式等场景下只保留在内存里
    }
    return next;
};

export const recordCompileError = entry => {
    const list = readErrors();
    const normalized = {
        targetId: String((entry && entry.targetId) || ''),
        topBlockId: String((entry && entry.topBlockId) || ''),
        opcode: String((entry && entry.opcode) || ''),
        message: String((entry && entry.message) || '编译错误').slice(0, 300),
        time: Date.now()
    };
    if (!normalized.targetId || !normalized.topBlockId) return list;
    const hit = list.findIndex(err => err.targetId === normalized.targetId && err.topBlockId === normalized.topBlockId);
    if (hit !== -1) list[hit] = normalized;
    else list.push(normalized);
    return writeErrors(list);
};

export const clearCompileErrors = () => writeErrors([]);

/* ------------------------------------------------------------------ */
/* 外壳能力注册：三壳把「打开扩展中心 / 设置 / 终端 / 命令面板」等能力注册进来 */
/* ------------------------------------------------------------------ */
let shellHandlers = null;

export const registerSuperMenuHandlers = handlers => {
    shellHandlers = handlers || null;
    return () => {
        if (shellHandlers === handlers) shellHandlers = null;
    };
};

export const getSuperMenuHandlers = () => shellHandlers;
