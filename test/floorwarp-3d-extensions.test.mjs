import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import VM from 'scratch-vm';
import Sprite from 'scratch-vm/src/sprites/sprite.js';
import RenderedTarget from 'scratch-vm/src/sprites/rendered-target.js';

import {registerBuiltinExtensions} from '../src/floorwarp/extensions/register.js';
import {FLOORWARP_CATALOG} from '../src/floorwarp/extensions/catalog.js';
import {getEffectiveWorld} from '../src/floorwarp/engine.js';

import FwSkybox, {PRESETS as SKY_PRESETS, applyPreset, applyTimeOfDay} from '../src/floorwarp/extensions/3d/skybox/index.js';
import FwTerrain, {generateHeightMap, sampleHeight, buildTerrainObject} from '../src/floorwarp/extensions/3d/terrain/index.js';
import FwSpatialAudio, {PRESETS as AUDIO_PRESETS, distanceToListener, getAudioState, playTone3D} from '../src/floorwarp/extensions/3d/audio/index.js';
import Fw3DTemplates, {TEMPLATE_RECIPES} from '../src/floorwarp/extensions/3d/templates/index.js';
import Fw3DFX, {burstAtPosition, shakeCamera} from '../src/floorwarp/extensions/3d/fx/index.js';
import Fw3DMath, {vec3Dot, vec3Cross, raySphere, rayAABB, findPath3D} from '../src/floorwarp/extensions/3d/math/index.js';
import Fw3DLighting, {LIGHT_PRESETS} from '../src/floorwarp/extensions/3d/lighting/index.js';
import Fw3DAnimation, {ease, stepTweens} from '../src/floorwarp/extensions/3d/animation/index.js';

const NEW_IDS = [
    'fwSkybox', 'fwTerrain', 'fwSpatialAudio', 'fw3DTemplates',
    'fw3DFX', 'fw3DMath', 'fw3DLighting', 'fw3DAnimation'
];
const CLASSES = [FwSkybox, FwTerrain, FwSpatialAudio, Fw3DTemplates, Fw3DFX, Fw3DMath, Fw3DLighting, Fw3DAnimation];

const makeVm = () => {
    const vm = new VM();
    const target = new RenderedTarget(new Sprite(null, vm.runtime), vm.runtime);
    target.sprite.name = '3D 角色 1';
    vm.runtime.addTarget(target);
    vm.setEditingTarget(target.id);
    globalThis.__fwVm = vm;
    globalThis.FloorWarp3D = {vm, engine: {getEffectiveWorld, setWorldValues: null}};
    return {vm, target};
};

test('8 个 3D 扩展全部注册进 registerBuiltinExtensions 并出现在目录中', () => {
    const calls = [];
    const fakeVm = {
        extensionManager: {addBuiltinExtension: (id, cls) => calls.push([id, cls])},
        runtime: {}
    };
    registerBuiltinExtensions(fakeVm);
    NEW_IDS.forEach(id => {
        assert.ok(calls.some(([regId]) => regId === id), `未注册 ${id}`);
        assert.ok(FLOORWARP_CATALOG.some(item => item.id === id && item.group === '3D 主题'), `目录缺少 ${id}`);
    });
    let blockCount = 0;
    CLASSES.forEach((Ctor, i) => {
        const info = new Ctor().getInfo();
        assert.equal(info.id, NEW_IDS[i]);
        assert.ok(info.blocks.length > 0);
        blockCount += info.blocks.filter(b => typeof b === 'object').length;
    });
    assert.ok(blockCount >= 70, `新增 3D 积木过少：${blockCount}`);
});

test('核心 floorwarp3d 扩展新增 10 个 3D 积木', () => {
    const require = createRequire(import.meta.url);
    const FloorWarp3DExtension = require('../vendor/scratch-vm/src/extensions/floorwarp3d/index.js');
    const info = new FloorWarp3DExtension().getInfo();
    const opcodes = info.blocks.filter(b => typeof b === 'object').map(b => b.opcode);
    for (const op of [
        'getColor3D', 'getGround3D', 'getFacing3D', 'getVelocity3D', 'snapToGround3D',
        'setMaterialMode3D', 'getMaterialMode3D', 'setPostPreset3D', 'getMonitorStats3D'
    ]) {
        assert.ok(opcodes.includes(op), `缺少核心 3D 积木 ${op}`);
    }
});

test('3D 天空盒：预设与昼夜会自动写入世界参数', () => {
    const {vm} = makeVm();
    applyPreset('sunset');
    let world = getEffectiveWorld(vm);
    assert.equal(world.skyTop, SKY_PRESETS.sunset.top);
    assert.equal(world.fog, true);
    applyTimeOfDay(12);
    world = getEffectiveWorld(vm);
    assert.ok(world.sunIntensity > 2);
    assert.equal(world.skyTop, '#3b82f6');
    const ext = new FwSkybox();
    ext.setGradient({TOP: '#112233', BOTTOM: '#445566'});
    world = getEffectiveWorld(vm);
    assert.equal(world.skyTop, '#112233');
    assert.equal(world.skyBottom, '#445566');
});

test('3D 地形：高度图可复现、不同模式有差异、网格顶点数正确', () => {
    const a = generateHeightMap({mode: 'hills', size: 8, height: 2, seed: 7});
    const b = generateHeightMap({mode: 'hills', size: 8, height: 2, seed: 7});
    assert.deepEqual(a.heights, b.heights);
    assert.equal(a.heights.length, 81);
    const flat = generateHeightMap({mode: 'flat', size: 8, height: 2, seed: 7});
    assert.ok(flat.heights.every(v => v === 0));
    const mountain = generateHeightMap({mode: 'mountain', size: 8, height: 3, seed: 7});
    assert.notDeepEqual(mountain.heights, a.heights);
    assert.equal(typeof sampleHeight(a, 0.3, -0.4), 'number');
    const obj = buildTerrainObject(a, '#4ade80');
    assert.equal(obj.vertices.length, 81);
    assert.equal(obj.faces.length, 64);
    assert.equal(obj.color, '#4ade80');
});

test('3D 空间音效：距离衰减与预设表', () => {
    const {vm} = makeVm();
    const state = getAudioState(vm);
    state.listener = [0, 0, 0];
    assert.equal(distanceToListener(vm, 3, 4, 0), 5);
    assert.equal(playTone3D(vm, {x: 100, y: 0, z: 0, freq: 440}), 0.08);
    assert.ok('coin' in AUDIO_PRESETS && 'explosion' in AUDIO_PRESETS);
});

test('3D 模板库：6 套模板均含角色与世界设置', () => {
    const ext = new Fw3DTemplates();
    assert.equal(ext.templateCount(), 6);
    Object.keys(TEMPLATE_RECIPES).forEach(key => {
        const recipe = TEMPLATE_RECIPES[key];
        assert.ok(recipe.objects.length >= 3, `${key} 物体太少`);
        assert.ok(recipe.world && typeof recipe.world === 'object');
    });
});

test('3D 粒子与特效：爆发数量受预算与上限约束，震动写入运行时覆盖', () => {
    const {vm} = makeVm();
    const n = burstAtPosition(vm, 1, 2, 3, 25, '#ff0000', 4, 1);
    assert.equal(n, 25);
    assert.equal(vm.fwParticles.length, 25);
    assert.equal(vm.fwParticles[0].x, 1);
    assert.equal(burstAtPosition(vm, 0, 0, 0, 999, '#fff', 1, 1), 120);
    shakeCamera(vm, 0.4, 0.5);
    assert.equal(vm.fwWorldRuntime.cameraShake.intensity, 0.4);
});

test('3D 数学与寻路：点叉积、射线与 A* 路径', () => {
    assert.equal(vec3Dot([1, 2, 3], [4, 5, 6]), 32);
    assert.deepEqual(vec3Cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
    assert.equal(raySphere([0, 0, 0], [1, 0, 0], [5, 0, 0], 1), 4);
    assert.equal(raySphere([0, 0, 0], [1, 0, 0], [5, 3, 0], 1), -1);
    assert.equal(rayAABB([0, 0, 0], [1, 0, 0], [2, -1, -1], [4, 1, 1]), 2);
    assert.equal(rayAABB([0, 0, 0], [1, 0, 0], [2, 5, -1], [4, 7, 1]), -1);
    const path = findPath3D([0, 0], [3, 0], '1,0; 1,1; 1,-1');
    assert.ok(path.includes('3,0'), '应绕开障碍到达终点');
    assert.ok(!path.includes('1,0'), '不应穿过障碍');
    assert.equal(new Fw3DMath().dot({AX: 1, AY: 2, AZ: 3, BX: 4, BY: 5, BZ: 6}), 32);
});

test('3D 灯光：预设与点光源增删', () => {
    makeVm();
    const ext = new Fw3DLighting();
    assert.equal(ext.applyPreset({PRESET: 'neon'}), '赛博霓虹');
    assert.equal(ext.lightCount(), 2);
    assert.equal(ext.addPointLight({X: 1, Y: 2, Z: 3, COLOR: '#ff0000', INTENSITY: 2}), 3);
    ext.removeLight({INDEX: 1});
    assert.equal(ext.lightCount(), 2);
    assert.ok('stage' in LIGHT_PRESETS);
});

test('3D 动画与补间：缓动曲线与补间步进', () => {
    assert.equal(ease('linear', 0.5), 0.5);
    assert.ok(ease('easeIn', 0.5) < 0.5);
    assert.ok(ease('easeOut', 0.5) > 0.5);
    assert.equal(ease('bounce', 1), 1);

    const {vm, target} = makeVm();
    target.sprite.fw3d = {models: [{objects: [{color: '#ffffff'}]}]};
    vm.fw3DTweens = [{
        target, kind: 'position', easing: 'linear', duration: 1, elapsed: 0,
        from: [0, 0, 0], to: [4, 0, 0]
    }];
    assert.equal(stepTweens(vm, 0.5), 1);
    assert.equal(Math.round(target.x / 60 * 10) / 10, 2);
    assert.equal(stepTweens(vm, 0.5), 0);
    assert.equal(Math.round(target.x / 60 * 10) / 10, 4);
});
