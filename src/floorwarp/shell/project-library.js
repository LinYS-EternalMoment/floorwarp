import {desktopProjects} from '../desktop.js';

export const PROJECTS_CHANGED = 'fw:projects-changed';
export const PROJECT_SAVED = 'fw:project-saved';

const WEB_KEY = 'fw.pm.web.v1';

const webRead = () => {
    try {
        const data = JSON.parse(localStorage.getItem(WEB_KEY) || '[]');
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    }
};
const webWrite = list => {
    try {
        localStorage.setItem(WEB_KEY, JSON.stringify(list));
    } catch (e) {
        // ignore
    }
};

export const notifyProjectsChanged = () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PROJECTS_CHANGED));
};

export const notifyProjectSaved = (project, reason) => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(PROJECT_SAVED, {detail: {project, reason}}));
        notifyProjectsChanged();
    }
};

export const pmBridge = () => {
    const bridge = desktopProjects();
    return bridge && typeof bridge.list === 'function' ? bridge : null;
};

export const listProjects = async () => {
    const bridge = pmBridge();
    if (bridge) {
        try {
            const res = await bridge.list();
            return {desktop: true, dir: res.dir || '', projects: res.projects || []};
        } catch (e) {
            return {desktop: true, dir: '', projects: [], error: String(e.message || e)};
        }
    }
    return {desktop: false, dir: '', projects: webRead()};
};

export const chooseProjectDir = async () => {
    const bridge = pmBridge();
    if (!bridge || typeof bridge.chooseDir !== 'function') {
        return {ok: false, error: '仅桌面版支持更改项目库位置'};
    }
    const res = await bridge.chooseDir();
    if (res && res.ok) notifyProjectsChanged();
    return res;
};

export const saveProjectBytes = async ({name, bytes, path, meta}) => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false, error: '网页版不支持直接写入项目库'};
    return bridge.save({name, bytes, path, meta});
};

export const saveProjectAs = async ({name, bytes}) => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false, error: '网页版不支持直接写入项目库'};
    return bridge.saveAs({name, bytes});
};

export const importProjects = async () => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false, error: '仅桌面版支持导入到项目库'};
    return bridge.importProjects();
};

export const updateProjectMeta = async (filePath, patch) => {
    const bridge = pmBridge();
    if (bridge) return bridge.setMeta(Object.assign({path: filePath}, patch));
    const list = webRead();
    const next = list.map(item => (
        item.path === filePath || item.id === filePath ? Object.assign({}, item, patch) : item
    ));
    webWrite(next);
    notifyProjectsChanged();
    return {ok: true, project: next.find(item => item.id === filePath) || null};
};

export const deleteProjects = async paths => {
    const bridge = pmBridge();
    if (bridge) {
        const res = await bridge.remove({paths});
        notifyProjectsChanged();
        return res;
    }
    const set = new Set(paths);
    webWrite(webRead().filter(item => !set.has(item.path || item.id)));
    notifyProjectsChanged();
    return {ok: true, desktop: false, projects: webRead()};
};

export const openProject = async filePath => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false, error: '仅桌面版支持直接打开本地项目'};
    return bridge.open({path: filePath});
};

export const revealProject = async filePath => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false};
    return bridge.reveal({path: filePath});
};

export const openProjectDir = async () => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false};
    return bridge.openDir();
};

export const readProject = async filePath => {
    const bridge = pmBridge();
    if (!bridge) return {ok: false, error: '仅桌面版支持读取本地项目'};
    return bridge.read({path: filePath});
};

export const parseTags = input => {
    const seen = new Set();
    const out = [];
    String(input || '').split(/[,，\n]/).forEach(part => {
        const tag = part.trim().replace(/^#+/, '').trim();
        if (!tag || seen.has(tag)) return;
        seen.add(tag);
        out.push(tag);
    });
    return out;
};

export const formatTags = tags => (tags || []).map(tag => `#${tag}`).join(',');

export const formatSize = bytes => {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
};

export const formatTime = ms => {
    if (!ms) return '';
    const d = new Date(ms);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const timeBucket = ms => {
    const d = new Date(ms || Date.now());
    const now = new Date();
    const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const day = 86400000;
    const diff = startOfDay(now) - startOfDay(d);
    if (diff <= 0) return '今天';
    if (diff === day) return '昨天';
    if (diff <= 7 * day) return '最近 7 天';
    if (diff <= 30 * day) return '最近 30 天';
    return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
};

export const sizeBucket = bytes => {
    if (bytes < 100 * 1024) return '小于 100 KB';
    if (bytes < 1024 * 1024) return '100 KB ~ 1 MB';
    if (bytes < 10 * 1024 * 1024) return '1 MB ~ 10 MB';
    return '大于 10 MB';
};

export const COMMUNITY_DEFAULT_API = 'https://laptop-t5qccbpi.taild8a448.ts.net';

export const communityAuth = () => {
    try {
        const token = localStorage.getItem('fw_token') || '';
        const base = (localStorage.getItem('fw_api') || COMMUNITY_DEFAULT_API).replace(/\/+$/, '');
        return {token, base};
    } catch (e) {
        return {token: '', base: COMMUNITY_DEFAULT_API};
    }
};

export const uploadProjectToCommunity = async ({path, title, desc, tags, open, onProgress}) => {
    const {token, base} = communityAuth();
    if (!token) {
        const err = new Error('还没登录社区。先到「社区」标签页登录 / 注册账号，再回来上传。');
        err.needLogin = true;
        throw err;
    }
    const file = await readProject(path);
    if (!file || !file.ok) throw new Error((file && file.error) || '读取项目文件失败');
    const bytes = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes || []);
    const query = `?title=${encodeURIComponent(title || '')}` +
        `&desc=${encodeURIComponent(desc || '')}` +
        `&tags=${encodeURIComponent(tags || '')}` +
        `&open=${open ? '1' : '0'}`;
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${base}/api/projects${query}`);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'project.sb3'));
        if (xhr.upload && onProgress) {
            xhr.upload.onprogress = event => {
                if (event.lengthComputable) onProgress(event.loaded / event.total);
            };
        }
        xhr.onload = () => {
            let data = null;
            try {
                data = JSON.parse(xhr.responseText);
            } catch (e) {
                // ignore
            }
            if (xhr.status >= 200 && xhr.status < 300 && data && data.ok !== false) resolve(data);
            else if (xhr.status === 401 || xhr.status === 403) {
                const err = new Error('社区登录状态已失效，请到「社区」标签页重新登录。');
                err.needLogin = true;
                reject(err);
            } else reject(new Error((data && (data.error || data.message)) || `HTTP ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('上传中断，请检查网络或社区后端是否在线'));
        xhr.send(bytes);
    });
};
