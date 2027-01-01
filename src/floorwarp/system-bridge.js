// 桌面桥接的 Promise 封装：项目树扩展、系统扩展、终端与 Sonar 共用同一套接口。
// 网页版没有本地文件权限，统一返回可读的失败结果，避免抛出未捕获异常。

const desktop = () => (typeof window !== 'undefined' && window.floorwarpDesktop) || null;

export const isDesktopBridge = () => Boolean(desktop());

const noDesktop = async () => ({ok: false, error: '该功能需要 FloorWarp 桌面版（本地文件权限）'});

const fsApi = () => {
    const d = desktop();
    return d && d.files ? d.files : null;
};

const sysApi = () => {
    const d = desktop();
    return d && d.system ? d.system : null;
};

export const fwFiles = {
    available: () => Boolean(fsApi()),
    info: () => (fsApi() ? fsApi().info() : noDesktop()),
    setRoot: root => (fsApi() ? fsApi().setRoot(root) : noDesktop()),
    chooseRoot: () => (fsApi() ? fsApi().chooseRoot() : noDesktop()),
    resetRoot: () => (fsApi() ? fsApi().resetRoot() : noDesktop()),
    readDir: path => (fsApi() ? fsApi().readDir(path) : noDesktop()),
    readFile: path => (fsApi() ? fsApi().readFile(path) : noDesktop()),
    readBase64: path => (fsApi() ? fsApi().readBase64(path) : noDesktop()),
    writeFile: (path, content, encoding) => (fsApi() ? fsApi().writeFile(path, content, encoding) : noDesktop()),
    appendFile: (path, content) => (fsApi() ? fsApi().appendFile(path, content) : noDesktop()),
    exists: path => (fsApi() ? fsApi().exists(path) : noDesktop()),
    stat: path => (fsApi() ? fsApi().stat(path) : noDesktop()),
    mkdir: path => (fsApi() ? fsApi().mkdir(path) : noDesktop()),
    remove: path => (fsApi() ? fsApi().remove(path) : noDesktop()),
    copy: (from, to, overwrite) => (fsApi() ? fsApi().copy(from, to, overwrite) : noDesktop()),
    move: (from, to, overwrite) => (fsApi() ? fsApi().move(from, to, overwrite) : noDesktop()),
    importFile: (from, to) => (fsApi() ? fsApi().importFile(from, to) : noDesktop()),
    pickFile: () => (fsApi() ? fsApi().pickFile() : noDesktop()),
    pickDirectory: () => (fsApi() ? fsApi().pickDirectory() : noDesktop()),
    tree: (path, maxDepth) => (fsApi() ? fsApi().tree(path, maxDepth) : noDesktop()),
    files: (path, limit) => (fsApi() ? fsApi().files(path, limit) : noDesktop()),
    search: (path, query, content) => (fsApi() ? fsApi().search(path, query, content) : noDesktop()),
    openPath: path => (fsApi() ? fsApi().openPath(path) : noDesktop()),
    revealPath: path => (fsApi() ? fsApi().revealPath(path) : noDesktop())
};

export const fwSystem = {
    available: () => Boolean(sysApi()),
    info: () => (sysApi() ? sysApi().info() : noDesktop()),
    env: key => (sysApi() ? sysApi().env(key) : noDesktop()),
    clipboardRead: () => (sysApi() ? sysApi().clipboardRead() : noDesktop()),
    clipboardWrite: text => (sysApi() ? sysApi().clipboardWrite(text) : noDesktop()),
    notify: (title, body) => (sysApi() ? sysApi().notify(title, body) : noDesktop()),
    openExternal: url => (sysApi() ? sysApi().openExternal(url) : noDesktop()),
    exec: (command, options) => (sysApi() ? sysApi().exec(command, options) : noDesktop())
};

/** 把桥接返回的 {ok:false,error} 转成扩展积木能显示的字符串 */
export const fwResultText = (res, pick) => {
    if (!res) return '';
    if (!res.ok) return `错误：${res.error || '未知错误'}`;
    return pick ? pick(res) : JSON.stringify(res);
};

export const formatBytes = bytes => {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
    return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
};
