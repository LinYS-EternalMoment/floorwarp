export const STORAGE_KEY = 'fw:ui-mode';

export const MODE_IDS = ['turbowarp', 'vscode', 'godot'];

export const MODE_INFO = {
    turbowarp: {
        id: 'turbowarp',
        title: 'TurboWarp 原版 · 灯会',
        subtitle: '经典 Scratch 戏台布局',
        description: '左边春联、右边戏台与福娃列表。熟悉的 TurboWarp 场子，顶部新春百宝栏能打开工作台（2D 花灯 / 3D 庙会 / 年味版本 / 百宝箱）。'
    },
    vscode: {
        id: 'vscode',
        title: 'VS Code 风格 · 春联书案',
        subtitle: '多标签春联编辑器',
        description: '活动栏 + 年货资源管理器 + 多标签编辑区 + 状态栏。2D 花灯、3D 庙会、春联与戏台都以标签页打开。'
    },
    godot: {
        id: 'godot',
        title: 'Godot 编辑器 · 庙会工坊',
        subtitle: '2D 花灯 / 3D 庙会 / 春联 / 戏台 / 百宝箱',
        description: '顶部工作区签，左上花灯树、中央画布与庙会视口、右上戏台预览、左下春联区、右下福气检查器。'
    }
};

const VALID = new Set(MODE_IDS);

/**
 * 启动时进入哪种界面模式：
 * 1. URL 里指定了 ?mode=godot|vscode|turbowarp 就用它；
 * 2. 否则直接进入上次选过的模式（选过之后不再每次弹模式选择页）；
 * 3. 只有从没选过模式时返回 null，让用户选一次。
 * 想换模式时点顶栏的「返回模式选择」按钮即可。
 */
export const getInitialUiMode = () => {
    try {
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('mode');
        if (VALID.has(mode)) return mode;
        const last = getLastUiMode();
        if (last) return last;
        if (mode === 'last' || params.get('project_url') || params.get('project_title')) {
            return 'godot';
        }
    } catch (e) {
        // ignore
    }
    return null;
};

export const getLastUiMode = () => {
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (VALID.has(stored)) return stored;
    } catch (e) {
        // ignore
    }
    return null;
};

export const setUiMode = mode => {
    try {
        if (VALID.has(mode)) window.localStorage.setItem(STORAGE_KEY, mode);
    } catch (e) {
        // ignore
    }
};
