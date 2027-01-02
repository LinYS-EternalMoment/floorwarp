import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    buildClipFromChannels,
    extractGLTFAnimations,
    parseGLTFAnimations,
    pickPrimaryNode,
    readTrackSamples
} from '../src/floorwarp/modeler/gltf-anim.js';
import {
    applyAnimationPose,
    createAnimationClip,
    getAnimations,
    playAnimationClip,
    sampleAnimationClip,
    stepAnimations,
    updateAnimationClip
} from '../src/floorwarp/engine.js';

const pad4 = (buf, fill = 0) => {
    const extra = (4 - (buf.length % 4)) % 4;
    return extra ? Buffer.concat([buf, Buffer.alloc(extra, fill)]) : buf;
};

/** 生成一个带位移/旋转/缩放动画的最小 .glb */
const makeSpinGlb = () => {
    const f32 = arr => Buffer.from(new Float32Array(arr).buffer);
    const views = [];
    const bufferViews = [];
    const accessors = [];
    let offset = 0;
    const addView = (buf, target) => {
        const start = offset;
        views.push(buf);
        offset += buf.length;
        const view = {buffer: 0, byteOffset: start, byteLength: buf.length};
        if (target) view.target = target;
        bufferViews.push(view);
        return bufferViews.length - 1;
    };
    const addAccessor = (view, componentType, count, type, extra = {}) => {
        accessors.push({bufferView: view, componentType, count, type, ...extra});
        return accessors.length - 1;
    };
    const aPos = addAccessor(
        addView(f32([0, 0, 0, 1, 0, 0, 0, 1, 0]), 34962),
        5126, 3, 'VEC3', {min: [0, 0, 0], max: [1, 1, 0]}
    );
    const aIdx = addAccessor(
        addView(pad4(Buffer.from(new Uint16Array([0, 1, 2]).buffer)), 34963),
        5123, 3, 'SCALAR'
    );
    const aTime = addAccessor(addView(f32([0, 0.25, 0.5])), 5126, 3, 'SCALAR', {min: [0], max: [0.5]});
    const aTrans = addAccessor(addView(f32([0, 0, 0, 1, 0, 0, 1, 2, 0])), 5126, 3, 'VEC3');
    const aRot = addAccessor(addView(f32([
        0, 0, 0, 1,
        0, Math.SQRT1_2, 0, Math.SQRT1_2,
        0, 0, 0, 1
    ])), 5126, 3, 'VEC4');
    const aScale = addAccessor(addView(f32([1, 1, 1, 2, 2, 2, 1, 1, 1])), 5126, 3, 'VEC3');
    const gltf = {
        asset: {version: '2.0'},
        scene: 0,
        scenes: [{nodes: [0]}],
        nodes: [{name: 'Spinner', mesh: 0}],
        meshes: [{name: 'SpinnerMesh', primitives: [{attributes: {POSITION: aPos}, indices: aIdx}]}],
        animations: [{
            name: '旋转跳跃',
            channels: [
                {sampler: 0, target: {node: 0, path: 'translation'}},
                {sampler: 1, target: {node: 0, path: 'rotation'}},
                {sampler: 2, target: {node: 0, path: 'scale'}}
            ],
            samplers: [
                {input: aTime, output: aTrans, interpolation: 'LINEAR'},
                {input: aTime, output: aRot, interpolation: 'LINEAR'},
                {input: aTime, output: aScale, interpolation: 'LINEAR'}
            ]
        }],
        buffers: [{byteLength: offset}],
        bufferViews,
        accessors
    };
    const bin = pad4(Buffer.concat(views));
    gltf.buffers[0].byteLength = bin.length;
    const jsonBuf = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'), 0x20);
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuf.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4);
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(bin.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, bin]);
};

const toArrayBuffer = buf => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

const makeTarget = () => ({
    id: 'target-spin',
    x: 0,
    y: 0,
    sprite: {
        name: 'Spinner',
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

test('parseGLTFAnimations reads a real .glb into a timeline clip', async () => {
    const {clips, skipped} = await parseGLTFAnimations(toArrayBuffer(makeSpinGlb()));
    assert.equal(skipped.length, 0);
    assert.equal(clips.length, 1);
    const clip = clips[0];
    assert.equal(clip.name, '旋转跳跃');
    assert.equal(clip.duration, 0.5);
    assert.equal(clip.loop, true);
    assert.deepEqual(clip.tracks.x.map(key => key.v), [0, 1, 1]);
    assert.deepEqual(clip.tracks.y.map(key => key.v), [0, 0, 2]);
    assert.deepEqual(clip.tracks.ry.map(key => key.v), [0, 90, 0]);
    assert.deepEqual(clip.tracks.scale.map(key => key.v), [100, 200, 100]);
    assert.deepEqual(clip.tracks.x.map(key => key.t), [0, 0.25, 0.5]);
    clip.tracks.x.forEach(key => assert.equal(key.easing, 'linear'));
});

test('imported glb clip can be stored on a 3D target and played', () => {
    return parseGLTFAnimations(toArrayBuffer(makeSpinGlb())).then(({clips}) => {
        const target = makeTarget();
        const created = createAnimationClip(target, clips[0].name);
        const updated = updateAnimationClip(target, created.id, {
            duration: clips[0].duration,
            loop: clips[0].loop,
            tracks: clips[0].tracks
        });
        assert.equal(updated.tracks.ry.length, 3);
        assert.equal(getAnimations(target)[0].name, '旋转跳跃');

        const pose = sampleAnimationClip(updated, 0.25);
        assert.equal(pose.ry, 90);
        assert.equal(pose.scale, 200);
        assert.equal(pose.y, 0);

        const vm = makeVm([target]);
        assert.equal(playAnimationClip(vm, target, '旋转跳跃'), true);
        stepAnimations(vm, 0.125); // 半程：ry 45，scale 150
        const state = target.fwState;
        assert.ok(Math.abs(state.ry - 45) < 1e-6);
        assert.ok(Math.abs(state.scale3d - 150) < 1e-6);
        assert.equal(target.y, 0);
    });
});

test('extractGLTFAnimations skips bone-only skin animations but keeps object animations', () => {
    const scene = {
        traverse (cb) {
            cb({isBone: true, name: 'Hips'});
            cb({isBone: true, name: 'Spine'});
            cb({isBone: false, name: 'Cube'});
        }
    };
    const gltf = {
        scene,
        animations: [
            {
                name: 'Idle',
                duration: 1,
                tracks: [
                    {name: 'Hips.quaternion', times: [0, 1], values: [0, 0, 0, 1, 0, 0, 0, 1]},
                    {name: 'Spine.position', times: [0, 1], values: [0, 0, 0, 0, 1, 0]}
                ]
            },
            {
                name: 'Wave',
                duration: 1,
                tracks: [
                    {name: 'Hips.quaternion', times: [0, 1], values: [0, 0, 0, 1, 0, 0, 0, 1]},
                    {name: 'Cube.position', times: [0, 1], values: [0, 0, 0, 2, 0, 0]},
                    {name: 'Cube.scale', times: [0, 1], values: [1, 1, 1, 2, 2, 2]}
                ]
            }
        ]
    };
    const {clips, skeletalClips, skipped} = extractGLTFAnimations(gltf);
    // A5 起：纯骨骼动画不再被跳过，识别为骨骼片段（运行时由 AnimationMixer 驱动）
    assert.equal(skipped.length, 0);
    assert.equal(skeletalClips.length, 1);
    assert.equal(skeletalClips[0].name, 'Idle');
    assert.equal(skeletalClips[0].skeletal, true);
    assert.deepEqual(skeletalClips[0].tracks, {});
    assert.equal(clips.length, 1);
    assert.equal(clips[0].name, 'Wave');
    // 选中非骨骼节点 Cube（position + scale），不混入 Hips 的旋转
    assert.equal(clips[0].tracks.rx, undefined);
    assert.deepEqual(clips[0].tracks.x.map(key => key.v), [0, 2]);
    assert.deepEqual(clips[0].tracks.scale.map(key => key.v), [100, 200]);
});

test('quaternion keys unwrap across the ±180° wrap and unnamed clips get a default name', () => {
    const qAboutY = deg => [0, Math.sin((deg * Math.PI) / 360), 0, Math.cos((deg * Math.PI) / 360)];
    const gltf = {
        scene: {traverse () {}},
        animations: [{
            name: '',
            duration: 1,
            tracks: [{
                name: 'Rotor.quaternion',
                times: Float32Array.from([0, 0.5, 1]),
                values: Float32Array.from([...qAboutY(0), ...qAboutY(170), ...qAboutY(-170)])
            }]
        }]
    };
    const {clips} = extractGLTFAnimations(gltf);
    assert.equal(clips[0].name, 'glTF 动画 1');
    const ry = clips[0].tracks.ry.map(key => key.v);
    assert.equal(ry.length, 3);
    assert.ok(Math.abs(ry[0]) < 1e-2);
    assert.ok(Math.abs(ry[1] - 170) < 0.05);
    assert.ok(Math.abs(ry[2] - 190) < 0.05, `expected 190, got ${ry[2]}`);
    assert.ok(clips[0].tracks.rx.every(key => Math.abs(key.v) < 0.05));
    assert.ok(clips[0].tracks.rz.every(key => Math.abs(key.v) < 0.05));
});

test('readTrackSamples uses the interpolant (STEP / CUBICSPLINE) and falls back to raw values', () => {
    const cubicLike = {
        times: Float32Array.from([0, 0.5]),
        values: Float32Array.from([9, 9, 9, 99, 99, 99]), // 原始布局带切线，不能直接读
        createInterpolant () {
            return {evaluate: t => Float32Array.from([t * 10, t * 20, t * 30])};
        }
    };
    const resampled = readTrackSamples(cubicLike, 3);
    assert.deepEqual(resampled, [
        {t: 0, row: [0, 0, 0]},
        {t: 0.5, row: [5, 10, 15]}
    ]);
    const plain = {times: [0, 1], values: [0, 0, 0, 1, 2, 3]};
    assert.deepEqual(readTrackSamples(plain, 3), [
        {t: 0, row: [0, 0, 0]},
        {t: 1, row: [1, 2, 3]}
    ]);
});

test('non-uniform scale is averaged to a single percentage and channels pick the busiest node', () => {
    const channels = {
        scale: {times: [0, 1], values: [1, 1, 1, 1, 2, 3]}
    };
    const clip = buildClipFromChannels(channels, '拉伸', 1.2);
    assert.equal(clip.duration, 1.2);
    assert.deepEqual(clip.tracks.scale.map(key => key.v), [100, 200]);

    const groups = new Map([
        ['A', {position: {name: 'A.position'}}],
        ['B', {position: {name: 'B.position'}, quaternion: {name: 'B.quaternion'}}]
    ]);
    assert.equal(pickPrimaryNode(groups, []).node, 'B');
    assert.equal(pickPrimaryNode(groups, new Set(['B'])).node, 'A');
    assert.equal(pickPrimaryNode(groups, new Set(['A', 'B'])), null);
    assert.equal(buildClipFromChannels({}, '空', 1), null);
});

test('applyAnimationPose accepts imported pose fields directly', () => {
    const target = makeTarget();
    applyAnimationPose(target, {ry: 90, scale: 200});
    assert.equal(target.fwState.ry, 90);
    assert.equal(target.fwState.scale3d, 200);
});
