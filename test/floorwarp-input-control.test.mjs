import {test} from 'node:test';
import assert from 'node:assert/strict';

import {
    api,
    aabbOverlap,
    moveWithCollision,
    isTargetOnFloor,
    readGamepad,
    otherVisible3DTargets,
    raycastFromTarget
} from '../src/floorwarp/engine.js';
import {UNIT_PIXELS} from '../src/floorwarp/model.js';

// makeTarget 的 x / y 直接传像素，z 传世界单位；bounds 为世界单位半尺寸
const makeTarget = (name, x, y, z, opts = {}) => {
    const target = {
        sprite: {name, fw3d: {models: [{}], currentModel: 0, transform: {z}}},
        x,
        y,
        visible: opts.visible !== false,
        isStage: false
    };
    if (opts.hx || opts.hy || opts.hz) {
        target._fwBounds = {
            hx: opts.hx || 1,
            hy: opts.hy || 1,
            hz: opts.hz || 1,
            halfY: opts.halfY || opts.hy || 1
        };
    }
    target.fwState = {
        z,
        rx: opts.rx || 0,
        ry: opts.ry || 0,
        rz: opts.rz || 0,
        layer: opts.layer || 0,
        collisionMask: opts.mask === undefined ? 0xffff : opts.mask,
        scale3d: 100
    };
    return target;
};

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

test('aabbOverlap 只在三个轴都重叠时相交', () => {
    const center = {x: 0, y: 0, z: 0};
    const half = {x: 1, y: 1, z: 1};
    assert.ok(aabbOverlap(center, half, {x: 1.5, y: 0, z: 0}, half));
    assert.ok(!aabbOverlap(center, half, {x: 2.1, y: 0, z: 0}, half));
    assert.ok(!aabbOverlap(center, half, {x: 0, y: 0, z: 2.1}, half));
});

test('moveWithCollision 无阻挡时整段位移生效', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    const vm = makeVm([hero]);
    const result = moveWithCollision(vm, hero, 1, 0.5, 2);
    assert.equal(hero.x, UNIT_PIXELS);
    assert.equal(hero.y, 90);
    assert.equal(hero.fwState.z, 2);
    assert.deepEqual(result.blocked, {x: false, y: false, z: false});
});

test('moveWithCollision X 轴撞墙回退，Z 轴继续前进', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    const wall = makeTarget('Wall', 190, 60, 0, {hx: 1, hy: 2, hz: 4});
    const vm = makeVm([hero, wall]);
    const result = moveWithCollision(vm, hero, 4, 0, 3);
    assert.equal(result.blocked.x, true);
    assert.equal(result.blocked.z, false);
    // 子步推进：停在墙前一步（中心 1.0 单位），而不是完全退回起点
    assert.equal(hero.x, 60);
    assert.equal(hero.fwState.z, 3); // Z 照常移动（写在 fwState，不回写 transform）
});

test('moveWithCollision Y 轴下落被平台挡住', () => {
    const hero = makeTarget('Hero', 0, 300, 0); // 中心 5 单位，半高 1
    const platform = makeTarget('Platform', 0, 180, 0, {hx: 2, hy: 0.5, hz: 2, halfY: 0.5}); // 2.5–3.5
    const vm = makeVm([hero, platform]);
    const result = moveWithCollision(vm, hero, 0, -3, 0); // 往下掉 3 单位
    assert.equal(result.blocked.y, true);
    // 子步推进：停在平台顶上一步（中心 4.5 单位 = 270px）
    assert.equal(hero.y, 270);
});

test('isTargetOnFloor：贴地、空中、站在别的角色顶上', () => {
    const ground = makeTarget('Grounded', 0, 0, 0); // 底部 y=-1，正好贴默认地面
    assert.ok(isTargetOnFloor(makeVm([ground]), ground));

    const air = makeTarget('Air', 0, 600, 0); // 底部 y=9
    assert.ok(!isTargetOnFloor(makeVm([air]), air));

    // 跳跃者底部 y=7；平台顶面 y=7（中心 6.5、半高 0.5）
    const jumper = makeTarget('Jumper', 0, 480, 0, {hy: 1, halfY: 1});
    const platform = makeTarget('Platform', 0, 390, 0, {hx: 2, hy: 0.5, hz: 2, halfY: 0.5});
    assert.ok(isTargetOnFloor(makeVm([jumper, platform]), jumper));
});

test('api.moveWithCollide3D / isOnFloor3D / 垂直速度读写', () => {
    const hero = makeTarget('Hero', 0, 300, 0);
    const platform = makeTarget('Platform', 0, 180, 0, {hx: 2, hy: 0.5, hz: 2, halfY: 0.5});
    const vm = makeVm([hero, platform]);
    assert.equal(api.moveWithCollide3D(vm, hero, 0, -3, 0), true); // 被平台挡住
    assert.equal(api.isOnFloor3D(vm, hero), true); // 正好落在平台顶上
    api.setVelocityY3D(vm, hero, 7.5);
    assert.equal(api.getVelocityY3D(hero), 7.5);
    api.setVelocityY3D(vm, hero, 'not-a-number');
    assert.equal(api.getVelocityY3D(hero), 0);
});

test('readGamepad：按序号取手柄，序号非法回退第一个', () => {
    const pad0 = {index: 0, axes: [0.5], buttons: [{pressed: true}]};
    const pad1 = {index: 1, axes: [-0.25, 1], buttons: [{pressed: false}]};
    assert.equal(readGamepad([pad0, pad1], 1), pad1);
    assert.equal(readGamepad([pad0, pad1], 5), pad0);
    assert.equal(readGamepad([null, pad1], 0), pad1);
    assert.equal(readGamepad([], 0), null);
    assert.equal(readGamepad(null, 0), null);
});

test('api.gamepadAxis3D / gamepadButton3D / 无手柄时安全返回', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    const vm = makeVm([hero]);
    // Node 测试环境没有手柄：全部安全降级
    assert.equal(api.gamepadConnected3D(vm, hero, 0), false);
    assert.equal(api.gamepadAxis3D(vm, hero, 0, 0), 0);
    assert.equal(api.gamepadButton3D(vm, hero, 0, 0), false);
});

test('api.mouseDeltaX3D / mouseDeltaY3D 无文档环境返回 0 且复位', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    const vm = makeVm([hero]);
    assert.equal(api.mouseDeltaX3D(vm, hero), 0);
    assert.equal(api.mouseDeltaY3D(vm, hero), 0);
    assert.equal(api.isMouseCaptured3D(vm, hero), false);
});

test('otherVisible3DTargets 排除自身、舞台与不可见目标', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    const ally = makeTarget('Ally', 60, 60, 0);
    const hidden = makeTarget('Hidden', 120, 60, 0, {visible: false});
    const stage = {isStage: true, sprite: {name: 'Stage', fw3d: {models: [{}], transform: {}}}, x: 0, y: 0, visible: true};
    const list = otherVisible3DTargets(makeVm([hero, ally, hidden, stage]), hero);
    assert.equal(list.length, 1);
    assert.equal(list[0].sprite.name, 'Ally');
});

test('moveWithCollision 子步推进不再穿过薄墙', () => {
    const hero = makeTarget('Hero', 0, 60, 0);
    // 薄墙：x=1.2 单位处，厚度 0.2 单位；英雄一步想冲 4 单位
    const thinWall = makeTarget('ThinWall', 72, 60, 0, {hx: 0.1, hy: 2, hz: 2});
    const vm = makeVm([hero, thinWall]);
    const result = moveWithCollision(vm, hero, 4, 0, 0);
    assert.equal(result.blocked.x, true);
    // 停在墙前，而不是穿到墙另一侧
    assert.ok(hero.x < 72, `hero.x=${hero.x} 应停在薄墙前`);
});

test('碰撞层与掩码：射线与移动按层过滤', () => {
    const hero = makeTarget('Hero', 0, 60, 0, {mask: 0x1}); // 只与 0 层交互
    const ghost = makeTarget('Ghost', 180, 60, 0, {layer: 2});
    const solid = makeTarget('Solid', 180, 60, 0, {layer: 0});
    const vm = makeVm([hero, ghost, solid]);

    assert.equal(api.getLayer3D(hero), 0);
    assert.equal(api.getCollisionMask3D(hero), 0x1);

    // 朝 +x 射线：ghost 在 2 层、掩码未包含 → 不命中；solid 在 0 层 → 命中
    assert.equal(api.raycastName3D(vm, hero, 1, 0, 0, 50), 'Solid');
    // 打开对 2 层的掩码后，ghost 也参与（两者同位置，距离最近者胜——此处相同，命中其一）
    api.setCollisionMask3D(vm, hero, 0x1 | 0x4);
    assert.equal(api.getCollisionMask3D(hero), 0x5);
    const name = api.raycastName3D(vm, hero, 1, 0, 0, 50);
    assert.ok(name === 'Solid' || name === 'Ghost');

    // 移动同样被过滤：掩码只有 0x1 时 ghost 挡不住，solid 挡得住
    const hero2 = makeTarget('Hero2', 0, 60, 0, {mask: 0x1});
    const ghost2 = makeTarget('Ghost2', 60, 60, 0, {layer: 2});
    const vm2 = makeVm([hero2, ghost2]);
    const r2 = moveWithCollision(vm2, hero2, 1.5, 0, 0); // 会与 ghost2 的 AABB 重叠
    assert.equal(r2.blocked.x, false); // 层不匹配，穿过

    // 层越界夹紧
    api.setLayer3D(vm, hero, 99);
    assert.equal(api.getLayer3D(hero), 15);
});

test('旋转目标的射线用 OBB：AABB 打不中、OBB 打得中', () => {
    // 0.5×0.5 的方块绕 Y 转 45°，对角伸到 ±0.707；中心沿 z 偏移 0.6
    // 沿 +x 的射线（z=0）：AABB（半宽 0.5）够不到，旋转后的盒角够得到
    const box = makeTarget('Box', 120, 60, 0.6, {hx: 0.5, hy: 0.5, hz: 0.5, ry: 45});
    const hero = makeTarget('Hero', 0, 60, 0, {});
    const vm = makeVm([hero, box]);
    const hit = raycastFromTarget(vm, hero, 1, 0, 0, 50);
    assert.ok(hit, 'OBB 应命中旋转后的盒角');
    assert.ok(Math.abs(hit.distance - 1.8929) < 0.01, `命中距离 ${hit.distance} 应为 1.8929`);
    // 未旋转的回归：正对盒心仍然命中（距离到盒面 2 - 0.5 = 1.5）
    const box2 = makeTarget('Box2', 120, 60, 0, {hx: 0.5, hy: 0.5, hz: 0.5, ry: 0});
    const vm2 = makeVm([hero, box2]);
    const hit2 = raycastFromTarget(vm2, hero, 1, 0, 0, 50);
    assert.ok(hit2 && Math.abs(hit2.distance - 1.5) < 0.01);
});
