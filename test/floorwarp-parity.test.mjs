import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    TWEEN_EASINGS,
    api,
    readMonitorStats,
    stepTweens
} from '../src/floorwarp/engine.js';

const UNIT = 60;

const makeTarget = () => {
    const target = {
        id: 'target-1',
        x: 0,
        y: 0,
        sprite: {
            name: 'Cube',
            fw3d: {models: [{objects: []}], currentModel: 0}
        },
        setXY (x, y) {
            this.x = x;
            this.y = y;
        }
    };
    return target;
};

const makeVm = targets => ({
    runtime: {targets},
    emit () {},
    requestRedraw () {}
});

test('every easing curve starts at 0 and ends at 1', () => {
    Object.keys(TWEEN_EASINGS).forEach(name => {
        const fn = TWEEN_EASINGS[name];
        assert.ok(Math.abs(fn(0)) < 1e-6, `${name}(0) should be 0, got ${fn(0)}`);
        assert.ok(Math.abs(fn(1) - 1) < 1e-6, `${name}(1) should be 1, got ${fn(1)}`);
    });
});

test('tween uses the selected easing curve', () => {
    const linearTarget = makeTarget();
    api.tweenPositionTo(makeVm([linearTarget]), linearTarget, 1, 0, 0, 1, 'linear', 'none');
    stepTweens({runtime: {targets: [linearTarget]}}, 0.5);
    assert.ok(Math.abs(linearTarget.x - 0.5 * UNIT) < 1e-6);

    const quadTarget = makeTarget();
    api.tweenPositionTo(makeVm([quadTarget]), quadTarget, 1, 0, 0, 1, 'easeInQuad', 'none');
    stepTweens({runtime: {targets: [quadTarget]}}, 0.5);
    assert.ok(Math.abs(quadTarget.x - 0.25 * UNIT) < 1e-6);
});

test('unknown easing or loop value falls back to safe defaults', () => {
    const target = makeTarget();
    api.tweenPositionTo(makeVm([target]), target, 1, 0, 0, 1, 'no-such-easing', 'no-such-loop');
    assert.equal(target.fwTween.easing, 'easeOutCubic');
    assert.equal(target.fwTween.loopMode, 'none');
});

test('tween ends and clears itself after its duration', () => {
    const target = makeTarget();
    api.tweenPositionTo(makeVm([target]), target, 1, 0, 0, 1, 'linear', 'none');
    assert.equal(api.isTweening(target), true);
    stepTweens({runtime: {targets: [target]}}, 1.2);
    assert.equal(api.isTweening(target), false);
    assert.ok(Math.abs(target.x - UNIT) < 1e-6);
});

test('loop mode keeps running and restarts from the origin', () => {
    const target = makeTarget();
    api.tweenPositionTo(makeVm([target]), target, 1, 0, 0, 1, 'linear', 'loop');
    stepTweens({runtime: {targets: [target]}}, 1.25);
    assert.equal(api.isTweening(target), true);
    assert.ok(Math.abs(target.x - 0.25 * UNIT) < 1e-6);
    assert.equal(api.getTweenLoop(target), 'loop');
});

test('pingpong mode reverses on every other cycle', () => {
    const target = makeTarget();
    api.tweenPositionTo(makeVm([target]), target, 1, 0, 0, 1, 'linear', 'pingpong');
    stepTweens({runtime: {targets: [target]}}, 0.5);
    assert.ok(Math.abs(target.x - 0.5 * UNIT) < 1e-6);
    stepTweens({runtime: {targets: [target]}}, 1.0); // total 1.5 -> second cycle reversed
    assert.ok(Math.abs(target.x - 0.5 * UNIT) < 1e-6);
    stepTweens({runtime: {targets: [target]}}, 0.25); // total 1.75 -> reversed progress 0.25
    assert.ok(Math.abs(target.x - 0.25 * UNIT) < 1e-6);
    assert.equal(api.isTweening(target), true);
});

test('stopTween cancels a looping tween', () => {
    const target = makeTarget();
    api.tweenScaleTo(makeVm([target]), target, 200, 1, 'linear', 'loop');
    assert.equal(api.isTweening(target), true);
    api.stopTween({runtime: {targets: [target]}}, target);
    assert.equal(api.isTweening(target), false);
});

test('texture blocks store and clear the URL per target', () => {
    const target = makeTarget();
    const vm = makeVm([target]);
    api.setTexture(vm, target, 'https://example.com/wood.png');
    assert.equal(api.getTexture(target), 'https://example.com/wood.png');
    api.clearTexture(vm, target);
    assert.equal(api.getTexture(target), '');
});

test('no texture is set by default', () => {
    const target = makeTarget();
    api.getPosition(target);
    assert.equal(api.getTexture(target), '');
});

test('monitor stats summarize render, physics and scene counters', () => {
    const physicsTarget = makeTarget();
    api.setPhysics({runtime: {targets: [physicsTarget]}}, physicsTarget, true, 0);
    const clone = makeTarget();
    clone.id = 'target-2';
    clone.isOriginal = false;
    const vm = {
        runtime: {
            threads: [{}],
            targets: [physicsTarget, clone, {id: 'stage', isStage: true}]
        },
        fwWorldRuntime: {
            fps: 60,
            deltaTime: 1 / 60,
            physicsMs: 0.4,
            physicsSteps: 1,
            renderMs: 1.5,
            drawCalls: 12,
            triangles: 345,
            geometries: 6,
            textures: 2,
            lights: 3
        },
        fwParticles: [{}, {}],
        emit () {}
    };
    const stats = readMonitorStats(vm);
    assert.equal(stats.fps, 60);
    assert.ok(Math.abs(stats.frameMs - 1000 / 60) < 1e-6);
    assert.equal(stats.physicsMs, 0.4);
    assert.equal(stats.physicsSteps, 1);
    assert.equal(stats.renderMs, 1.5);
    assert.equal(stats.drawCalls, 12);
    assert.equal(stats.triangles, 345);
    assert.equal(stats.geometries, 6);
    assert.equal(stats.textures, 2);
    assert.equal(stats.lights, 3);
    assert.equal(stats.particles, 2);
    assert.equal(stats.objects3D, 2);
    assert.equal(stats.physicsBodies, 1);
    assert.equal(stats.sprites, 2);
    assert.equal(stats.clones, 1);
    assert.equal(stats.threads, 1);
    assert.equal(stats.running, true);
});

test('post-processing settings persist into the world and clamp out-of-range values', () => {
    const vm = makeVm([]);
    api.setPostSettings(vm, {postBloom: true, postBloomStrength: 1.2, postFXAA: true});
    let settings = api.getPostSettings(vm);
    assert.equal(settings.postBloom, true);
    assert.ok(Math.abs(settings.postBloomStrength - 1.2) < 1e-9);
    assert.equal(settings.postFXAA, true);
    assert.equal(settings.postSSAO, false);

    // 越界夹紧到 0–3
    api.setPostSettings(vm, {postBloomStrength: 99});
    assert.equal(api.getPostSettings(vm).postBloomStrength, 3);

    // 新项目的默认值全部关闭
    const fresh = makeVm([]);
    assert.deepEqual(api.getPostSettings(fresh), {
        postBloom: false,
        postBloomStrength: 0.6,
        postSSAO: false,
        postFXAA: false
    });
});

test('debug settings clamp and mirror onto the runtime for the sequencer', () => {
    const vm = makeVm([]);
    api.setDebugSettings(vm, {slowMotionMs: 120, stepHighlight: true});
    assert.deepEqual(api.getDebugSettings(vm), {slowMotionMs: 120, stepHighlight: true});
    assert.equal(vm.runtime._fwSlowMotionMs, 120);
    assert.equal(vm.runtime._fwStepHighlight, true);

    // 越界夹紧 0–2000
    api.setDebugSettings(vm, {slowMotionMs: 5000});
    assert.equal(api.getDebugSettings(vm).slowMotionMs, 2000);
    api.setDebugSettings(vm, {slowMotionMs: -3});
    assert.equal(api.getDebugSettings(vm).slowMotionMs, 0);

    // 默认值
    const fresh = makeVm([]);
    assert.deepEqual(api.getDebugSettings(fresh), {slowMotionMs: 0, stepHighlight: false});
});
