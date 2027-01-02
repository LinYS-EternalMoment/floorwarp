const STORE_KEY = 'fw.machine.versions.v1';
const LIMIT = 8;
let lastCreatedAt = 0;

/**
 * 机器码版本：保存一次就把当前项目编译结果（sb3 JSON）留档，
 * 之后代码怎么改都不影响已保存的版本，可以并行运行。
 */

const readRaw = () => {
    try {
        const raw = window.localStorage.getItem(STORE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
};

export const loadVersions = () => readRaw().filter(item => item && item.json);

const persist = list => {
    try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(list));
        return true;
    } catch (e) {
        // 超出配额时从最旧的版本开始逐个丢弃，尽量保住最新的几个
        for (let drop = list.length - 1; drop >= 1; drop--) {
            try {
                window.localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(list.length - drop)));
                return true;
            } catch (err) {
                // 还是放不下，继续丢
            }
        }
        return false;
    }
};

const stamp = () => {
    const now = new Date();
    const pad = value => String(value).padStart(2, '0');
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
};

export const nextVersionName = list => {
    const used = new Set(list.map(item => item.name));
    let index = list.length + 1;
    let name = `版本 ${index}`;
    while (used.has(name)) {
        index += 1;
        name = `版本 ${index}`;
    }
    return name;
};

/** 保存当前项目为机器码版本；返回 {list, version, duplicate} */
export const saveVersion = (vm, options = {}) => {
    const json = vm.toJSON();
    const list = loadVersions();
    if (list.length && list[list.length - 1].json === json && !options.force) {
        return {list, version: list[list.length - 1], duplicate: true};
    }
    const createdAt = Math.max(Date.now(), lastCreatedAt + 1);
    lastCreatedAt = createdAt;
    const version = {
        id: `v${createdAt.toString(36)}`,
        name: options.name || nextVersionName(list),
        time: stamp(),
        createdAt,
        size: json.length,
        json
    };
    const next = [...list, version].slice(-LIMIT);
    persist(next);
    return {list: next, version, duplicate: false};
};

export const removeVersion = id => {
    const next = loadVersions().filter(item => item.id !== id);
    persist(next);
    return next;
};

export const renameVersion = (id, name) => {
    const next = loadVersions().map(item => (item.id === id ? {...item, name} : item));
    persist(next);
    return next;
};

export const clearVersions = () => {
    persist([]);
    return [];
};
