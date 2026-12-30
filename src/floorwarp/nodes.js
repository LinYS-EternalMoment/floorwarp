import {uid} from './model.js';

/**
 * Godot 风格节点目录。
 * basic / visual / ui / audio / logic / physics 六个分组对应创建节点对话框里的分组。
 */
export const NODE_CATEGORIES = [
    {id: 'basic', label: '基础节点'},
    {id: 'visual', label: '2D 视觉'},
    {id: 'ui', label: '界面控件'},
    {id: 'audio', label: '音频'},
    {id: 'logic', label: '逻辑与相机'},
    {id: 'physics', label: '物理与区域'}
];

export const NODE_KINDS = [
    {id: 'empty', label: 'Node2D 空节点', short: '空节点', category: 'basic', color: '#7c8aa0'},
    {id: 'marker', label: 'Marker2D 标记', short: '标记', category: 'basic', color: '#7c8aa0'},

    {id: 'sprite2d', label: 'Sprite2D 精灵', short: '精灵', category: 'visual', color: '#4c97ff'},
    {id: 'rect', label: 'ColorRect 颜色块', short: '颜色块', category: 'visual', color: '#4c97ff'},
    {id: 'circle', label: 'Circle 圆形', short: '圆形', category: 'visual', color: '#39d98a'},
    {id: 'line2d', label: 'Line2D 线段', short: '线段', category: 'visual', color: '#5cb1d6'},
    {id: 'polygon2d', label: 'Polygon2D 多边形', short: '多边形', category: 'visual', color: '#9966ff'},
    {id: 'particles', label: 'GPUParticles2D 粒子', short: '粒子', category: 'visual', color: '#ffab19'},
    {id: 'light2d', label: 'PointLight2D 灯光', short: '灯光', category: 'visual', color: '#ffcc4d'},

    {id: 'label', label: 'Label 文字', short: '文字', category: 'ui', color: '#ffab19'},
    {id: 'button', label: 'Button 按钮', short: '按钮', category: 'ui', color: '#0fbd8c'},
    {id: 'progress', label: 'ProgressBar 进度条', short: '进度条', category: 'ui', color: '#4c97ff'},

    {id: 'audio', label: 'AudioStreamPlayer 音频', short: '音频', category: 'audio', color: '#cf63cf'},

    {id: 'timer', label: 'Timer 计时器', short: '计时器', category: 'logic', color: '#ffab19'},
    {id: 'camera2d', label: 'Camera2D 相机', short: '相机', category: 'logic', color: '#855cd6'},

    {id: 'area2d', label: 'Area2D 区域', short: '区域', category: 'physics', color: '#ff6680'},
    {id: 'characterbody', label: 'CharacterBody2D 角色体', short: '角色体', category: 'physics', color: '#855cd6'}
];

/** 每种节点的默认尺寸与专属属性 */
const KIND_DEFAULTS = {
    empty: {width: 80, height: 60, props: {}},
    marker: {width: 36, height: 36, props: {}},
    sprite2d: {width: 90, height: 90, props: {}},
    rect: {width: 80, height: 60, props: {}},
    circle: {width: 80, height: 80, props: {}},
    line2d: {width: 120, height: 24, props: {length: 120}},
    polygon2d: {width: 96, height: 96, props: {sides: 6}},
    particles: {width: 90, height: 90, props: {amount: 24}},
    light2d: {width: 96, height: 96, props: {radius: 64, energy: 1}},
    label: {width: 110, height: 32, text: '标签', props: {fontSize: 20}},
    button: {width: 96, height: 36, text: '按钮', props: {fontSize: 14}},
    progress: {width: 120, height: 26, props: {value: 60, max: 100}},
    audio: {
        width: 132,
        height: 44,
        props: {frequency: 440, volume: 50, waveform: 'sine', loop: false, autoplay: false}
    },
    timer: {width: 116, height: 44, props: {waitTime: 1, autostart: false, oneShot: true}},
    camera2d: {width: 120, height: 84, props: {zoom: 1}},
    area2d: {width: 110, height: 74, props: {}},
    characterbody: {width: 56, height: 92, props: {}}
};

export const getNodeKindDef = kind => (
    NODE_KINDS.find(item => item.id === kind) || NODE_KINDS[0]
);

/** 取某种节点的默认尺寸与默认属性（检查器里的“复位”用） */
export const getKindDefaults = kind => {
    const defaults = KIND_DEFAULTS[kind] || KIND_DEFAULTS.empty;
    return {...defaults, props: {...defaults.props}};
};

const kindLabel = kind => getNodeKindDef(kind).label;

const kindColor = kind => getNodeKindDef(kind).color;

const num = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

const round2 = value => Math.round((Number(value) || 0) * 100) / 100;

export const normalizeNode = (node, index = 0) => {
    const kind = NODE_KINDS.some(item => item.id === node.kind) ? node.kind : 'empty';
    const defaults = KIND_DEFAULTS[kind] || KIND_DEFAULTS.empty;
    const rawProps = node.props && typeof node.props === 'object' ? node.props : {};
    const props = {...defaults.props};
    Object.keys(defaults.props).forEach(key => {
        const fallback = defaults.props[key];
        props[key] = typeof fallback === 'number' ? num(rawProps[key], fallback) : (
            typeof rawProps[key] === typeof fallback ? rawProps[key] : fallback
        );
    });
    const text = typeof node.text === 'string' ? node.text : (defaults.text || '');
    return {
        id: node.id || uid('node'),
        name: node.name || `${kindLabel(kind)} ${index + 1}`,
        kind,
        x: num(node.x, 0),
        y: num(node.y, 0),
        width: Math.max(8, num(node.width, defaults.width)),
        height: Math.max(8, num(node.height, defaults.height)),
        rotation: num(node.rotation, 0),
        // 父子关系：parent 记录父节点 id，null 表示直接挂在舞台上
        parent: typeof node.parent === 'string' && node.parent ? node.parent : null,
        color: typeof node.color === 'string' && node.color ? node.color : kindColor(kind),
        text,
        visible: node.visible !== false,
        // 3.8.0：不透明度（0-100）、同层 Z 序、锁定后画布上不能拖动
        opacity: Math.max(0, Math.min(100, num(node.opacity, 100))),
        zIndex: Math.round(num(node.zIndex, 0)),
        locked: node.locked === true,
        props
    };
};

/** 批量规范化，并把失效的父子关系（父节点丢失 / 自己当父节点 / 成环）挂回根节点
 *  options.spriteIds 给出角色 id 列表时，节点可以挂在角色下面（角色=树里的一个节点）
 */
export const normalizeNodes = (list, options = {}) => {
    const spriteIds = new Set(options.spriteIds || []);
    const arr = (Array.isArray(list) ? list : []).map((node, index) => normalizeNode(node, index));
    const byId = new Map(arr.map(node => [node.id, node]));
    arr.forEach(node => {
        if (!node.parent) return;
        if (node.parent === node.id) {
            node.parent = null;
            return;
        }
        if (!byId.has(node.parent) && !spriteIds.has(node.parent)) node.parent = null;
    });
    arr.forEach(node => {
        let cur = node;
        let guard = 0;
        while (cur && cur.parent && guard++ <= arr.length) {
            const parent = byId.get(cur.parent);
            if (!parent) break;
            if (parent.id === node.id) {
                node.parent = null;
                break;
            }
            cur = parent;
        }
    });
    return arr;
};

export const createNode = (kind = 'empty', options = {}) => {
    const def = getNodeKindDef(kind);
    return normalizeNode({
        id: uid('node'),
        kind: def.id,
        x: options.x,
        y: options.y,
        name: options.name,
        parent: options.parent || null
    }, options.index || 0);
};

export const getStage = vm => {
    try {
        return vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
    } catch (e) {
        return null;
    }
};

export const getNodes = vm => {
    const stage = getStage(vm);
    const list = stage && stage.sprite && Array.isArray(stage.sprite.fwNodes) ? stage.sprite.fwNodes : [];
    return normalizeNodes(list, {spriteIds: getSpriteIds(vm)});
};

/** 角色（VM 里的 target）也可以当父节点，这里拿到它们的 id 列表 / 世界坐标 */
export const getSpriteIds = vm => {
    try {
        const targets = vm && vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        return targets.filter(target => !target.isStage && target.sprite).map(target => target.id);
    } catch (e) {
        return [];
    }
};

export const getSpriteWorldMap = vm => {
    const out = new Map();
    try {
        const targets = vm && vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        targets.filter(target => !target.isStage).forEach(target => {
            out.set(target.id, {x: round2(target.x), y: round2(target.y)});
        });
    } catch (e) {
        // ignore
    }
    return out;
};

export const saveNodes = (vm, nodes, options = {}) => {
    const stage = getStage(vm);
    if (!stage || !stage.sprite) return;
    stage.sprite.fwNodes = normalizeNodes(nodes, {spriteIds: getSpriteIds(vm)});
    try {
        if (options.projectChanged && vm.runtime && typeof vm.runtime.emitProjectChanged === 'function') {
            vm.runtime.emitProjectChanged();
        }
    } catch (e) {
        // ignore
    }
};

/* ------------------------------------------------------------------ */
/* 节点树                                                              */
/* ------------------------------------------------------------------ */

/** 把扁平列表整理成父子树，顺序沿用列表顺序（父节点先出现时子节点跟随其后） */
export const getNodeTree = nodes => {
    const entries = new Map();
    nodes.forEach(node => entries.set(node.id, {node, children: []}));
    const roots = [];
    nodes.forEach(node => {
        const entry = entries.get(node.id);
        const parent = node.parent ? entries.get(node.parent) : null;
        if (parent) parent.children.push(entry);
        else roots.push(entry);
    });
    return {roots, entries};
};

/** 取某个节点的世界坐标（父节点坐标逐级累加，父节点是角色时加上角色的坐标） */
export const getNodeWorld = (nodes, node, spriteWorld) => {
    const byId = new Map(nodes.map(item => [item.id, item]));
    let x = 0;
    let y = 0;
    let cur = node;
    let guard = 0;
    while (cur && guard++ <= nodes.length) {
        x += cur.x;
        y += cur.y;
        const parent = cur.parent ? byId.get(cur.parent) : null;
        if (!parent && cur.parent && spriteWorld && spriteWorld.has(cur.parent)) {
            const sprite = spriteWorld.get(cur.parent);
            x += sprite.x;
            y += sprite.y;
        }
        cur = parent;
    }
    return {x: round2(x), y: round2(y)};
};

export const getNodeWorldMap = (nodes, spriteWorld) => {
    const out = new Map();
    nodes.forEach(node => out.set(node.id, getNodeWorld(nodes, node, spriteWorld)));
    return out;
};

/** 深度优先展开成渲染 / 列表用的顺序，带层级与世界坐标
 *  options.parentId 指定从哪个父节点（节点 id 或角色 id）开始；parentId=null 时只走挂在舞台根上的节点
 *  options.baseWorld 起点偏移（父节点是角色时传角色坐标）
 */
export const walkNodeTree = (nodes, options = {}) => {
    const {collapsed, spriteWorld, parentId = null, baseWorld} = options;
    const startWorld = baseWorld || {x: 0, y: 0};
    const {roots} = getNodeTree(nodes);
    const out = [];
    const visit = (entry, depth, parentWorld) => {
        const node = entry.node;
        const world = {x: round2(parentWorld.x + node.x), y: round2(parentWorld.y + node.y)};
        out.push({node, depth, world, hasChildren: entry.children.length > 0});
        if (collapsed && collapsed.has(node.id)) return;
        entry.children.forEach(child => visit(child, depth + 1, world));
    };
    if (parentId === null) {
        roots.forEach(entry => {
            if (entry.node.parent) return;
            visit(entry, 0, startWorld);
        });
        return out;
    }
    nodes.filter(node => node.parent === parentId).forEach(node => {
        const entry = roots.find(item => item.node.id === node.id);
        if (entry) visit(entry, 0, startWorld);
        else {
            const world = {x: round2(startWorld.x + node.x), y: round2(startWorld.y + node.y)};
            out.push({node, depth: 0, world, hasChildren: false});
        }
    });
    return out;
};

export const isNodeDescendant = (nodes, id, maybeAncestorId) => {
    if (!maybeAncestorId) return false;
    const byId = new Map(nodes.map(node => [node.id, node]));
    let cur = byId.get(id);
    let guard = 0;
    while (cur && cur.parent && guard++ <= nodes.length) {
        if (cur.parent === maybeAncestorId) return true;
        cur = byId.get(cur.parent);
    }
    return false;
};

/** 改父节点：保持世界坐标不动，把差值写回本地坐标（Godot / Unity 的 keep transform）
 *  parentId 可以是节点 id，也可以是角色 id（角色也算树上的一个节点）
 */
export const reparentNode = (nodes, id, parentId, spriteWorld) => {
    const list = normalizeNodes(nodes, {spriteIds: spriteWorld ? [...spriteWorld.keys()] : []});
    const byId = new Map(list.map(node => [node.id, node]));
    const node = byId.get(id);
    if (!node) return list;
    const nextParentId = parentId || null;
    if (nextParentId === node.id) return list;
    if (nextParentId && !byId.has(nextParentId) && !(spriteWorld && spriteWorld.has(nextParentId))) return list;
    if (nextParentId && (nextParentId === node.parent || isNodeDescendant(list, nextParentId, id))) {
        return list;
    }
    const world = getNodeWorld(list, node, spriteWorld);
    let parentWorld = {x: 0, y: 0};
    if (nextParentId) {
        parentWorld = byId.has(nextParentId) ?
            getNodeWorld(list, byId.get(nextParentId), spriteWorld) :
            spriteWorld.get(nextParentId);
    }
    return list.map(item => (item.id === id ? {
        ...item,
        parent: nextParentId,
        x: round2(world.x - parentWorld.x),
        y: round2(world.y - parentWorld.y)
    } : item));
};

/** 删除节点时把它的后代一起带走 */
export const removeNodeCascade = (nodes, id) => (
    nodes.filter(node => node.id !== id && !isNodeDescendant(nodes, node.id, id))
);

/** 新节点的摆放：默认原点，同一父节点下已被占用时按 24px 阶梯错开，避免全部叠在一起 */
export const nextNodePosition = (nodes, parentId = null) => {
    const parent = parentId || null;
    const taken = new Set(
        nodes.filter(node => (node.parent || null) === parent).map(node => `${round2(node.x)},${round2(node.y)}`)
    );
    let x = 0;
    let y = 0;
    let guard = 0;
    while (taken.has(`${x},${y}`) && guard++ < 60) {
        x += 24;
        y -= 24;
    }
    return {x, y};
};
