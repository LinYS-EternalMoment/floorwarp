import {test} from 'node:test';
import assert from 'node:assert/strict';

// GLTFExporter 在 Node 下依赖 FileReader 读取二进制缓冲，测试环境补一个最小实现
if (typeof globalThis.FileReader === 'undefined') {
    globalThis.FileReader = class {
        readAsArrayBuffer (blob) {
            blob.arrayBuffer().then(buffer => {
                this.result = buffer;
                const event = {target: {result: buffer}};
                if (this.onload) this.onload(event);
                if (this.onloadend) this.onloadend(event);
            });
        }
    };
}

const {extractSkeletonAsset} = await import('../src/floorwarp/modeler/gltf-skin.js');
const {extractGLTFAnimations} = await import('../src/floorwarp/modeler/gltf-anim.js');
const {
    normalizeAnimationClip,
    sampleAnimationClip,
    playAnimationClip,
    stepAnimations
} = await import('../src/floorwarp/engine.js');
const THREE = await import('three');
const {GLTFExporter} = await import('three/examples/jsm/exporters/GLTFExporter.js');
const {GLTFLoader} = await import('three/examples/jsm/loaders/GLTFLoader.js');

/** 造一个带两根骨骼的最小蒙皮 glb（含一段驱动 child 骨骼的动画） */
const buildSkinnedGlb = async ({withAnimation = true} = {}) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(
        [0, 0, 0, 1, 0, 0, 0, 1, 0], 3
    ));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 1, 1], 1));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0.5, 0.5, 0.5, 0.5], 1));
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
    const rootBone = new THREE.Bone();
    rootBone.name = 'root';
    rootBone.position.set(0, 1, 0);
    const childBone = new THREE.Bone();
    childBone.name = 'child';
    childBone.position.set(0, 1, 0);
    rootBone.add(childBone);
    mesh.add(rootBone);
    mesh.bind(new THREE.Skeleton([rootBone, childBone]));
    const clips = withAnimation ? [
        new THREE.AnimationClip('wave', 1, [
            new THREE.VectorKeyframeTrack('child.position', [0, 0.5, 1], [0, 1, 0, 0, 1.4, 0, 0, 1, 0])
        ])
    ] : [];
    const exporter = new GLTFExporter();
    return new Promise((resolve, reject) => {
        exporter.parse(mesh, result => resolve(result), reject, {
            animations: clips,
            binary: true,
            onlyVisible: false
        });
    });
};

const parseGlb = buffer => new Promise(resolve => {
    const loader = new GLTFLoader();
    loader.parse(buffer, '', gltf => resolve(gltf), () => resolve(null));
});

test('extractSkeletonAsset：蒙皮场景导出 GLB + 动画 JSON + 归一化参数', async () => {
    const glb = await buildSkinnedGlb();
    const data = await extractSkeletonAsset(glb);
    assert.ok(data, '蒙皮场景应产出骨架资产');
    assert.ok(data.glb.length > 100, 'GLB base64 应非空');
    assert.equal(data.animations.length, 1);
    assert.equal(data.animations[0].name, 'wave');
    assert.equal(data.animations[0].tracks.length, 1);
    assert.ok(Math.abs(data.scale - 2.5) < 0.01, '最长边应归一化到 2.5');
    assert.deepEqual(data.center.map(value => Math.round(value * 100) / 100), [0.5, 0.5, 0]);

    // 回环：GLB 重解析应包含 SkinnedMesh
    const binary = Uint8Array.from(atob(data.glb), c => c.charCodeAt(0));
    const gltf = await parseGlb(binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength));
    assert.ok(gltf, '骨架 GLB 应可回读');
    let skinned = 0;
    gltf.scene.traverse(node => {
        if (node.isSkinnedMesh) skinned++;
    });
    assert.equal(skinned, 1);
});

test('extractSkeletonAsset：无蒙皮场景返回 null', async () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(
        [0, 0, 0, 1, 0, 0, 0, 1, 0], 3
    ));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
    const exporter = new GLTFExporter();
    const glb = await new Promise((resolve, reject) => {
        exporter.parse(mesh, result => resolve(result), reject, {binary: true, onlyVisible: false});
    });
    const data = await extractSkeletonAsset(glb);
    assert.equal(data, null);
});

test('extractGLTFAnimations：骨骼动画识别为骨骼片段，普通 TRS 不受影响', async () => {
    const glb = await buildSkinnedGlb();
    const gltf = await parseGlb(glb);
    const result = extractGLTFAnimations(gltf);
    assert.equal(result.clips.length, 0);
    assert.equal(result.skeletalClips.length, 1);
    const clip = result.skeletalClips[0];
    assert.equal(clip.name, 'wave');
    assert.equal(clip.skeletal, true);
    assert.deepEqual(clip.tracks, {});
    assert.ok(clip.duration >= 0.1);
    assert.equal(result.skipped.length, 0);
});

test('engine：骨骼片段规范化 / 采样 / 播放推进', () => {
    // 规范化：skeletal 保留，tracks 被清空
    const clip = normalizeAnimationClip({
        id: 'a1',
        name: 'wave',
        duration: 1,
        loop: true,
        skeletal: true,
        tracks: {x: [{t: 0, v: 9}]}
    });
    assert.equal(clip.skeletal, true);
    assert.deepEqual(clip.tracks, {});
    // 采样不产生 TRS 姿态
    assert.deepEqual(sampleAnimationClip(clip, 0.5), {});
    // 普通 clip 的 skeletal 默认 false（旧行为兼容）
    const plain = normalizeAnimationClip({id: 'a2', name: 'p', duration: 1, tracks: {}});
    assert.equal(plain.skeletal, false);

    // 播放与步进：时间推进，不炸也不动姿态
    const target = {
        sprite: {name: 'Hero', fw3d: {models: [{}], currentModel: 0, transform: {}, animations: [clip]}},
        x: 0,
        y: 0,
        visible: true,
        isStage: false
    };
    const vm = {
        runtime: {targets: [target], requestRedraw () {}, getSpriteTargetByName () { return null; }},
        emit () {},
        requestRedraw () {}
    };
    assert.equal(playAnimationClip(vm, target, 'wave'), true);
    assert.ok(target.fwAnim);
    const xBefore = target.fwState ? target.fwState.x : undefined;
    stepAnimations(vm, 0.25);
    assert.ok(target.fwAnim);
    assert.ok(Math.abs(target.fwAnim.time - 0.25) < 1e-9);
    assert.equal(target.fwState.x, xBefore === undefined ? target.fwState.x : xBefore);
});
