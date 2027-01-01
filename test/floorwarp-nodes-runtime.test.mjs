import {test} from 'node:test';
import assert from 'node:assert/strict';

import {
    emitNodeSignal,
    emitGlobalSignal,
    updateTimers,
    updateAreas,
    getNodeBounds,
    boundsOverlap,
    getNodeProp,
    setNodeProp,
    createRuntimeNode,
    removeRuntimeNode,
    hitTestNodes,
    findNodeByName,
    isRuntimeInvisibleKind,
    drawFrame
} from '../src/floorwarp/nodes-runtime.js';

/* ------------------------------------------------------------------ */
/* 测试脚手架                                                           */
/* ------------------------------------------------------------------ */

const makeNode = (overrides = {}) => ({
    id: overrides.id || `node-${Math.random().toString(36).slice(2, 8)}`,
    name: overrides.name || '节点',
    kind: overrides.kind || 'rect',
    x: overrides.x ?? 0,
    y: overrides.y ?? 0,
    width: overrides.width ?? 80,
    height: overrides.height ?? 60,
    rotation: overrides.rotation ?? 0,
    parent: overrides.parent ?? null,
    color: overrides.color || '#4c97ff',
    text: overrides.text ?? '',
    visible: overrides.visible ?? true,
    opacity: overrides.opacity ?? 100,
    zIndex: overrides.zIndex ?? 0,
    locked: false,
    props: overrides.props || {}
});

/** 捕获 startHats 调用的假 vm */
const makeVm = () => {
    const calls = [];
    return {
        calls,
        runtime: {
            startHats: (opcode, fields) => calls.push({opcode, fields})
        }
    };
};

/* ------------------------------------------------------------------ */
/* 信号中心                                                             */
/* ------------------------------------------------------------------ */

test('emitNodeSignal 触发 floorwarp2d_whenNodeSignal hat，带上节点名与信号名', () => {
    const vm = makeVm();
    emitNodeSignal(vm, makeNode({name: '开始按钮'}), 'pressed');
    assert.equal(vm.calls.length, 1);
    assert.equal(vm.calls[0].opcode, 'floorwarp2d_whenNodeSignal');
    assert.deepEqual(vm.calls[0].fields, {NODE: '开始按钮', SIGNAL: 'pressed'});
});

test('emitNodeSignal 对空节点或空信号不触发', () => {
    const vm = makeVm();
    emitNodeSignal(vm, null, 'pressed');
    emitNodeSignal(vm, makeNode(), '');
    assert.equal(vm.calls.length, 0);
});

test('emitGlobalSignal 触发 floorwarp2d_whenSignal', () => {
    const vm = makeVm();
    emitGlobalSignal(vm, 'level_start');
    assert.equal(vm.calls[0].opcode, 'floorwarp2d_whenSignal');
    assert.deepEqual(vm.calls[0].fields, {SIGNAL: 'level_start'});
});

/* ------------------------------------------------------------------ */
/* Timer                                                                */
/* ------------------------------------------------------------------ */

test('Timer autostart 到点发 timeout 信号（oneShot 后停止）', () => {
    const timer = makeNode({id: 't1', kind: 'timer', props: {waitTime: 1, autostart: true, oneShot: true}});
    const state = new Map();
    const fired = [];
    updateTimers([timer], state, 0.5, (node, signal) => fired.push(signal));
    assert.equal(fired.length, 0);
    updateTimers([timer], state, 0.6, (node, signal) => fired.push(signal));
    assert.equal(fired.length, 1);
    assert.equal(fired[0], 'timeout');
    // oneShot：再次推进不再触发
    updateTimers([timer], state, 2, (node, signal) => fired.push(signal));
    assert.equal(fired.length, 1);
});

test('Timer 循环模式（非 oneShot）按周期重复触发', () => {
    const timer = makeNode({id: 't2', kind: 'timer', props: {waitTime: 1, autostart: true, oneShot: false}});
    const state = new Map();
    const fired = [];
    updateTimers([timer], state, 2.5, (node, signal) => fired.push(signal));
    assert.equal(fired.length, 2);
});

test('Timer 非 autostart 不触发，updateTimers 清理已删除节点的状态', () => {
    const timer = makeNode({id: 't3', kind: 'timer', props: {waitTime: 1, autostart: false}});
    const state = new Map();
    const fired = [];
    updateTimers([timer], state, 5, (node, signal) => fired.push(signal));
    assert.equal(fired.length, 0);
    updateTimers([], state, 0.01, () => {});
    assert.equal(state.size, 0);
});

/* ------------------------------------------------------------------ */
/* Area2D 进出检测                                                       */
/* ------------------------------------------------------------------ */

test('boundsOverlap 与 getNodeBounds 的边界语义', () => {
    const node = makeNode({x: 0, y: 0, width: 100, height: 50});
    const b = getNodeBounds(node, {x: 0, y: 0});
    assert.deepEqual(b, {left: -50, right: 50, top: 25, bottom: -25});
    assert.ok(boundsOverlap(b, {left: 0, right: 10, top: 10, bottom: 0}));
    assert.ok(!boundsOverlap(b, {left: 60, right: 70, top: 10, bottom: 0}));
    // 仅贴边不算相交
    assert.ok(!boundsOverlap(b, {left: 50, right: 70, top: 10, bottom: 0}));
});

const makeAreaRow = (node, world) => ({node, world, depth: 0, hasChildren: false});

test('Area2D 进入发 body_entered、离开发 body_exited，物体可识别名字', () => {
    const area = makeNode({id: 'a1', name: '危险区', kind: 'area2d', x: 0, y: 0, width: 100, height: 100});
    const hero = makeNode({id: 'n1', name: '主角', kind: 'rect', x: 30, y: 0, width: 40, height: 40});
    const state = new Map();
    const fired = [];
    const emit = (node, signal, bodyName) => fired.push({node: node.name, signal, bodyName});
    // 主角在区域内 → 进入
    updateAreas([area, hero], [makeAreaRow(area, {x: 0, y: 0}), makeAreaRow(hero, {x: 30, y: 0})], [], state, emit);
    assert.deepEqual(fired, [{node: '危险区', signal: 'body_entered', bodyName: '主角'}]);
    // 仍在区域内 → 无新信号
    updateAreas([area, hero], [makeAreaRow(area, {x: 0, y: 0}), makeAreaRow(hero, {x: 30, y: 0})], [], state, emit);
    assert.equal(fired.length, 1);
    // 主角移出 → 离开
    updateAreas([area, hero], [makeAreaRow(area, {x: 0, y: 0}), makeAreaRow(hero, {x: 300, y: 0})], [], state, emit);
    assert.equal(fired.length, 2);
    assert.equal(fired[1].signal, 'body_exited');
});

test('Area2D 检测角色：角色 bounds 进入触发信号', () => {
    const area = makeNode({id: 'a2', name: '出口', kind: 'area2d', x: 0, y: 0, width: 200, height: 200});
    const state = new Map();
    const fired = [];
    const spriteRows = [{
        id: 'sprite-1',
        name: 'Hero',
        bounds: {left: -10, right: 10, top: 10, bottom: -10}
    }];
    updateAreas([area], [makeAreaRow(area, {x: 0, y: 0})], spriteRows, state,
        (node, signal, bodyName) => fired.push({signal, bodyName}));
    assert.equal(fired.length, 1);
    assert.equal(fired[0].signal, 'body_entered');
    assert.equal(fired[0].bodyName, 'Hero');
});

/* ------------------------------------------------------------------ */
/* 属性读写                                                             */
/* ------------------------------------------------------------------ */

test('setNodeProp 数值与文本、visible 语义正确', () => {
    const node = makeNode({id: 'n1', name: '标题', kind: 'label', props: {fontSize: 20}});
    // label 的 fontSize 存在 props 里：x/y 等在节点上
    const next = setNodeProp([node], '标题', 'x', 120.456);
    assert.equal(next[0].x, 120.46);
    const next2 = setNodeProp(next, '标题', 'text', '你好');
    assert.equal(next2[0].text, '你好');
    const next3 = setNodeProp(next2, '标题', 'visible', 0);
    assert.equal(next3[0].visible, false);
    const next4 = setNodeProp(next3, '标题', 'visible', 'true');
    assert.equal(next4[0].visible, true);
    // 不透明度夹紧到 0-100
    const next5 = setNodeProp(next4, '标题', 'opacity', 999);
    assert.equal(next5[0].opacity, 100);
    // 不存在的节点 / 属性返回原数组
    const arr = [node];
    assert.equal(setNodeProp(arr, '不存在', 'x', 1), arr);
    assert.equal(setNodeProp(arr, '标题', '不存在的属性', 1), arr);
});

test('getNodeProp 返回数值或字符串，visible 用 true/false', () => {
    const node = makeNode({id: 'n1', name: '进度', kind: 'progress', x: 10, props: {value: 60, max: 100}});
    assert.equal(getNodeProp([node], '进度', 'x'), 10);
    assert.equal(getNodeProp([node], '进度', 'value'), 60);
    assert.equal(getNodeProp([node], '进度', 'visible'), 'true');
    assert.equal(getNodeProp([node], '进度', 'text'), '');
    assert.equal(getNodeProp([node], '进度', '不存在'), '');
    assert.equal(getNodeProp([node], '不存在', 'x'), '');
});

/* ------------------------------------------------------------------ */
/* 创建 / 删除                                                          */
/* ------------------------------------------------------------------ */

test('createRuntimeNode 用正确的默认尺寸与自动命名', () => {
    const nodes = [makeNode({name: '已有'})];
    const next = createRuntimeNode(nodes, 'button', '开始', 10, -20);
    assert.equal(next.length, 2);
    const created = next[1];
    assert.equal(created.name, '开始');
    assert.equal(created.kind, 'button');
    assert.equal(created.text, '按钮');
    assert.equal(created.width, 96);
    assert.equal(created.height, 36);
    assert.equal(created.x, 10);
    assert.equal(created.y, -20);
    // 名字为空时自动命名
    const next2 = createRuntimeNode(next, 'rect', '', 0, 0);
    assert.equal(next2[2].name, '颜色块 3');
});

test('removeRuntimeNode 连后代一起删除', () => {
    const root = makeNode({id: 'r', name: '根'});
    const child = makeNode({id: 'c', name: '子', parent: 'r'});
    const grand = makeNode({id: 'g', name: '孙', parent: 'c'});
    const other = makeNode({id: 'o', name: '无关'});
    const next = removeRuntimeNode([root, child, grand, other], '根');
    assert.deepEqual(next.map(node => node.id), ['o']);
    // 删除不存在的节点原样返回
    const arr = [root];
    assert.equal(removeRuntimeNode(arr, '没有'), arr);
});

/* ------------------------------------------------------------------ */
/* 命中检测                                                             */
/* ------------------------------------------------------------------ */

test('hitTestNodes 从上层往下找第一个命中的可见节点', () => {
    const bottom = makeNode({id: 'b', name: '底', x: 0, y: 0, width: 100, height: 100});
    const top = makeNode({id: 't', name: '顶', x: 0, y: 0, width: 50, height: 50});
    const rows = [makeAreaRow(bottom, {x: 0, y: 0}), makeAreaRow(top, {x: 0, y: 0})];
    // 顶部节点先命中
    assert.equal(hitTestNodes(rows, 0, 0).node.id, 't');
    // 超出顶部节点但仍在底部节点内
    assert.equal(hitTestNodes(rows, 40, 40).node.id, 'b');
    // 完全超出
    assert.equal(hitTestNodes(rows, 200, 200), null);
    // 隐藏节点不参与命中
    const hiddenTop = makeNode({id: 'h', name: '隐藏', visible: false, width: 50, height: 50});
    assert.equal(hitTestNodes([makeAreaRow(hiddenTop, {x: 0, y: 0})], 0, 0), null);
    // 逻辑节点（area2d/timer 等）运行时不参与命中
    const area = makeNode({id: 'a', name: '区域', kind: 'area2d', width: 100, height: 100});
    assert.equal(hitTestNodes([makeAreaRow(area, {x: 0, y: 0})], 0, 0), null);
});

test('isRuntimeInvisibleKind 分类正确', () => {
    assert.ok(isRuntimeInvisibleKind('timer'));
    assert.ok(isRuntimeInvisibleKind('area2d'));
    assert.ok(isRuntimeInvisibleKind('camera2d'));
    assert.ok(!isRuntimeInvisibleKind('button'));
    assert.ok(!isRuntimeInvisibleKind('label'));
});

/* ------------------------------------------------------------------ */
/* 绘制（Node 下用最小 ctx stub 验证不抛错、按序调用）                     */
/* ------------------------------------------------------------------ */

const makeCtxStub = () => {
    const ops = [];
    const stub = {};
    [
        'save', 'restore', 'translate', 'rotate', 'scale', 'beginPath', 'closePath',
        'moveTo', 'lineTo', 'arc', 'fill', 'stroke', 'rect', 'roundRect', 'clearRect',
        'fillText', 'strokeText', 'setTransform'
    ].forEach(name => {
        stub[name] = (...args) => ops.push([name, ...args]);
    });
    stub.createLinearGradient = () => ({addColorStop: () => {}});
    stub.createRadialGradient = () => ({addColorStop: () => {}});
    Object.defineProperty(stub, 'canvas', {value: {width: 480, height: 360}});
    stub._ops = ops;
    return stub;
};

test('drawFrame 只画视觉节点、跳过隐藏与不可见逻辑节点，不抛错', () => {
    const ctx = makeCtxStub();
    const rows = [
        makeAreaRow(makeNode({id: 'v', name: '色块', kind: 'rect'}), {x: 0, y: 0}),
        makeAreaRow(makeNode({id: 't', name: '计时', kind: 'timer'}), {x: 0, y: 0}),
        makeAreaRow(makeNode({id: 'h', name: '隐藏块', kind: 'circle', visible: false}), {x: 0, y: 0})
    ];
    drawFrame(ctx, rows, {width: 480, height: 360, time: 0});
    // rect 的 fill 产生绘制操作；timer 与隐藏节点没有 fill
    const fills = ctx._ops.filter(op => op[0] === 'fill');
    assert.equal(fills.length, 1);
});

test('drawFrame 带相机时先做视口变换', () => {
    const ctx = makeCtxStub();
    const rows = [makeAreaRow(makeNode({id: 'v', name: '色块', kind: 'rect'}), {x: 100, y: 50})];
    drawFrame(ctx, rows, {camera: {x: 100, y: 50, zoom: 2}, time: 0});
    const transforms = ctx._ops.filter(op => op[0] === 'translate' || op[0] === 'scale');
    // 视口 3 步 + 节点自身中心定位 1 步
    assert.equal(transforms.length, 4);
    assert.deepEqual(transforms[0], ['translate', 240, 180]);
    assert.deepEqual(transforms[1], ['scale', 2, 2]);
    assert.deepEqual(transforms[2], ['translate', -100, 50]);
});
