// 桌面版桥接：判断是否运行在 Electron 中，并暴露 git / 窗口控制能力
export const desktopBridge = () => (
    typeof window !== 'undefined' && window.floorwarpDesktop ? window.floorwarpDesktop : null
);

export const isDesktop = () => {
    const bridge = desktopBridge();
    return Boolean(bridge && bridge.isDesktop);
};

export const desktopGit = () => {
    const bridge = desktopBridge();
    return bridge && bridge.isDesktop && bridge.git ? bridge.git : null;
};

export const desktopWindow = () => {
    const bridge = desktopBridge();
    return bridge && bridge.isDesktop && bridge.window ? bridge.window : null;
};

export const desktopTerminal = () => {
    const bridge = desktopBridge();
    return bridge && bridge.isDesktop && bridge.terminal ? bridge.terminal : null;
};

/** 桌面版的「打开项目」能力：双击 .sb3 直接载入、注册文件关联 */
export const desktopProjects = () => {
    const bridge = desktopBridge();
    return bridge && bridge.isDesktop && bridge.projects ? bridge.projects : null;
};

/** 桌面版的热更新：查询状态、开关自动更新、手动检查更新 */
export const desktopUpdater = () => {
    const bridge = desktopBridge();
    return bridge && bridge.isDesktop && bridge.updater ? bridge.updater : null;
};

if (typeof document !== 'undefined' && isDesktop()) {
    const apply = () => document.body.classList.add('fw-desktop');
    if (document.body) apply();
    else document.addEventListener('DOMContentLoaded', apply);
}
