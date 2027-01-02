import {test} from 'node:test';
import assert from 'node:assert/strict';
import VM from 'scratch-vm';
import Sprite from 'scratch-vm/src/sprites/sprite.js';
import RenderedTarget from 'scratch-vm/src/sprites/rendered-target.js';

import {PACK_SPECS, PACK_CATALOG, PACK_GROUPS, PACK_SOURCE_BY_ID, registerPackExtensions} from '../src/floorwarp/extensions/3d-pack/index.js';
import createExtension from '../src/floorwarp/extensions/3d-pack/factory.js';
import {registerBuiltinExtensions} from '../src/floorwarp/extensions/register.js';
import {FLOORWARP_CATALOG} from '../src/floorwarp/extensions/catalog.js';

const makeVm = () => {
    const vm = new VM();
    const target = new RenderedTarget(new Sprite(null, vm.runtime), vm.runtime);
    target.sprite.name = '3D 角色 1';
    target.sprite.fw3d = {models: [{objects: [{shape: 'cube', color: '#ffffff'}]}], state: {x: 0, y: 0, z: 0}};
    vm.runtime.addTarget(target);
    vm.setEditingTarget(target.id);
    globalThis.__fwVm = vm;
    return {vm, target};
};

test('扩展包包含 100 个唯一 3D 扩展、10 个主题与 300+ 积木', () => {
    assert.equal(PACK_SPECS.length, 100);
    assert.equal(new Set(PACK_SPECS.map(s => s.id)).size, 100);
    assert.equal(PACK_GROUPS.length, 10);
    PACK_GROUPS.forEach(group => {
        assert.equal(PACK_SPECS.filter(s => s.group === group).length, 10, `${group} 应有 10 个扩展`);
    });
    let blocks = 0;
    PACK_SPECS.forEach(spec => {
        const info = new (createExtension(spec))().getInfo();
        assert.equal(info.id, spec.id);
        assert.ok(info.name);
        assert.ok(info.blocks.length >= 3, `${spec.id} 至少 3 块`);
        assert.ok(info.color1 && info.menuIconURI);
        blocks += info.blocks.length;
    });
    assert.ok(blocks >= 300, `积木数 ${blocks}`);
});

test('100 个扩展全部注册进 VM 并可加载', () => {
    const {vm} = makeVm();
    registerBuiltinExtensions(vm);
    PACK_SPECS.forEach(spec => {
        assert.doesNotThrow(() => vm.extensionManager.loadExtensionIdSync(spec.id), `加载 ${spec.id} 失败`);
        assert.equal(vm.extensionManager.isExtensionLoaded(spec.id), true, `${spec.id} 未加载`);
    });
    const ids = vm.runtime._blockInfo.map(c => c.id);
    PACK_SPECS.forEach(spec => assert.ok(ids.includes(spec.id), `积木分类缺少 ${spec.id}`));
});

test('目录与源码映射覆盖全部 100 个扩展', () => {
    assert.equal(PACK_CATALOG.length, 100);
    PACK_SPECS.forEach(spec => {
        assert.ok(FLOORWARP_CATALOG.some(item => item.id === spec.id && /^3D/.test(item.group)), `目录缺少 ${spec.id}`);
        assert.ok(PACK_SOURCE_BY_ID[spec.id], `源码映射缺少 ${spec.id}`);
    });
});

test('registerPackExtensions 幂等且可单独注册', () => {
    const calls = [];
    const fakeVm = {extensionManager: {addBuiltinExtension: (id, cls) => calls.push([id, cls])}};
    registerPackExtensions(fakeVm);
    assert.equal(calls.length, 100);
    assert.equal(new Set(calls.map(([id]) => id)).size, 100);
});

test('真实积木执行：数学/颜色/坐标/世界统计', () => {
    const {vm} = makeVm();
    registerPackExtensions(vm);
    const load = id => {
        vm.extensionManager.loadExtensionIdSync(id);
        return new (createExtension(PACK_SPECS.find(s => s.id === id)))(vm.runtime);
    };
    const vector = load('fwPackVectorMath');
    assert.equal(vector.dot({AX: 2, AY: 3, AZ: 4, BX: 5, BY: 6, BZ: 7}), 56);
    assert.equal(vector.length({X: 3, Y: 4, Z: 0}), '5.000');

    const mixer = load('fwPackColorMixer');
    assert.equal(mixer.complement({COLOR: '#ff0000'}), '#00ffff');
    assert.equal(mixer.mixTwo({A: '#000000', B: '#ffffff', K: 0.5}), '#808080');

    const coord = load('fwPackCoordConvert');
    assert.equal(coord.dist3D({X: 1, Y: 2, Z: 2}), '3.000');

    const world = load('fwPackWorldInfo');
    assert.equal(world.objectCount({}), 1);
    assert.equal(typeof world.worldStats({}), 'string');
});

test('真实积木执行：时间缩放/光照/层掩码/场景快照', () => {
    const {vm} = makeVm();
    registerPackExtensions(vm);
    const load = id => {
        vm.extensionManager.loadExtensionIdSync(id);
        return new (createExtension(PACK_SPECS.find(s => s.id === id)))(vm.runtime);
    };
    const time = load('fwPackTimelapse');
    time.setTimeScale({VALUE: 0.25});
    assert.equal(time.timeScale({}), 0.25);
    time.resumeWorld({});
    assert.equal(time.timeScale({}), 1);

    const sun = load('fwPackSunLight');
    sun.setSun({X: 1, Y: 2, Z: 1, INT: 1.8});
    assert.equal(Math.round(sun.sunIntensity({}) * 10), 18);

    const layers = load('fwPackLayerMask');
    layers.setLayer({LAYER: 3});
    assert.equal(layers.layer({}), 3);
    layers.onlyLayer({LAYER: 2});
    assert.equal(layers.mask({}), 4);

    const json = load('fwPackSceneJson');
    const snap = JSON.parse(json.snapshot({}));
    assert.equal(snap.length, 1);
    assert.equal(snap[0].name, '3D 角色 1');
});

test('真实积木执行：世界覆盖、粒子与菜单定义', () => {
    const {vm} = makeVm();
    registerPackExtensions(vm);
    const load = id => {
        vm.extensionManager.loadExtensionIdSync(id);
        return new (createExtension(PACK_SPECS.find(s => s.id === id)))(vm.runtime);
    };
    const atmo = load('fwPackAtmosphere');
    atmo.atmosphere({PRESET: 'cyber'});
    assert.equal(vm.fwWorldRuntime.skyTop, '#16082e');
    assert.equal(atmo.fogEnabled({}), true);

    const fw = load('fwPackFireworks');
    const n = fw.firework({X: 0, Y: 2, Z: 0, COLOR: '#facc15'});
    assert.equal(n, 60);
    assert.equal(fw.particleCount({}), 60);
    fw.clearParticles({});
    assert.equal(fw.particleCount({}), 0);

    const info = new (createExtension(PACK_SPECS.find(s => s.id === 'fwPackMetal')))().getInfo();
    assert.ok(info.menus.onOff);
    assert.ok(info.blocks.some(b => b.arguments && b.arguments.VALUE));
});
