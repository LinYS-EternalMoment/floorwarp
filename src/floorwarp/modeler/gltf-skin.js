import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';

const bytesToBase64 = buffer => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
};

/**
 * 从 .glb / .gltf 里提取「骨架资产」：
 * 若场景中存在 SkinnedMesh，则把原始场景（绑定姿态 + 骨骼 + 蒙皮权重）整体导出为
 * 二进制 glTF，并归一化到与 importGLTF 相同的包围盒（最长边约 2.5 单位）。
 * 返回 null 表示没有蒙皮内容。
 *
 * 骨架数据随 model.skeletonData 一起写进 sb3；运行时由 three-runtime 用
 * GLTFLoader 重建 SkinnedMesh，并用 AnimationMixer 播放 glTF 动画片段。
 */
export const extractSkeletonAsset = buffer => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(buffer, '', gltf => {
        try {
            const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!root) {
                resolve(null);
                return;
            }
            let hasSkin = false;
            root.traverse(child => {
                if (child.isSkinnedMesh) hasSkin = true;
            });
            if (!hasSkin) {
                resolve(null);
                return;
            }
            root.updateMatrixWorld(true);
            // 手动求静态包围盒：Box3.setFromObject 对 SkinnedMesh 会走骨骼变形路径，
            // 在无渲染环境下不可靠；绑定姿态用几何包围盒即可（与 importGLTF 口径一致）
            const box = new THREE.Box3();
            root.traverse(node => {
                if (!node.isMesh || !node.geometry) return;
                node.geometry.computeBoundingBox();
                const geometryBox = node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld);
                box.union(geometryBox);
            });
            if (box.isEmpty()) {
                resolve(null);
                return;
            }
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z) || 1;
            const scale = 2.5 / maxDim;
            const exporter = new GLTFExporter();
            exporter.parse(root, result => {
                if (!(result instanceof ArrayBuffer)) {
                    reject(new Error('骨架导出失败：未生成二进制数据'));
                    return;
                }
                resolve({
                    glb: bytesToBase64(result),
                    animations: (gltf.animations || []).map(clip => clip.toJSON()),
                    center: [center.x, center.y, center.z],
                    scale
                });
            }, error => reject(error), {binary: true, onlyVisible: false});
        } catch (error) {
            reject(error);
        }
    }, error => reject(error));
});
