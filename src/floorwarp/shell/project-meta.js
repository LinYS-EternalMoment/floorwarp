/** 项目设置里「项目信息」的本地存储：项目名、作者、版本、标签、简介和备注 */
const META_KEY = 'fw.project.meta.v1';

export const DEFAULT_META = {
    name: '',
    author: '',
    version: '1.0.0',
    tags: '',
    description: '',
    notes: ''
};

export const parseTags = raw => {
    const seen = new Set();
    const out = [];
    String(raw || '').split(/[,，\n]+/).forEach(part => {
        const tag = part.trim().replace(/^#+/, '').trim();
        if (!tag) return;
        const key = tag.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        out.push(`#${tag}`);
    });
    return out;
};

export const formatTags = list => list.join(', ');

export const loadProjectMeta = () => {
    try {
        const raw = window.localStorage.getItem(META_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
            const merged = Object.assign({}, DEFAULT_META);
            Object.keys(DEFAULT_META).forEach(key => {
                if (typeof parsed[key] === 'string') merged[key] = parsed[key];
            });
            return merged;
        }
    } catch (e) {
        // 存储损坏时回落到默认值
    }
    return Object.assign({}, DEFAULT_META);
};

export const saveProjectMeta = meta => {
    const clean = Object.assign({}, DEFAULT_META);
    Object.keys(DEFAULT_META).forEach(key => {
        if (meta && typeof meta[key] === 'string') clean[key] = meta[key];
    });
    try {
        window.localStorage.setItem(META_KEY, JSON.stringify(clean));
    } catch (e) {
        // 存储失败时只在本次会话生效
    }
    return clean;
};
