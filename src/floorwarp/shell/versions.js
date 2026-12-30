const STORE_KEY = 'fw.machine.versions.v1';
const LIMIT = 8;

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
        // 超出配额时先砍掉最旧的几个版本再试一次
        try {
            window.localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 3)));
            return true;
        } catch (err) {
            return false;
        }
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
    const version = {
        id: `v${Date.now().toString(36)}`,
        name: options.name || nextVersionName(list),
        time: stamp(),
        createdAt: Date.now(),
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
