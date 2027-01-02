/**
 * 编辑器偏好设置。
 * 只存本地 localStorage，三套外壳共用同一份，改完立刻广播给所有订阅者。
 */
const STORAGE_KEY = 'fw.settings.v1';

const DEFAULTS = {
    // 舞台左上角的实时读数
    hudFps: true,
    hudClones: true,
    hudMouse: true,
    // 删除角色 / 节点前先问一句
    confirmDelete: true,
    // 右键「保存机器码」后立刻切到新版本页
    autoSwitchVersion: true,
    // 外观（浅/深）跟随操作系统设置
    followSystemTheme: false,
    // 每块积木右上角显示 F（解释）/ Z（Ztodo 转码检查）小按钮
    showBlockActions: true
};

let cache = null;
const listeners = new Set();

const readStore = () => {
    if (cache) return cache;
    cache = Object.assign({}, DEFAULTS);
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const saved = raw ? JSON.parse(raw) : null;
        if (saved && typeof saved === 'object') {
            Object.keys(DEFAULTS).forEach(key => {
                if (typeof saved[key] === 'boolean') cache[key] = saved[key];
            });
        }
    } catch (e) {
        // 存储不可用时就用默认值
    }
    return cache;
};

const writeStore = () => {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(readStore()));
    } catch (e) {
        // 忽略写入失败
    }
};

export const getSettings = () => Object.assign({}, readStore());

export const getSetting = key => readStore()[key];

export const setSetting = (key, value) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, key)) return;
    const store = readStore();
    if (store[key] === value) return;
    store[key] = Boolean(value);
    writeStore();
    const snapshot = getSettings();
    listeners.forEach(listener => {
        try {
            listener(snapshot);
        } catch (e) {
            // 单个订阅者出错不影响其它人
        }
    });
};

export const subscribeSettings = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const resetSettings = () => {
    cache = Object.assign({}, DEFAULTS);
    writeStore();
    const snapshot = getSettings();
    listeners.forEach(listener => listener(snapshot));
};

export const SETTING_LABELS = {
    hudFps: '舞台显示帧率',
    hudClones: '舞台显示克隆数',
    hudMouse: '舞台显示鼠标坐标',
    confirmDelete: '删除前二次确认',
    autoSwitchVersion: '保存机器码后切到新版本',
    followSystemTheme: '外观跟随系统',
    showBlockActions: '积木右上角显示 F / Z 按钮'
};
