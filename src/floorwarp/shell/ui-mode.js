export const STORAGE_KEY = 'fw:ui-mode';

export const MODE_IDS = ['turbowarp', 'vscode', 'godot'];

export const MODE_INFO = {
    turbowarp: {
        id: 'turbowarp',
        title: 'TurboWarp 原版',
        subtitle: '经典 Scratch 布局',
        description: '左侧代码、右侧舞台与角色列表。熟悉的 TurboWarp 工作区，顶部统一工具栏可打开工作台（2D 画布 / 3D 建模 / 版本控制 / 扩展）。'
    },
    vscode: {
        id: 'vscode',
        title: 'VS Code 风格',
        subtitle: '多标签编辑器',
        description: '活动栏 + 资源管理器 + 多标签编辑区 + 状态栏。2D 画布、3D 建模、代码与舞台以标签页形式打开。'
    },
    godot: {
        id: 'godot',
        title: 'Godot 编辑器',
        subtitle: '2D / 3D / 代码 / 舞台 / 扩展',
        description: '顶部工作区选项卡，左上场景树、中央画布与建模视口、右上舞台预览、左下代码区、右下检查器。'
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
