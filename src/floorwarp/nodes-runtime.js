import {uid} from './model.js';
import {
    getNodes,
    getSpriteWorldMap,
    saveNodes,
    walkNodeTree,
    getNodeKindDef,
    normalizeNode
} from './nodes.js';

/* ------------------------------------------------------------------ */
/* FloorWarp 2D 节点运行时（A8）                                        */
/* ------------------------------------------------------------------ */
/* 职责：                                                               */
/*  1. 信号中心：节点信号（pressed/clicked/timeout/body_entered/exited） */
/*     与全局信号，通过 floorwarp2d hat 积木触发脚本；                   */
/*  2. 运行时渲染：绿旗运行时把 fwNodes 树画到舞台的 2D overlay 画布；    */
/*  3. 运行时行为：Timer 计时、Area2D 进出检测、按钮/节点点击；          */
/*  4. 运行时读写节点属性 / 创建 / 删除节点。                           */
/* 设计约定：运行期间积木对节点树的修改是「临时的」，绿旗停止后还原       */
/* 快照（与 Godot 运行场景改动不回写的行为一致）。                       */
/* ------------------------------------------------------------------ */

export const RUNTIME_VISUAL_KINDS = [
    'rect', 'circle', 'sprite2d', 'line2d', 'polygon2d',
    'label', 'button', 'progress', 'light2d', 'particles'
];

/** 逻辑节点：运行时不绘制，但参与信号与区域检测 */
export const isRuntimeInvisibleKind = kind => !RUNTIME_VISUAL_KINDS.includes(kind);

export const STAGE_WIDTH = 480;
export const STAGE_HEIGHT = 360;

export const findNodeByName = (nodes, name) => {
    const key = String(name || '').trim();
    if (!key) return null;
    return nodes.find(node => node.name === key) || null;
};

/* ------------------------------------------------------------------ */
/* 信号中心                                                             */
/* ------------------------------------------------------------------ */

/** 发出节点信号：触发所有「当节点 [NODE] 发出 [SIGNAL]」hat */
export const emitNodeSignal = (vm, node, signal) => {
    if (!node || !signal) return;
    try {
        if (vm && vm.runtime && typeof vm.runtime.startHats === 'function') {
            vm.runtime.startHats('floorwarp2d_whenNodeSignal', {
                NODE: String(node.name || ''),
                SIGNAL: String(signal)
            });
        }
    } catch (e) {
        // ignore
    }
};

/** 发出全局信号：触发所有「当收到信号 [NAME]」hat */
export const emitGlobalSignal = (vm, signal) => {
    if (!signal) return;
    try {
        if (vm && vm.runtime && typeof vm.runtime.startHats === 'function') {
            vm.runtime.startHats('floorwarp2d_whenSignal', {SIGNAL: String(signal)});
        }
    } catch (e) {
        // ignore
    }
};

/* ------------------------------------------------------------------ */
/* Timer 计时                                                           */
/* ------------------------------------------------------------------ */

/** 计时器状态推进：state 是 Map(nodeId -> {running, elapsed})，emit(name) 回调发信号。
 *  返回 state 本身，方便链式调用。 */
export const updateTimers = (nodes, state, dt, emit) => {
    nodes.forEach(node => {
        if (node.kind !== 'timer') return;
        const props = node.props || {};
        const waitTime = Math.max(0.05, Number(props.waitTime) || 1);
        let entry = state.get(node.id);
        if (!entry) {
            entry = {running: props.autostart === true, elapsed: 0};
            state.set(node.id, entry);
        }
        if (!entry.running) return;
        entry.elapsed += dt;
        while (entry.elapsed >= waitTime) {
            entry.elapsed -= waitTime;
            if (props.oneShot !== false) {
                entry.running = false;
                entry.elapsed = 0;
            }
            if (emit) emit(node, 'timeout');
        }
    });
    // 清理已删除节点的计时状态
    const alive = new Set(nodes.filter(node => node.kind === 'timer').map(node => node.id));
    [...state.keys()].forEach(id => {
        if (!alive.has(id)) state.delete(id);
    });
    return state;
};

/* ------------------------------------------------------------------ */
/* Area2D 进出检测                                                       */
/* ------------------------------------------------------------------ */

/** 世界坐标下节点的 AABB（中心 + 尺寸，忽略旋转） */
export const getNodeBounds = (node, world) => ({
    left: world.x - node.width / 2,
    right: world.x + node.width / 2,
    top: world.y + node.height / 2,
    bottom: world.y - node.height / 2
});

export const boundsOverlap = (a, b) => (
    Boolean(a && b) &&
    a.left < b.right && b.left < a.right &&
    a.bottom < b.top && b.bottom < a.top
);

/** area2d 与哪些「物体」相交：物体 = 其它可见节点 + 所有非舞台角色（用角色世界坐标和尺寸）
 *  state: Map(areaId -> Set(bodyKey))，边沿检测发 body_entered / body_exited */
export const updateAreas = (nodes, rows, spriteRows, state, emit) => {
    const areas = rows.filter(row => row.node.kind === 'area2d' && row.node.visible !== false);
    // 物体集合：其它节点（世界坐标行）
    const bodies = [];
    rows.forEach(row => {
        if (row.node.kind === 'area2d') return;
        bodies.push({key: `node:${row.node.id}`, name: row.node.name, bounds: getNodeBounds(row.node, row.world)});
    });
    (spriteRows || []).forEach(row => {
        bodies.push({key: `sprite:${row.id}`, name: row.name, bounds: row.bounds});
    });
    areas.forEach(area => {
        const areaBounds = getNodeBounds(area.node, area.world);
        const inside = new Set();
        bodies.forEach(body => {
            if (body.key === `node:${area.node.id}`) return;
            if (boundsOverlap(areaBounds, body.bounds)) inside.add(body.key);
        });
        let prev = state.get(area.node.id);
        if (!prev) {
            prev = {inside: new Set()};
            state.set(area.node.id, prev);
        }
        // 进入：本轮在、上轮不在
        inside.forEach(key => {
            if (!prev.inside.has(key)) {
                const body = bodies.find(item => item.key === key);
                if (emit) emit(area.node, 'body_entered', body ? body.name : key);
            }
        });
        // 离开：上轮在、本轮不在
        prev.inside.forEach(key => {
            if (!inside.has(key)) {
                const body = bodies.find(item => item.key === key);
                if (emit) emit(area.node, 'body_exited', body ? body.name : key);
            }
        });
        prev.inside = inside;
    });
    const alive = new Set(areas.map(row => row.node.id));
    [...state.keys()].forEach(id => {
        if (!alive.has(id)) state.delete(id);
    });
    return state;
};

/* ------------------------------------------------------------------ */
/* 运行时节点属性读写 / 创建 / 删除                                       */
/* ------------------------------------------------------------------ */

export const PROP_KEYS = [
    'x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex',
    'visible', 'text', 'name',
    'value', 'max', 'fontSize', 'waitTime', 'zoom', 'radius', 'energy', 'sides', 'length'
];

const NUM_PROPS = new Set([
    'x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex',
    'value', 'max', 'fontSize', 'waitTime', 'zoom', 'radius', 'energy', 'sides', 'length'
]);

/** 存在节点顶层的属性；其余数值/文本属性存在 props 里（value/max/fontSize/waitTime/zoom/radius/energy/sides/length） */
const TOP_NUM_PROPS = new Set(['x', 'y', 'width', 'height', 'rotation', 'opacity', 'zIndex']);
const TOP_STR_PROPS = new Set(['text', 'name']);

const readProp = (node, prop) => {
    if (TOP_STR_PROPS.has(prop)) return node[prop];
    if (TOP_NUM_PROPS.has(prop)) return node[prop];
    return (node.props || {})[prop];
};

const writeProp = (copy, prop, value) => {
    if (TOP_STR_PROPS.has(prop)) {
        copy[prop] = String(value);
    } else if (TOP_NUM_PROPS.has(prop)) {
        copy[prop] = Math.round((Number(value) || 0) * 100) / 100;
    } else {
        copy.props[prop] = Number(value) || 0;
    }
};

const clampOpacity = value => Math.max(0, Math.min(100, Math.round(value)));

/** 读节点属性（本地坐标；props 类属性如 value/fontSize 一并支持） */
export const getNodeProp = (nodes, name, prop) => {
    const node = findNodeByName(nodes, name);
    if (!node || !PROP_KEYS.includes(String(prop))) return '';
    if (prop === 'visible') return node.visible === false ? 'false' : 'true';
    const value = readProp(node, prop);
    return NUM_PROPS.has(prop) ? Number(value) || 0 : String(value ?? '');
};

/** 写节点属性，返回新数组（找不到节点或属性非法时返回原数组） */
export const setNodeProp = (nodes, name, prop, value) => {
    const node = findNodeByName(nodes, name);
    if (!node || !PROP_KEYS.includes(String(prop))) return nodes;
    if (prop === 'name') return nodes; // 改名会影响已有积木引用，运行时不提供
    const next = nodes.map(item => {
        if (item.id !== node.id) return item;
        const copy = {...item, props: {...(item.props || {})}};
        if (prop === 'visible') {
            copy.visible = !(value === false || value === 0 || value === 'false');
        } else if (NUM_PROPS.has(prop)) {
            let num = Number(value) || 0;
            if (prop === 'opacity') num = clampOpacity(num);
            if (prop === 'zIndex') num = Math.round(num);
            writeProp(copy, prop, num);
        } else {
            writeProp(copy, prop, String(value));
        }
        return copy;
    });
    return next;
};

/** 找节点在树里的父 id（节点 id 或角色 id），创建节点时用 */
export const findNodeParentId = (nodes, name) => {
    const node = findNodeByName(nodes, name);
    return node ? node.parent : null;
};

/** 运行时创建节点：kind 是 NODE_KINDS 的 id，name 空时自动命名 */
export const createRuntimeNode = (nodes, kind, name, x, y, parentId) => {
    const def = getNodeKindDef(String(kind || 'rect'));
    const cleanName = String(name || '').trim() || `${def.short} ${nodes.length + 1}`;
    const node = normalizeNode({
        id: uid('node'),
        name: cleanName,
        kind: def.id,
        x: Number(x) || 0,
        y: Number(y) || 0,
        parent: parentId || null
    }, nodes.length);
    return [...nodes, node];
};

/** 运行时删除节点（含后代） */
export const removeRuntimeNode = (nodes, name) => {
    const node = findNodeByName(nodes, name);
    if (!node) return nodes;
    return nodes.filter(item => {
        if (item.id === node.id) return false;
        // 删除后代：沿 parent 链是否能到达被删节点
        let cur = item;
        let guard = 0;
        while (cur && cur.parent && guard++ <= nodes.length) {
            if (cur.parent === node.id) return false;
            cur = nodes.find(candidate => candidate.id === cur.parent);
        }
        return true;
    });
};

/* ------------------------------------------------------------------ */
/* 点击命中检测                                                         */
/* ------------------------------------------------------------------ */

/** 从世界坐标找被点击的节点：从上层（数组后端）往前找第一个命中的可见节点 */
export const hitTestNodes = (rows, x, y) => {
    for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        const node = row.node;
        if (node.visible === false) continue;
        if (isRuntimeInvisibleKind(node.kind)) continue;
        const b = getNodeBounds(node, row.world);
        if (x >= b.left && x <= b.right && y >= b.bottom && y <= b.top) return row;
    }
    return null;
};

/* ------------------------------------------------------------------ */
/* 运行时渲染（canvas 2D）                                               */
/* ------------------------------------------------------------------ */

const hexToRgba = (hex, alpha) => {
    const match = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!match) return `rgba(0,0,0,${alpha})`;
    const num = parseInt(match[1], 16);
    return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
};

/** 画一帧。ctx 为 2D context；rows 是 walkNodeTree 产物（含世界坐标）。
 *  camera: {x, y, zoom} 或 null。 */
export const drawFrame = (ctx, rows, options = {}) => {
    const {width = STAGE_WIDTH, height = STAGE_HEIGHT, camera = null, time = 0} = options;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    if (camera) {
        const zoom = Math.max(0.1, camera.zoom || 1);
        ctx.translate(width / 2, height / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-camera.x, camera.y);
    }
    // 绘制顺序：walkNodeTree 顺序（父先子后）+ zIndex 微调
    const ordered = rows
        .map((row, index) => ({row, index}))
        .sort((a, b) => (
            ((a.row.node.zIndex || 0) - (b.row.node.zIndex || 0)) || (a.index - b.index)
        ))
        .filter(item => !isRuntimeInvisibleKind(item.row.node.kind));
    ordered.forEach(({row}) => {
        drawNode(ctx, row.node, row.world, width, height, time);
    });
    ctx.restore();
};

const drawNode = (ctx, node, world, width, height, time) => {
    if (node.visible === false || node.opacity <= 0) return;
    const cx = width / 2 + world.x;
    const cy = height / 2 - world.y;
    const w = node.width;
    const h = node.height;
    const props = node.props || {};
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, node.opacity / 100));
    ctx.translate(cx, cy);
    if (node.rotation) ctx.rotate(-node.rotation * Math.PI / 180);
    const halfW = w / 2;
    const halfH = h / 2;
    switch (node.kind) {
    case 'rect': {
        ctx.fillStyle = hexToRgba(node.color, 0.85);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-halfW, -halfH, w, h, 6);
        else ctx.rect(-halfW, -halfH, w, h);
        ctx.fill();
        break;
    }
    case 'circle': {
        ctx.fillStyle = hexToRgba(node.color, 0.85);
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(halfW, halfH), 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    case 'sprite2d': {
        const grad = ctx.createLinearGradient(-halfW, -halfH, halfW, halfH);
        grad.addColorStop(0, node.color);
        grad.addColorStop(1, hexToRgba(node.color, 0.55));
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-halfW, -halfH, w, h, 8);
        else ctx.rect(-halfW, -halfH, w, h);
        ctx.fill();
        // 简化山形图标
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.6, halfH * 0.5);
        ctx.lineTo(-halfW * 0.1, -halfH * 0.35);
        ctx.lineTo(halfW * 0.25, halfH * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(halfW * 0.3, -halfH * 0.3, Math.min(halfW, halfH) * 0.16, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    case 'line2d': {
        ctx.strokeStyle = node.color;
        ctx.lineWidth = Math.max(2, h);
        ctx.lineCap = 'round';
        const length = Number(props.length) || w;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-halfW + length, 0);
        ctx.stroke();
        break;
    }
    case 'polygon2d': {
        const sides = Math.max(3, Math.min(24, Math.round(Number(props.sides) || 6)));
        const r = Math.min(halfW, halfH);
        ctx.fillStyle = hexToRgba(node.color, 0.85);
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        break;
    }
    case 'label': {
        const fontSize = Math.max(10, Math.min(48, Math.round(props.fontSize || h * 0.55)));
        ctx.fillStyle = node.color;
        ctx.font = `700 ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(node.text || ''), 0, 0, w);
        break;
    }
    case 'button': {
        ctx.fillStyle = node.color;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-halfW, -halfH, w, h, 8);
        else ctx.rect(-halfW, -halfH, w, h);
        ctx.fill();
        const fontSize = Math.max(9, Math.min(28, Math.round(props.fontSize || 14)));
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(node.text || ''), 0, 0, w - 8);
        break;
    }
    case 'progress': {
        const max = Math.max(1, Number(props.max) || 100);
        const value = Math.max(0, Math.min(max, Number(props.value) || 0));
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-halfW, -halfH, w, h, h / 2);
        else ctx.rect(-halfW, -halfH, w, h);
        ctx.fill();
        ctx.fillStyle = hexToRgba(node.color, 0.85);
        const pad = 3;
        const fillW = Math.max(0, (w - pad * 2) * (value / max));
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-halfW + pad, -halfH + pad, fillW, h - pad * 2, (h - pad * 2) / 2);
        else ctx.rect(-halfW + pad, -halfH + pad, fillW, h - pad * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        const fontSize = Math.max(8, Math.min(14, Math.round(h * 0.45)));
        ctx.font = `700 ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeText(`${Math.round(value)} / ${Math.round(max)}`, 0, 0);
        ctx.fillText(`${Math.round(value)} / ${Math.round(max)}`, 0, 0);
        break;
    }
    case 'light2d': {
        const radius = Math.max(8, Number(props.radius) || 64);
        const energy = Math.max(0, Math.min(3, Number(props.energy) || 1));
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        grad.addColorStop(0, hexToRgba(node.color, 0.5 * energy));
        grad.addColorStop(1, hexToRgba(node.color, 0));
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    case 'particles': {
        // 无状态伪随机粒子：用 time 采样让粒子在节点矩形内漂浮
        const amount = Math.max(1, Math.min(64, Math.round(Number(props.amount) || 24)));
        ctx.fillStyle = hexToRgba(node.color, 0.8);
        for (let i = 0; i < amount; i++) {
            const seed = (i * 2654435761) % 4294967296 / 4294967296;
            const px = (Math.sin(time * (0.4 + seed * 0.6) + i * 2.1) * 0.5 + 0.5) * w - halfW;
            const py = (Math.cos(time * (0.3 + seed * 0.7) + i * 1.7) * 0.5 + 0.5) * h - halfH;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.5, Math.min(w, h) * 0.045), 0, Math.PI * 2);
            ctx.fill();
        }
        break;
    }
    }
    ctx.restore();
};

/* ------------------------------------------------------------------ */
/* 桥接 API（供 floorwarp2d 扩展经 globalThis.FloorWarpNodes 调用）       */
/* ------------------------------------------------------------------ */

export const emitNodeSignalByName = (vm, nodeName, signal) => {
    const nodes = getNodes(vm);
    const node = findNodeByName(nodes, nodeName);
    if (node) emitNodeSignal(vm, node, signal);
};

export const nodeExistsByName = (vm, nodeName) => Boolean(findNodeByName(getNodes(vm), nodeName));

export const getNodePropByName = (vm, nodeName, prop) => getNodeProp(getNodes(vm), nodeName, prop);

export const setNodePropByName = (vm, nodeName, prop, value) => {
    const stage = (() => {
        try {
            return vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
        } catch (e) {
            return null;
        }
    })();
    if (!stage || !stage.sprite || !Array.isArray(stage.sprite.fwNodes)) return;
    stage.sprite.fwNodes = setNodeProp(stage.sprite.fwNodes, nodeName, prop, value);
};

export const createRuntimeNodeByName = (vm, kind, name, x, y) => {
    try {
        const stage = vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
        if (!stage || !stage.sprite) return;
        const nodes = Array.isArray(stage.sprite.fwNodes) ? stage.sprite.fwNodes : [];
        stage.sprite.fwNodes = createRuntimeNode(nodes, kind, name, x, y);
    } catch (e) {
        // ignore
    }
};

export const removeRuntimeNodeByName = (vm, nodeName) => {
    try {
        const stage = vm && vm.runtime && vm.runtime.getTargetForStage ? vm.runtime.getTargetForStage() : null;
        if (!stage || !stage.sprite || !Array.isArray(stage.sprite.fwNodes)) return;
        stage.sprite.fwNodes = removeRuntimeNode(stage.sprite.fwNodes, nodeName);
    } catch (e) {
        // ignore
    }
};

/** 汇总桥接对象，stage-layer 里挂到 globalThis.FloorWarpNodes */
export const buildNodesBridge = (vm, runtime) => ({
    vm,
    runtime,
    api: {
        getNodes: v => getNodes(v || vm),
        emitNodeSignalByName,
        nodeExistsByName,
        getNodePropByName,
        setNodePropByName,
        createRuntimeNodeByName,
        removeRuntimeNodeByName
    }
});

/* ------------------------------------------------------------------ */
/* 运行时主控（GUI 侧，挂在舞台 overlay canvas 上）                       */
/* ------------------------------------------------------------------ */

export class NodeStageRuntime {
    constructor (canvas, vm) {
        this.canvas = canvas;
        this.vm = vm;
        this.ctx = canvas ? canvas.getContext('2d') : null;
        this.running = false; // 项目是否在运行
        this.rafId = 0;
        this.lastTime = 0;
        this.snapshot = null; // PROJECT_RUN_START 时的 fwNodes 快照
        this.timerState = new Map();
        this.areaState = new Map();
        this.lastAreaBody = new Map(); // areaName -> 最近进出信号里的物体名
        this.onProjectStart = this.onProjectStart.bind(this);
        this.onProjectStop = this.onProjectStop.bind(this);
        this.handlePointerDown = this.handlePointerDown.bind(this);
        if (vm) {
            // PROJECT_RUN_START 只在线程数从 0 变多时发出，空项目绿旗后不会触发；
            // 直接包装 greenFlag / stopAll，保证任何项目都能进入 2D 节点运行态。
            this._origGreenFlag = vm.greenFlag.bind(vm);
            vm.greenFlag = (...args) => {
                this.onProjectStart();
                return this._origGreenFlag(...args);
            };
            this._origStopAll = vm.stopAll.bind(vm);
            vm.stopAll = (...args) => {
                const result = this._origStopAll(...args);
                this.onProjectStop();
                return result;
            };
            // 广播 / 线程边沿触发的运行开始也纳入（保险）
            vm.on('PROJECT_RUN_START', this.onProjectStart);
        }
        if (canvas) {
            canvas.addEventListener('pointerdown', this.handlePointerDown);
        }
    }

    dispose () {
        if (this.vm) {
            if (this._origGreenFlag) this.vm.greenFlag = this._origGreenFlag;
            if (this._origStopAll) this.vm.stopAll = this._origStopAll;
            this.vm.off('PROJECT_RUN_START', this.onProjectStart);
        }
        if (this.canvas) {
            this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
        }
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        this.running = false;
    }

    onProjectStart () {
        if (this.running) return; // greenFlag 包装 + RUN_START 事件可能双触发
        const nodes = getNodes(this.vm);
        // 快照当前节点树，停止后还原（运行时修改不回写项目）
        this.snapshot = JSON.parse(JSON.stringify(nodes));
        this.timerState = new Map();
        this.areaState = new Map();
        this.lastAreaBody = new Map();
        this.running = true;
        this.lastTime = 0;
        // audio 节点 autoplay
        nodes
            .filter(node => node.kind === 'audio' && node.props && node.props.autoplay)
            .forEach(node => {
                if (typeof this.onAudioPlay === 'function') this.onAudioPlay(node);
            });
        this.updatePointerEvents();
        this.startLoop();
    }

    onProjectStop () {
        if (!this.running && !this.snapshot) return;
        this.running = false;
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        // 还原运行期间被积木改掉的节点树
        if (this.snapshot) {
            saveNodes(this.vm, JSON.parse(JSON.stringify(this.snapshot)), {projectChanged: false});
            this.snapshot = null;
        }
        this.timerState = new Map();
        this.areaState = new Map();
        this.lastAreaBody = new Map();
        this.clearCanvas();
        this.updatePointerEvents();
    }

    /** floorwarp2d 扩积木用：手动启动 / 停止某个 timer 节点 */
    setTimerRunning (nodeName, running) {
        const nodes = getNodes(this.vm);
        const node = findNodeByName(nodes, nodeName);
        if (!node || node.kind !== 'timer') return;
        let entry = this.timerState.get(node.id);
        if (!entry) {
            entry = {running: false, elapsed: 0};
            this.timerState.set(node.id, entry);
        }
        entry.running = running === true;
        if (!entry.running) entry.elapsed = 0;
        // 手动启动计时器需要循环在跑（比如项目虽已运行但从未 startLoop）
        if (entry.running && this.running) this.startLoop();
    }

    /** floorwarp2d 扩积木用：读最近一次进出 area 的物体名 */
    getLastAreaBody (nodeName) {
        return this.lastAreaBody.get(String(nodeName || '')) || '';
    }

    updatePointerEvents () {
        if (!this.canvas) return;
        // 有可点击节点（按钮等）且运行中时才接管点击，避免影响舞台点击
        const hasClickable = this.running && getNodes(this.vm)
            .some(node => node.visible !== false && !isRuntimeInvisibleKind(node.kind));
        this.canvas.style.pointerEvents = hasClickable ? 'auto' : 'none';
    }

    hasNodes () {
        try {
            const stage = this.vm && this.vm.runtime && this.vm.runtime.getTargetForStage ?
                this.vm.runtime.getTargetForStage() : null;
            return Boolean(stage && stage.sprite && Array.isArray(stage.sprite.fwNodes) && stage.sprite.fwNodes.length);
        } catch (e) {
            return false;
        }
    }

    startLoop () {
        if (this.rafId) return;
        this.lastTime = performance.now();
        const step = now => {
            if (!this.running) return;
            const dt = Math.max(0, Math.min(0.1, (now - this.lastTime) / 1000));
            this.lastTime = now;
            this.update(dt);
            this.render(now / 1000);
            this.rafId = requestAnimationFrame(step);
        };
        this.rafId = requestAnimationFrame(step);
    }

    /** 每帧逻辑：timer / area 检测（供渲染循环调用，也可测试直接调） */
    update (dt) {
        const vm = this.vm;
        if (!vm || !vm.runtime) return;
        const stage = vm.runtime.getTargetForStage();
        if (!stage || !stage.sprite || !Array.isArray(stage.sprite.fwNodes)) return;
        const nodes = stage.sprite.fwNodes;
        updateTimers(nodes, this.timerState, dt, (node, signal) => emitNodeSignal(vm, node, signal));
        // 区域检测：节点世界行 + 角色行
        const spriteWorld = getSpriteWorldMap(vm);
        const rows = walkNodeTree(nodes, {collapsed: null, baseWorld: null});
        // 节点挂在角色下时 baseWorld 需要角色坐标：walkNodeTree 只对 parentId 模式处理角色基点，
        // 这里手动补：先用 getSpriteWorldMap 给根节点不在舞台上的行补 baseWorld。
        const spriteRows = [];
        try {
            const targets = vm.runtime.targets || [];
            targets.forEach(target => {
                if (!target || target.isStage || !target.sprite) return;
                const sprite = spriteWorld.get(target.id) || {x: 0, y: 0};
                spriteRows.push({
                    id: target.id,
                    name: target.sprite.name,
                    bounds: {
                        left: sprite.x - (target.width || 40) / 2,
                        right: sprite.x + (target.width || 40) / 2,
                        top: sprite.y + (target.height || 40) / 2,
                        bottom: sprite.y - (target.height || 40) / 2
                    }
                });
            });
        } catch (e) {
            // ignore
        }
        updateAreas(nodes, rows, spriteRows, this.areaState, (node, signal, bodyName) => {
            this.lastAreaBody.set(node.name, bodyName);
            emitNodeSignal(vm, node, signal);
        });
    }

    render (time) {
        const ctx = this.ctx;
        const vm = this.vm;
        if (!ctx || !vm || !vm.runtime || !this.hasNodes()) return;
        const dpr = Math.max(1, window.devicePixelRatio || 1);
        const stageEl = this.canvas.parentElement;
        const cssW = stageEl ? stageEl.clientWidth : STAGE_WIDTH;
        const cssH = stageEl ? stageEl.clientHeight : STAGE_HEIGHT;
        if (this.canvas.width !== Math.round(cssW * dpr) || this.canvas.height !== Math.round(cssH * dpr)) {
            this.canvas.width = Math.round(cssW * dpr);
            this.canvas.height = Math.round(cssH * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const nodes = getNodes(vm);
        const spriteWorld = getSpriteWorldMap(vm);
        // 根节点可能挂在角色下：walkNodeTree 需要按角色分组补 baseWorld
        const rows = [];
        walkNodeTree(nodes, {}).forEach(row => {
            if (!row.node.parent) rows.push(row);
        });
        try {
            const targets = vm.runtime.targets || [];
            targets.forEach(target => {
                if (!target || target.isStage || !target.sprite) return;
                const base = spriteWorld.get(target.id);
                if (!base) return;
                walkNodeTree(nodes, {parentId: target.id, baseWorld: base}).forEach(row => rows.push(row));
            });
        } catch (e) {
            // ignore
        }
        // camera2d：取第一个可见相机节点（世界坐标行）
        let camera = null;
        const camRow = rows.find(row => row.node.kind === 'camera2d' && row.node.visible !== false);
        if (camRow) {
            camera = {x: camRow.world.x, y: camRow.world.y, zoom: Math.max(0.1, Number(camRow.node.props.zoom) || 1)};
        }
        drawFrame(ctx, rows, {width: cssW, height: cssH, camera, time});
    }

    clearCanvas () {
        if (!this.ctx || !this.canvas) return;
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /** 舞台点击命中：button -> pressed，其它可见节点 -> clicked。
     *  未命中任何节点时把事件转发给下层舞台（不吞掉「当角色被点击」）。 */
    handlePointerDown (event) {
        if (!this.running) return;
        const vm = this.vm;
        if (!vm || !vm.runtime) return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = rect.width ? STAGE_WIDTH / rect.width : 1;
        const scaleY = rect.height ? STAGE_HEIGHT / rect.height : 1;
        const worldX = (event.clientX - rect.left) * scaleX - STAGE_WIDTH / 2;
        const worldY = STAGE_HEIGHT / 2 - (event.clientY - rect.top) * scaleY;
        const nodes = getNodes(vm);
        const spriteWorld = getSpriteWorldMap(vm);
        const rows = [];
        walkNodeTree(nodes, {}).forEach(row => {
            if (!row.node.parent) rows.push(row);
        });
        try {
            const targets = vm.runtime.targets || [];
            targets.forEach(target => {
                if (!target || target.isStage || !target.sprite) return;
                const base = spriteWorld.get(target.id);
                if (!base) return;
                walkNodeTree(nodes, {parentId: target.id, baseWorld: base}).forEach(row => rows.push(row));
            });
        } catch (e) {
            // ignore
        }
        const hit = hitTestNodes(rows, worldX, worldY);
        if (!hit) {
            this.forwardToStage(event);
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const signal = hit.node.kind === 'button' ? 'pressed' : 'clicked';
        emitNodeSignal(vm, hit.node, signal);
        if (hit.node.kind === 'audio') {
            if (typeof this.onAudioPlay === 'function') this.onAudioPlay(hit.node);
        }
    }

    /** 未命中节点：在 2D 层短暂放行，用 elementFromPoint 找到下层元素重发事件 */
    forwardToStage (event) {
        try {
            const canvas = this.canvas;
            canvas.style.pointerEvents = 'none';
            const below = document.elementFromPoint(event.clientX, event.clientY);
            if (below) {
                const clone = new PointerEvent(event.type, {
                    bubbles: true,
                    cancelable: true,
                    clientX: event.clientX,
                    clientY: event.clientY,
                    button: event.button,
                    buttons: event.buttons,
                    pointerId: event.pointerId,
                    pointerType: event.pointerType,
                    isPrimary: event.isPrimary
                });
                below.dispatchEvent(clone);
            }
        } catch (e) {
            // ignore
        } finally {
            this.updatePointerEvents();
        }
    }
}
