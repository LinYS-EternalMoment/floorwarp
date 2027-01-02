import {test} from 'node:test';
import assert from 'node:assert/strict';
import VM from 'scratch-vm';

import {
    ACTIONS,
    buildExtensionMenu,
    buildGreenFlagMenu,
    buildSuperMenu,
    classifyContext,
    clearCompileErrors,
    findExtensionId,
    isGreenFlagZone,
    isNativeMenuZone,
    readErrors,
    recordCompileError,
    registerSuperMenuHandlers,
    getSuperMenuHandlers
} from '../src/floorwarp/super-menu/core.js';
import {
    askSonar,
    attachErrorTracker,
    compileMachine,
    getExtensionExamples,
    getExtensionMeta,
    getExtensionSource,
    listMachineVersions,
    rerunMachine,
    runMachine,
    runVersion,
    selectiveCompile,
    setBundledExtensionSource,
    softCompile,
    switchVersion,
    uninstallExtension
} from '../src/floorwarp/super-menu/engine.js';
import Sprite from 'scratch-vm/src/sprites/sprite.js';
import RenderedTarget from 'scratch-vm/src/sprites/rendered-target.js';

/* ------------------------------------------------------------------ */
/* 测试脚手架                                                           */
/* ------------------------------------------------------------------ */

const makeStorage = () => {
    const map = new Map();
    return {
        getItem: key => (map.has(key) ? map.get(key) : null),
        setItem: (key, value) => map.set(key, String(value)),
        removeItem: key => map.delete(key),
        clear: () => map.clear()
    };
};

const installWindow = () => {
    const store = makeStorage();
    const events = [];
    globalThis.window = {
        localStorage: store,
        dispatchEvent: event => {
            events.push(event);
            return true;
        },
        CustomEvent: class CustomEvent {
            constructor (type, options = {}) {
                this.type = type;
                this.detail = options.detail;
            }
        }
    };
    return {store, events};
};

/** 极简 DOM 节点：支持 closest / classList / getAttribute / textContent */
const makeNode = (options = {}) => {
    const attrs = options.attrs || {};
    const classes = String(options.className || '').split(/\s+/).filter(Boolean);
    const node = {
        nodeType: 1,
        textContent: options.text || '',
        parentElement: options.parentElement || null,
        getAttribute: name => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
        closest (selector) {
            let el = this;
            while (el) {
                const sels = selector.split(',').map(s => s.trim());
                for (const sel of sels) {
                    const attrMatch = sel.match(/^([a-zA-Z0-9-]*)?\[([^\]=]+)(?:=[^\]]+)?\]$/);
                    if (sel.startsWith('.')) {
                        const cls = sel.slice(1);
                        if ((el.className || '').split(/\s+/).includes(cls)) return el;
                    } else if (attrMatch) {
                        if ((!attrMatch[1] || el.tag === attrMatch[1]) && el.getAttribute(attrMatch[2]) !== null) return el;
                    } else if (el.tag === sel) {
                        return el;
                    }
                }
                el = el.parentElement;
            }
            return null;
        }
    };
    node.className = classes.join(' ');
    node.tag = options.tag || 'div';
    return node;
};

const chain = (...nodes) => {
    nodes.forEach((node, i) => {
        if (i + 1 < nodes.length) node.parentElement = nodes[i + 1];
    });
    return nodes[0];
};

const makeVm = () => {
    const vm = new VM();
    const sprite = new Sprite(null, vm.runtime);
    const stage = new RenderedTarget(sprite, vm.runtime);
    vm.runtime.addTarget(stage);
    const calls = [];
    vm.start = () => calls.push('start');
    vm.greenFlag = () => calls.push('greenFlag');
    vm.stopAll = () => calls.push('stopAll');
    vm.loadProject = json => {
        calls.push('loadProject');
        vm._lastLoaded = json;
        return Promise.resolve();
    };
    vm.toJSON = () => JSON.stringify({targets: [{name: 'Stage', calls: calls.length}]});
    return {vm, stage, calls};
};

const addScript = (stage, topId, secondId) => {
    stage.blocks._blocks[topId] = {
        opcode: 'event_whenflagclicked',
        next: secondId,
        parent: null,
        inputs: {},
        fields: {},
        shadow: false,
        topLevel: true,
        x: 0,
        y: 0
    };
    stage.blocks._blocks[secondId] = {
        opcode: 'motion_movesteps',
        next: null,
        parent: topId,
        inputs: {STEPS: [1, [4, '10']]},
        fields: {},
        shadow: false,
        topLevel: false
    };
};

/* ------------------------------------------------------------------ */
/* 1. 区域识别与原生菜单排除                                             */
/* ------------------------------------------------------------------ */

test('输入框、代码编辑器与 Blockly 积木保留原生右键菜单', () => {
    assert.equal(isNativeMenuZone(makeNode({tag: 'input'})), true);
    assert.equal(isNativeMenuZone(makeNode({tag: 'textarea'})), true);
    assert.equal(isNativeMenuZone(makeNode({className: 'monaco-editor'})), true);
    assert.equal(isNativeMenuZone(makeNode({className: 'blocklyDraggable', tag: 'g'})), true);
    assert.equal(isNativeMenuZone(makeNode({className: 'stageView'})), false);
    assert.equal(isNativeMenuZone(null), false);
});

test('绿旗按钮 / 舞台绿旗浮层识别为 green-flag 区域', () => {
    const flag = makeNode({attrs: {'data-fw-green-flag': '1'}});
    assert.equal(isGreenFlagZone(flag), true);
    const child = makeNode({className: 'some-icon', parentElement: flag});
    assert.equal(classifyContext(child).zone, 'green-flag');
    assert.equal(classifyContext(makeNode({className: 'greenFlagOverlayWrapper'})).zone, 'green-flag');
    assert.equal(classifyContext(makeNode({attrs: {title: '运行项目（空格）'}})).zone, 'green-flag');
});

test('扩展分类与扩展卡片识别为 extension 区域', () => {
    const vm = {
        runtime: {_blockInfo: [{id: 'fwmath', name: '数学扩展', blocks: [{}]}]},
        extensionManager: {isExtensionLoaded: id => id === 'fwmath'}
    };
    const card = makeNode({attrs: {'data-fw-extension-id': 'fwmath'}});
    assert.equal(classifyContext(card, vm).zone, 'extension');
    assert.equal(classifyContext(card, vm).extensionId, 'fwmath');

    const category = makeNode({attrs: {id: 'fwmath'}, className: 'blocklyTreeRow'});
    assert.equal(findExtensionId(category, vm), 'fwmath');

    const byText = makeNode({className: 'blocklyTreeRow', text: '数学扩展'});
    assert.equal(findExtensionId(byText, vm), 'fwmath');
});

test('链接与通用区域分类', () => {
    assert.equal(classifyContext(makeNode({tag: 'a', attrs: {href: 'https://example.com'}})).zone, 'link');
    assert.equal(classifyContext(makeNode({className: 'stageView'})).zone, 'stage');
    assert.equal(classifyContext(makeNode({className: 'godotRight'})).zone, 'global');
});

/* ------------------------------------------------------------------ */
/* 2. 菜单内容                                                          */
/* ------------------------------------------------------------------ */

test('绿旗菜单包含用户要求的全部 9 项及版本子菜单', () => {
    const menu = buildGreenFlagMenu({
        versions: [{id: 'v1', name: '版本 1', time: '12:00:00'}],
        errors: [{targetId: 't', topBlockId: 'b'}]
    });
    const labels = menu.map(item => item.label);
    for (const label of [
        '编译', '运行', '编译运行', '重新编译', '重新运行',
        '切换到某个版本的机器码', '某个版本的机器码重新运行',
        '软编译', '选择编译'
    ]) {
        assert.ok(labels.includes(label), `缺少绿旗菜单项：${label}`);
    }
    const switchItem = menu.find(item => item.label === '切换到某个版本的机器码');
    assert.equal(switchItem.items[0].action, ACTIONS.SWITCH_VERSION);
    assert.equal(switchItem.items[0].payload, 'v1');
    const rerunItem = menu.find(item => item.label === '某个版本的机器码重新运行');
    assert.equal(rerunItem.items[0].action, ACTIONS.RUN_VERSION);
    const soft = menu.find(item => item.label === '软编译');
    assert.equal(soft.action, ACTIONS.SOFT_COMPILE);
    assert.match(soft.title, /立即删除/);
    const selective = menu.find(item => item.label === '选择编译');
    assert.equal(selective.disabled, false);
    assert.match(selective.title, /之前报错/);
});

test('没有报错记录时选择编译禁用；版本为空时子菜单给出提示', () => {
    const menu = buildGreenFlagMenu({versions: [], errors: []});
    assert.equal(menu.find(item => item.label === '选择编译').disabled, true);
    assert.equal(menu.find(item => item.label === '切换到某个版本的机器码').items[0].disabled, true);
});

test('扩展菜单包含卸载、源代码、事例、问 Soner', () => {
    const menu = buildExtensionMenu({extensionId: 'fwmath', isLoaded: true});
    const labels = menu.map(item => item.label);
    for (const label of ['卸载扩展', '查看扩展源代码', '查看事例', '问 Soner']) {
        assert.ok(labels.includes(label), `缺少扩展菜单项：${label}`);
    }
    assert.equal(menu.find(item => item.label === '卸载扩展').action, ACTIONS.EXT_UNINSTALL);
    assert.equal(menu.find(item => item.label === '问 Soner').action, ACTIONS.EXT_ASK_SONAR);
});

test('buildSuperMenu 按区域分发且通用菜单带超级工具', () => {
    const general = buildSuperMenu({zone: 'global'}, {errors: []});
    assert.ok(general.some(item => item.label === '扩展中心…'));
    assert.ok(general.some(item => item.label === '导出单文件 HTML'));
    const stage = buildSuperMenu({zone: 'stage'}, {errors: []});
    assert.ok(stage.some(item => item.label === '放大舞台'));
});

test('外壳能力注册与取消', () => {
    const handlers = {openSonar: () => {}};
    const unregister = registerSuperMenuHandlers(handlers);
    assert.equal(getSuperMenuHandlers(), handlers);
    unregister();
    assert.equal(getSuperMenuHandlers(), null);
});

/* ------------------------------------------------------------------ */
/* 3. 编译 / 运行 / 版本 / 软编译                                        */
/* ------------------------------------------------------------------ */

test('编译生成机器码版本，软编译编译后立即删除结果', () => {
    installWindow();
    const {vm, calls} = makeVm();
    const first = compileMachine(vm);
    assert.equal(first.ok, true);
    assert.equal(listMachineVersions().length, 1);
    assert.equal(first.version.name, '版本 1');

    const soft = softCompile(vm);
    assert.equal(soft.ok, true);
    assert.equal(soft.size > 0, true);
    assert.equal(listMachineVersions().length, 1, '软编译不能留下版本');

    const again = compileMachine(vm, {force: true});
    assert.equal(again.duplicate, false);
    assert.equal(listMachineVersions().length, 2);
    assert.ok(calls.length >= 0);
});

test('运行与重新运行按序调用 VM', () => {
    const {vm, calls} = makeVm();
    assert.equal(runMachine(vm).ok, true);
    assert.deepEqual(calls, ['start', 'greenFlag']);
    calls.length = 0;
    assert.equal(rerunMachine(vm).ok, true);
    assert.deepEqual(calls, ['stopAll', 'start', 'greenFlag']);
});

test('切换版本与版本重新运行载入对应 sb3 JSON', async () => {
    installWindow();
    const {vm, calls} = makeVm();
    const saved = compileMachine(vm);
    calls.length = 0;

    const switched = await switchVersion(vm, saved.version.id);
    assert.equal(switched.ok, true);
    assert.equal(switched.version.id, saved.version.id);
    assert.equal(vm._lastLoaded, saved.version.json);
    assert.deepEqual(calls, ['stopAll', 'loadProject']);

    calls.length = 0;
    const ran = await runVersion(vm, saved.version.id);
    assert.equal(ran.ok, true);
    assert.deepEqual(calls, ['stopAll', 'loadProject', 'start', 'greenFlag']);
});

/* ------------------------------------------------------------------ */
/* 4. 报错记录与选择编译                                                 */
/* ------------------------------------------------------------------ */

test('报错记录按 targetId + topBlockId 去重并可读可清', () => {
    installWindow();
    clearCompileErrors();
    recordCompileError({targetId: 't1', topBlockId: 'b1', message: '第一次'});
    recordCompileError({targetId: 't1', topBlockId: 'b1', message: '第二次'});
    assert.equal(readErrors().length, 1);
    assert.equal(readErrors()[0].message, '第二次');
    clearCompileErrors();
    assert.equal(readErrors().length, 0);
});

test('COMPILE_ERROR 事件能反查到出错脚本并写入报错记录', () => {
    installWindow();
    clearCompileErrors();
    const {vm, stage} = makeVm();
    addScript(stage, 'b-ok', 'b-ok-2');
    const detach = attachErrorTracker(vm);
    const fakeError = new Error('boom');
    stage.blocks.cacheCompileError('b-ok', fakeError);
    vm.runtime.emitCompileError(stage, fakeError);
    assert.equal(readErrors().length, 1);
    assert.equal(readErrors()[0].topBlockId, 'b-ok');
    detach();
});

test('选择编译只触碰之前报错的脚本，其他脚本缓存保持原样', () => {
    installWindow();
    clearCompileErrors();
    const {vm, stage} = makeVm();
    addScript(stage, 'b-err', 'b-err-2');
    addScript(stage, 'b-other', 'b-other-2');

    // 预先给两个脚本都写入成功缓存，模拟「其他地方已编译」
    stage.blocks.cacheCompileResult('b-err', {success: true});
    stage.blocks.cacheCompileResult('b-other', {success: true});
    recordCompileError({targetId: stage.id, topBlockId: 'b-err', message: '之前报错'});

    const res = selectiveCompile(vm, readErrors());
    assert.equal(res.total, 1);
    assert.equal(res.compiled, 1);
    assert.equal(res.failed, 0);
    assert.equal(stage.blocks.getCachedCompileResult('b-other').success, true, '未报错脚本不应重新编译');
    assert.equal(stage.blocks.getCachedCompileResult('b-err').success, true);
});

/* ------------------------------------------------------------------ */
/* 5. 扩展：源码 / 事例 / 问 Soner / 卸载                                 */
/* ------------------------------------------------------------------ */

test('内置扩展能读到源码与事例', () => {
    installWindow();
    const {vm} = makeVm();
    vm.extensionManager.addBuiltinExtension('fwmath', class FwMathStub {
        getInfo () {
            return {
                id: 'fwmath',
                name: '数学扩展',
                blocks: [{
                    opcode: 'add',
                    text: '计算 [A] + [B]',
                    arguments: {A: {type: 'number'}, B: {type: 'number'}}
                }]
            };
        }
    });
    vm.extensionManager.loadExtensionIdSync('fwmath');
    const meta = getExtensionMeta(vm, 'fwmath');
    assert.equal(meta.loaded, true);
    assert.equal(meta.name, '数学扩展');

    const examples = getExtensionExamples(vm, 'fwmath');
    assert.equal(examples.ok, true);
    assert.ok(examples.text.includes('计算 10 + 10'));

    setBundledExtensionSource('fwmath', 'class FwMath { getInfo () { return {id: "fwmath"}; } }');
    const source = getExtensionSource(vm, 'fwmath');
    assert.equal(source.ok, true);
    assert.equal(source.kind, 'builtin');
    assert.ok(source.code.includes('class FwMath'));
});

test('问 Soner 写入待提问并派发事件', () => {
    const {events} = installWindow();
    const res = askSonar('请解释 fwmath 扩展');
    assert.equal(res.ok, true);
    assert.equal(window.__fwSonarPendingAsk, '请解释 fwmath 扩展');
    assert.ok(events.some(event => event.type === 'fw:sonar-pending'));
    assert.ok(events.some(event => event.type === 'fw:ask-sonar'));
});

test('卸载扩展移除积木实例、分类与原语', () => {
    installWindow();
    const {vm, stage} = makeVm();
    vm.extensionManager.addBuiltinExtension('fwmath', class FwMathStub {
        getInfo () {
            return {
                id: 'fwmath',
                name: '数学扩展',
                blocks: [{opcode: 'test', text: '测试 [A]', arguments: {A: {type: 'number'}}}]
            };
        }
    });
    vm.extensionManager.loadExtensionIdSync('fwmath');
    stage.blocks._blocks.ext1 = {opcode: 'fwmath_test', next: null, parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true};
    stage.blocks._blocks.keep1 = {opcode: 'event_whenflagclicked', next: null, parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true};

    const res = uninstallExtension(vm, 'fwmath');
    assert.equal(res.ok, true);
    assert.equal(res.removedBlocks, 1);
    assert.equal(vm.extensionManager.isExtensionLoaded('fwmath'), false);
    assert.equal(Boolean(stage.blocks.getBlock('ext1')), false);
    assert.equal(stage.blocks.getBlock('keep1').opcode, 'event_whenflagclicked');
    assert.equal(vm.runtime._blockInfo.some(info => info.id === 'fwmath'), false);
    assert.equal(vm.runtime._primitives.fwmath_test, undefined);
});
