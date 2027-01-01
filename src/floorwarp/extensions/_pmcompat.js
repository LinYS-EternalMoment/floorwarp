// PenguinMod 扩展的兼容层。
// 移植过来的扩展原本 require scratch-vm 内部模块（block-type / argument-type /
// block-shape / target-type / util/cast / format-message），这里一次性补齐，
// 让移植文件只改一行 require 就能跑，不改动 node_modules。
export const BlockType = {
    BOOLEAN: 'Boolean',
    BUTTON: 'button',
    LABEL: 'label',
    COMMAND: 'command',
    CONDITIONAL: 'conditional',
    EVENT: 'event',
    HAT: 'hat',
    LOOP: 'loop',
    REPORTER: 'reporter',
    XML: 'xml'
};

export const ArgumentType = {
    ANGLE: 'angle',
    BOOLEAN: 'Boolean',
    COLOR: 'color',
    NUMBER: 'number',
    STRING: 'string',
    MATRIX: 'matrix',
    NOTE: 'note',
    IMAGE: 'image',
    COSTUME: 'costume',
    SOUND: 'sound'
};

// PenguinMod 自定义积木形状，scratch-vm 2.1.46 没有这个枚举，缺省按原值给
export const BlockShape = {
    ROUND: 'round',
    SQUARE: 'square',
    LEAF: 'leaf',
    HAT: 'hat',
    CAP: 'cap',
    STACK: 'stack',
    BOOLEAN: 'Boolean',
    REPORTER: 'reporter'
};

export const TargetType = {
    SPRITE: 'sprite',
    STAGE: 'stage'
};

const isWhiteSpace = value => {
    if (typeof value !== 'string') return false;
    if (value.length === 0) return true;
    const c = value.charCodeAt(0);
    return c === 32 || c === 9 || c === 10 || c === 13 || c === 11 || c === 12;
};

const toNumber = value => {
    if (typeof value === 'number') {
        if (Number.isNaN(value)) return 0;
        if (value === Infinity) return Infinity;
        if (value === -Infinity) return -Infinity;
        return value;
    }
    const n = Number(value);
    return Number.isNaN(n) ? 0 : n;
};

const toString = value => {
    if (value === null || typeof value === 'undefined') return '';
    return String(value);
};

const toBoolean = value => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
        if (value === '' || value === '0' || value.toLowerCase() === 'false') return false;
        return true;
    }
    return Boolean(value);
};

const toListIndex = (index, length, acceptAny) => {
    if (typeof index !== 'number') {
        if (index === 'last') return length - 1;
        if (index === 'random' || index === 'any') {
            return length > 0 ? Math.floor(Math.random() * length) : -1;
        }
    }
    index = Math.floor(toNumber(index));
    if (index < 1 || index > length) return acceptAny ? index - 1 : -1;
    return index - 1;
};

export const Cast = {
    isInt: value => typeof value === 'number' && isFinite(value) && Math.floor(value) === value,
    isWhiteSpace,
    toNumber,
    toString,
    toStringOrNumber: value => (typeof value === 'number' ? value : toString(value)),
    toBoolean,
    toListIndex,
    compare: (a, b) => {
        const n1 = Number(a);
        const n2 = Number(b);
        if (!Number.isNaN(n1) && !Number.isNaN(n2)) return n1 - n2;
        if (a < b) return -1;
        if (a > b) return 1;
        return 0;
    }
};

// 取代 format-message：取 default 文案并按 {key} 填参数，断网也不需要词典
export const formatMessage = (message, values) => {
    let text = message;
    if (text && typeof text === 'object') text = text.default || text.id || '';
    text = String(text == null ? '' : text);
    if (!values) return text;
    return text.replace(/\{(\w+)\}/g, (whole, key) =>
        Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : whole);
};

// 上游扩展在模块顶层就抓 vm，但这时运行时还没创建，用代理延迟取值
export const fwRuntimeProxy = () => new Proxy({}, {
    get: (target, key) => {
        const real = globalThis.__fwVm;
        return real ? real[key] : undefined;
    },
    set: (target, key, value) => {
        const real = globalThis.__fwVm;
        if (real) real[key] = value;
        return true;
    }
});

// 部分扩展用 createTranslate(vm) 生成翻译函数，这里退化成直出文案
export const createTranslate = () => {
    const translate = (message, values) => formatMessage(message, values);
    // 上游会调 translate.setup(...) 注入语言包，这里直接忽略
    translate.setup = () => translate;
    return translate;
};

/**
 * 给 runtime 补上 PenguinMod 独有、当前 scratch-vm 没有的方法，只补缺失项。
 * registerSerializer 用于把扩展数据写进作品文件，缺失时降级为不保存（不影响运行）。
 * @param {object} runtime
 */export const ensureRuntimeCompat = runtime => {
    if (!runtime) return runtime;
    if (!runtime.serializers) runtime.serializers = {};
    if (typeof runtime.registerSerializer !== 'function') {
        runtime.registerSerializer = () => {};
    }
    if (typeof runtime.registerCompiledExtensionBlocks !== 'function') {
        runtime.registerCompiledExtensionBlocks = () => {};
    }
    return runtime;
};

const ARG_TYPES = new Set(Object.values(ArgumentType));

/**
 * 补全移植扩展的 getInfo 结果：PM 允许省略 blockType、使用自己的参数类型，
 * 这里统一补成 scratch-vm 认得的写法，缺什么补什么。
 * @param {object} info
 */
export const normalizeExtensionInfo = info => {
    if (!info || !Array.isArray(info.blocks)) return info;
    // 上游有些块是跨扩展的 xml 注入块，本运行时没有对应原语，直接丢掉
    info.blocks = info.blocks.filter(block => !(block && typeof block === 'object' && block.blockType === 'xml'));
    for (const block of info.blocks) {
        if (!block || typeof block !== 'object') continue;
        if (!block.blockType) block.blockType = BlockType.COMMAND;
        if (block.arguments) {
            for (const arg of Object.values(block.arguments)) {
                if (arg && typeof arg === 'object' && arg.type && !ARG_TYPES.has(arg.type)) {
                    arg.type = ArgumentType.STRING;
                }
            }
        }
    }
    return info;
};
