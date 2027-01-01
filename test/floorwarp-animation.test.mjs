import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    api,
    applyAnimationPose,
    capturePose,
    createAnimationClip,
    getAnimations,
    normalizeAnimationClip,
    playAnimationClip,
    removeAnimationClip,
    removeAnimationKeyframe,
    resetRuntime,
    sampleAnimationClip,
    setAnimationKeyframe,
    stepAnimations,
    updateAnimationClip
} from '../src/floorwarp/engine.js';

const UNIT = 60;

const makeTarget = (name = 'Cube') => ({
    id: `target-${name}`,
    x: 0,
    y: 0,
    sprite: {
        name,
        fw3d: {models: [{objects: []}], currentModel: 0, transform: {z: 0, rx: 0, ry: 0, rz: 0}}
    },
    setXY (x, y) {
        this.x = x;
        this.y = y;
    }
});

const makeVm = targets => ({
    runtime: {targets, requestRedraw () {}},
    emit () {},
    requestRedraw () {}
});

test('normalizeAnimationClip fills defaults, sorts keys and drops invalid data', () => {
    const clip = normalizeAnimationClip({
        name: '走路',
        duration: 0.01,
        tracks: {
            x: [
                {t: 2, v: 5, easing: 'no-such-easing'},
                {t: 0.5, v: 1, easing: 'easeInQuad'},
                {t: 'bad', v: 1},
                {t: 0.5, v: 9}
            ],
            nope: [{t: 0, v: 1}]
        }
    }, 0);
    assert.equal(clip.name, '走路');
    assert.equal(clip.duration, 0.1);
    assert.equal(clip.loop, true);
    // duration=0.01 被夹到 0.1，所有关键帧随之夹到 0.1，同一时间只保留最后一个
    assert.equal(clip.tracks.x.length, 1);
    assert.deepEqual(clip.tracks.x[0], {t: 0.1, v: 9, easing: 'linear'});
    assert.equal(clip.tracks.nope, undefined);
    assert.match(clip.id, /^anim_/);
});

test('sampleAnimationClip interpolates between keys and clamps outside the range', () => {
    const clip = normalizeAnimationClip({
        duration: 2,
        tracks: {
            x: [{t: 0, v: 0, easing: 'linear'}, {t: 2, v: 4, easing: 'linear'}],
            ry: [{t: 0, v: 0, easing: 'easeInQuad'}, {t: 2, v: 8, easing: 'easeInQuad'}],
            scale: [{t: 1, v: 50}]
        }
    });
    assert.deepEqual(sampleAnimationClip(clip, 0), {x: 0, ry: 0, scale: 50});
    assert.ok(Math.abs(sampleAnimationClip(clip, 0.5).x - 1) < 1e-6);
    assert.ok(Math.abs(sampleAnimationClip(clip, 1).ry - 2) < 1e-6);
    assert.ok(Math.abs(sampleAnimationClip(clip, 5).x - 4) < 1e-6);
    assert.ok(Math.abs(sampleAnimationClip(clip, -1).x) < 1e-6);
    assert.equal(sampleAnimationClip(clip, 1).scale, 50);
    assert.equal('z' in sampleAnimationClip(clip, 1), false);
});

test('createAnimationClip generates unique names and persists into fw3d', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    const first = createAnimationClip(target);
    const second = createAnimationClip(target);
    assert.equal(first.name, '动画 1');
    assert.equal(second.name, '动画 2');
    assert.equal(getAnimations(target).length, 2);
    assert.equal(target.sprite.fw3d.animations.length, 2);
    assert.notEqual(first.id, second.id);

    const renamed = updateAnimationClip(target, second.id, {name: '跳动', duration: 3, loop: false});
    assert.equal(renamed.name, '跳动');
    assert.equal(renamed.duration, 3);
    assert.equal(renamed.loop, false);
    assert.equal(getAnimations(target)[1].name, '跳动');

    assert.equal(removeAnimationClip(target, first.id), true);
    assert.equal(removeAnimationClip(target, 'missing'), false);
    assert.equal(getAnimations(target).length, 1);
    assert.equal(api.isAnimating(target), false);
});

test('keyframes can be recorded, updated in place and removed', () => {
    const target = makeTarget();
    const clip = createAnimationClip(target);
    setAnimationKeyframe(target, clip.id, 'x', 0, 0);
    setAnimationKeyframe(target, clip.id, 'x', 1, 2, 'easeOutQuad');
    setAnimationKeyframe(target, clip.id, 'x', 1, 3); // 同一时间覆盖，但保留原缓动
    let stored = getAnimations(target)[0];
    assert.equal(stored.tracks.x.length, 2);
    assert.deepEqual(stored.tracks.x[1], {t: 1, v: 3, easing: 'easeOutQuad'});
    assert.equal(setAnimationKeyframe(target, clip.id, 'bogus', 0, 1), null);

    removeAnimationKeyframe(target, clip.id, 'x', 1);
    stored = getAnimations(target)[0];
    assert.equal(stored.tracks.x.length, 1);
    removeAnimationKeyframe(target, clip.id, 'x', 0);
    stored = getAnimations(target)[0];
    assert.equal(stored.tracks.x, undefined);

    // 时长缩短时关键帧会被夹回新时长内
    setAnimationKeyframe(target, clip.id, 'y', 4, 1);
    const updated = updateAnimationClip(target, clip.id, {duration: 2});
    assert.equal(updated.tracks.y[0].t, 2);
});

test('capturePose and applyAnimationPose move the 3D transform without touching untracked props', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    api.setPosition(vm, target, 1.5, -0.5, 2);
    api.setRotation(vm, target, 10, 20, 30);
    api.setScale3D(vm, target, 150);
    const pose = capturePose(target);
    assert.deepEqual(pose, {x: 1.5, y: -0.5, z: 2, rx: 10, ry: 20, rz: 30, scale: 150});

    api.setPosition(vm, target, 0, 0, 0);
    api.setRotation(vm, target, 0, 0, 0);
    api.setScale3D(vm, target, 100);
    applyAnimationPose(target, {x: 2, y: 1, z: -3, ry: 45});
    const state = target.fwState;
    assert.equal(target.x, 2 * UNIT);
    assert.equal(target.y, 1 * UNIT);
    assert.equal(state.z, -3);
    assert.equal(state.ry, 45);
    assert.equal(state.rx, 0);
    assert.equal(state.scale3d, 100);
});

test('playAnimationClip resolves by name, id, index or empty and cancels running tweens', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    const first = createAnimationClip(target, '待机');
    const second = createAnimationClip(target, '奔跑');
    api.tweenPositionTo(vm, target, 1, 0, 0, 1, 'linear', 'none');
    assert.equal(playAnimationClip(vm, target, ''), true);
    assert.equal(target.fwAnim.clipId, first.id);
    assert.equal(target.fwTween, null);
    assert.equal(api.getAnimationName(target), '待机');

    assert.equal(playAnimationClip(vm, target, '奔跑'), true);
    assert.equal(target.fwAnim.clipId, second.id);
    assert.equal(playAnimationClip(vm, target, second.id), true);
    assert.equal(playAnimationClip(vm, target, '2'), true);
    assert.equal(playAnimationClip(vm, target, '不存在'), false);
    assert.equal(target.fwAnim.clipId, second.id);
});

test('stepAnimations loops, stops at the end and honours timeScale', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    const clip = createAnimationClip(target, '来回');
    updateAnimationClip(target, clip.id, {duration: 2, loop: true});
    setAnimationKeyframe(target, clip.id, 'x', 0, 0, 'linear');
    setAnimationKeyframe(target, clip.id, 'x', 2, 4, 'linear');
    playAnimationClip(vm, target, '来回');

    stepAnimations(vm, 1);
    assert.ok(Math.abs(target.x - 2 * UNIT) < 1e-6);
    stepAnimations(vm, 1.5); // 总时长 2.5s → 循环回 0.5s
    assert.ok(Math.abs(target.x - 1 * UNIT) < 1e-6);
    assert.equal(api.isAnimating(target), true);
    assert.ok(Math.abs(api.getAnimationTime(target) - 2.5) < 1e-6);

    vm.fwWorldRuntime = {timeScale: 2};
    stepAnimations(vm, 0.25); // 时间推进 0.5s：2.5+0.5=3.0 → 1.0s 处
    assert.ok(Math.abs(api.getAnimationTime(target) - 3) < 1e-6);

    vm.fwWorldRuntime = {timeScale: 0};
    stepAnimations(vm, 1);
    assert.ok(Math.abs(api.getAnimationTime(target) - 3) < 1e-6);

    // 非循环片段播完后停在最后一帧并清掉播放状态
    const once = createAnimationClip(target, '单次');
    updateAnimationClip(target, once.id, {duration: 1, loop: false});
    setAnimationKeyframe(target, once.id, 'y', 0, 0, 'linear');
    setAnimationKeyframe(target, once.id, 'y', 1, 3, 'linear');
    vm.fwWorldRuntime = {};
    playAnimationClip(vm, target, '单次');
    stepAnimations(vm, 0.5);
    assert.ok(Math.abs(target.y - 1.5 * UNIT) < 1e-6);
    stepAnimations(vm, 0.8);
    assert.ok(Math.abs(target.y - 3 * UNIT) < 1e-6);
    assert.equal(api.isAnimating(target), false);
    assert.equal(api.getAnimationTime(target), 0);
});

test('api animation methods accept both UI and extension calling conventions', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    const clip = createAnimationClip(target, '转圈');
    setAnimationKeyframe(target, clip.id, 'ry', 0, 0);
    api.playAnimation(vm, target, '转圈');
    assert.equal(api.isAnimating(target), true);
    assert.equal(api.isAnimating(vm, target), true);
    assert.equal(api.getAnimationTime(vm, target), 0);
    assert.equal(api.getAnimationName(vm, target), '转圈');
    api.stopAnimation(vm, target);
    assert.equal(api.isAnimating(target), false);
});

test('animation data survives JSON round-trip and resetRuntime clears playback', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    const clip = createAnimationClip(target, '存档');
    updateAnimationClip(target, clip.id, {duration: 1.5, loop: false});
    setAnimationKeyframe(target, clip.id, 'z', 0, 0, 'easeInOutSine');
    setAnimationKeyframe(target, clip.id, 'z', 1.5, 5);

    const restored = JSON.parse(JSON.stringify(target.sprite.fw3d));
    const copy = makeTarget('Copy');
    copy.sprite.fw3d = restored;
    const clips = getAnimations(copy);
    assert.equal(clips.length, 1);
    assert.equal(clips[0].name, '存档');
    assert.equal(clips[0].duration, 1.5);
    assert.equal(clips[0].loop, false);
    assert.ok(Math.abs(sampleAnimationClip(clips[0], 0.75).z - 2.5) < 1e-6);

    playAnimationClip(vm, target, '存档');
    assert.equal(api.isAnimating(target), true);
    resetRuntime(vm);
    assert.equal(api.isAnimating(target), false);
    assert.equal(getAnimations(target).length, 1);
});
