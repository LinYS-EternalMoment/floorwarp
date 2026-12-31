import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    api,
    getWorldBounds,
    raycastAabb,
    raycastFromTarget,
    targetsOverlap
} from '../src/floorwarp/engine.js';
import {UNIT_PIXELS} from '../src/floorwarp/model.js';

const makeTarget = (name, x, y, z = 0, bounds = {hx: 0.5, hy: 0.5, hz: 0.5, halfY: 0.5}) => ({
    id: `target-${name}`,
    x: x * UNIT_PIXELS,
    y: y * UNIT_PIXELS,
    visible: true,
    getName () {
        return name;
    },
    sprite: {
        name,
        fw3d: {models: [{objects: []}], currentModel: 0, transform: {z, rx: 0, ry: 0, rz: 0}}
    },
    fwState: {z, rx: 0, ry: 0, rz: 0, scale3d: 100},
    _fwBounds: bounds,
    setXY (nx, ny) {
        this.x = nx;
        this.y = ny;
    }
});

const makeVm = targets => ({
    runtime: {
        targets,
        requestRedraw () {},
        getSpriteTargetByName (name) {
            return targets.find(item => item && item.sprite && item.sprite.name === name) || null;
        }
    },
    emit () {},
    requestRedraw () {}
});

test('raycastAabb returns the nearest slab intersection or null', () => {
    const center = {x: 0, y: 0, z: 0};
    const half = {x: 1, y: 1, z: 1};
    // 从左侧射向 +x：进入面在 x=-1，距离 4
    assert.equal(raycastAabb({x: -5, y: 0, z: 0}, {x: 1, y: 0, z: 0}, center, half), 4);
    // 平行的射线没有相交
    assert.equal(raycastAabb({x: -5, y: 2, z: 0}, {x: 1, y: 0, z: 0}, center, half), null);
    // 背向盒子的射线不相交
    assert.equal(raycastAabb({x: -5, y: 0, z: 0}, {x: -1, y: 0, z: 0}, center, half), null);
    // 起点在盒子内部：t=0
    assert.equal(raycastAabb({x: 0, y: 0, z: 0}, {x: 1, y: 0, z: 0}, center, half), 0);
    // 斜射：从 (-2,-2,0) 沿 (1,1,0) 归一化，先碰到 x=-1 或 y=-1
    const hit = raycastAabb(
        {x: -2, y: -2, z: 0},
        {x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0},
        center,
        half
    );
    assert.ok(Math.abs(hit - Math.SQRT2) < 1e-9);
});

test('raycastFromTarget hits the nearest other 3D sprite along the ray and ignores self', () => {
    const shooter = makeTarget('Hero', 0, 0, 0);
    const wallA = makeTarget('WallA', 2, 0, 0);
    const wallB = makeTarget('WallB', 5, 0, 0);
    const behind = makeTarget('Behind', -3, 0, 0);
    const vm = makeVm([shooter, wallA, wallB, behind]);

    const hit = raycastFromTarget(vm, shooter, 1, 0, 0, 100);
    assert.equal(hit.target, wallA);
    // 射线从 Hero 中心 0 出发，WallA 最近面在 x = 2 - 0.5 = 1.5
    assert.ok(Math.abs(hit.distance - 1.5) < 1e-9);

    // 反方向命中身后的角色
    const back = raycastFromTarget(vm, shooter, -1, 0, 0, 100);
    assert.equal(back.target, behind);
    assert.ok(Math.abs(back.distance - 2.5) < 1e-9);

    // 最大距离不足时打不到
    assert.equal(raycastFromTarget(vm, shooter, 1, 0, 0, 1), null);
    // 零向量不算有效方向
    assert.equal(raycastFromTarget(vm, shooter, 0, 0, 0, 100), null);
});

test('raycastFromTarget respects height along the y axis and visibility', () => {
    const shooter = makeTarget('Hero', 0, 0, 0);
    const high = makeTarget('High', 0, 3, 0);
    const hidden = makeTarget('Hidden', 0, -3, 0);
    hidden.visible = false;
    const vm = makeVm([shooter, high, hidden]);

    const up = raycastFromTarget(vm, shooter, 0, 1, 0, 100);
    assert.equal(up.target, high);
    assert.ok(Math.abs(up.distance - 2.5) < 1e-9); // 从英雄中心 (0) 到高处方块底面 (3 - 0.5)
    assert.equal(raycastFromTarget(vm, shooter, 0, -1, 0, 100), null);
});

test('raycast and overlap api blocks expose friendly values', () => {
    const hero = makeTarget('Hero', 0, 0, 0);
    const box = makeTarget('Box', 3, 0, 0);
    const vm = makeVm([hero, box]);

    assert.equal(api.raycast3D(vm, hero, 1, 0, 0, 10), 2.5);
    assert.equal(api.raycast3D(vm, hero, -1, 0, 0, 10), -1);
    assert.equal(api.raycast3D(vm, hero, 1, 0, 0, 2), -1);
    // 缺省参数：默认沿 +x 方向、最远 100
    assert.equal(api.raycast3D(vm, hero), 2.5);
    assert.equal(api.raycast3D(vm, hero, undefined, undefined, undefined, 0), -1);

    assert.equal(api.raycastName3D(vm, hero, 1, 0, 0, 10), 'Box');
    assert.equal(api.raycastName3D(vm, hero, 1, 1, 0, 10), '');
});

test('isOverlapping3D compares world-space AABBs on all three axes', () => {
    const hero = makeTarget('Hero', 0, 0, 0);
    const neighbor = makeTarget('Neighbor', 0.8, 0, 0);
    const farZ = makeTarget('FarZ', 0, 0, 2);
    const stage = {id: 'stage', isStage: true, sprite: {name: 'Stage'}};
    const vm = makeVm([stage, hero, neighbor, farZ]);

    assert.equal(api.isOverlapping3D(vm, hero, 'Neighbor'), true);
    assert.equal(api.isOverlapping3D(vm, hero, 'FarZ'), false);
    assert.equal(api.isOverlapping3D(vm, hero, '_myself_'), false);
    assert.equal(api.isOverlapping3D(vm, hero, 'NoSuch'), false);
    assert.equal(targetsOverlap(hero, neighbor), true);
    assert.equal(targetsOverlap(hero, farZ), false);
});

test('getWorldBounds shifts the center for models whose pivot is not centered', () => {
    const target = makeTarget('Pivot', 1, 2, 0.5, {hx: 1, hy: 0.5, hz: 0.75, halfY: 1.5});
    const box = getWorldBounds(target);
    assert.equal(box.center.x, 1);
    assert.ok(Math.abs(box.center.y - 3) < 1e-9); // 2 + (1.5 - 0.5)
    assert.equal(box.center.z, 0.5);
    assert.deepEqual(box.half, {x: 1, y: 1.5, z: 0.75});
    assert.equal(getWorldBounds({sprite: {}}), null);
});
