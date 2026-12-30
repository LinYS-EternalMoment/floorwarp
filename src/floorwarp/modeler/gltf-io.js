import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {createObject} from '../model.js';
import {buildGeometry, buildMaterial} from '../three-runtime.js';

const round = (value, digits = 4) => {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
};

const MAX_FACES_PER_MESH = 60000;

/**
 * Parse a .glb / .gltf ArrayBuffer into FloorWarp model objects.
 * All meshes are baked into world space, welded, centered and normalized
 * so the largest dimension is about 2.5 units.
 */
export const importGLTF = (buffer, fileName = '模型') => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(buffer, '', gltf => {
        try {
            const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            if (!root) {
                reject(new Error('模型中没有可用的场景'));
                return;
            }
            root.updateMatrixWorld(true);
            const objects = [];
            const corner = new THREE.Vector3();
            root.traverse(child => {
                if (!child.isMesh || !child.geometry) return;
                const geometry = child.geometry;
                const position = geometry.getAttribute('position');
                if (!position || position.count === 0) return;
                const index = geometry.getIndex();
                const vertices = [];
                const faces = [];
                const lookup = new Map();
                const addVertex = srcIndex => {
                    const key = index ? srcIndex : -1;
                    if (index && lookup.has(key)) return lookup.get(key);
                    corner.fromBufferAttribute(position, srcIndex).applyMatrix4(child.matrixWorld);
                    const px = round(corner.x);
                    const py = round(corner.y);
                    const pz = round(corner.z);
                    const posKey = `${px},${py},${pz}`;
                    if (lookup.has(posKey)) {
                        if (!index) return lookup.get(posKey);
                    }
                    vertices.push([px, py, pz]);
                    const newIndex = vertices.length - 1;
                    lookup.set(posKey, newIndex);
                    if (index) lookup.set(key, newIndex);
                    return newIndex;
                };
                const pushTriangle = (a, b, c) => {
                    if (faces.length >= MAX_FACES_PER_MESH) return;
                    const ia = addVertex(a);
                    const ib = addVertex(b);
                    const ic = addVertex(c);
                    if (ia !== ib && ib !== ic && ia !== ic) faces.push([ia, ib, ic]);
                };
                if (index) {
                    const triCount = Math.floor(index.count / 3);
                    for (let t = 0; t < triCount; t++) {
                        pushTriangle(index.getX(t * 3), index.getX(t * 3 + 1), index.getX(t * 3 + 2));
                    }
                } else {
                    const triCount = Math.floor(position.count / 3);
                    for (let t = 0; t < triCount; t++) {
                        pushTriangle(t * 3, t * 3 + 1, t * 3 + 2);
                    }
                }
                if (!faces.length) return;
                const material = Array.isArray(child.material) ? child.material[0] : child.material;
                const object = createObject('cube');
                object.id = `obj_${Date.now().toString(36)}_${objects.length}_${Math.random().toString(36).slice(2, 6)}`;
                object.name = child.name || `${fileName} 部件 ${objects.length + 1}`;
                object.primitive = 'imported';
                object.vertices = vertices;
                object.faces = faces;
                object.smooth = Boolean(index);
                object.color = material && material.color ? `#${material.color.getHexString()}` : '#4c9aff';
                object.roughness = material && typeof material.roughness === 'number' ? material.roughness : 0.5;
                object.metalness = material && typeof material.metalness === 'number' ? material.metalness : 0.1;
                object.opacity = material && material.transparent && typeof material.opacity === 'number' ?
                    material.opacity : 1;
                object.position = [0, 0, 0];
                object.rotation = [0, 0, 0];
                object.scale = [1, 1, 1];
                object.visible = true;
                objects.push(object);
            });
            if (!objects.length) {
                reject(new Error('模型中没有网格'));
                return;
            }
            const min = [Infinity, Infinity, Infinity];
            const max = [-Infinity, -Infinity, -Infinity];
            objects.forEach(object => {
                object.vertices.forEach(vertex => {
                    for (let axis = 0; axis < 3; axis++) {
                        if (vertex[axis] < min[axis]) min[axis] = vertex[axis];
                        if (vertex[axis] > max[axis]) max[axis] = vertex[axis];
                    }
                });
            });
            const center = [0, 1, 2].map(axis => (min[axis] + max[axis]) / 2);
            const size = [0, 1, 2].map(axis => max[axis] - min[axis]);
            const maxDim = Math.max(size[0], size[1], size[2]) || 1;
            const scale = 2.5 / maxDim;
            objects.forEach(object => {
                object.vertices = object.vertices.map(vertex => [
                    round((vertex[0] - center[0]) * scale),
                    round((vertex[1] - center[1]) * scale),
                    round((vertex[2] - center[2]) * scale)
                ]);
            });
            resolve(objects);
        } catch (error) {
            reject(error);
        }
    }, error => reject(error));
});

/**
 * Export a FloorWarp model as binary glTF (.glb).
 */
export const exportGLB = model => new Promise((resolve, reject) => {
    if (!model || !Array.isArray(model.objects)) {
        reject(new Error('没有可导出的模型'));
        return;
    }
    const group = new THREE.Group();
    group.name = model.name || 'FloorWarpModel';
    model.objects.forEach(object => {
        if (!object.visible || !object.faces.length || !object.vertices.length) return;
        const geometry = buildGeometry(object);
        const material = buildMaterial(object, null);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = object.name || 'part';
        mesh.position.set(object.position[0], object.position[1], object.position[2]);
        mesh.rotation.set(
            (object.rotation[0] * Math.PI) / 180,
            (object.rotation[1] * Math.PI) / 180,
            (object.rotation[2] * Math.PI) / 180,
            'XYZ'
        );
        mesh.scale.set(object.scale[0], object.scale[1], object.scale[2]);
        mesh.updateMatrix();
        group.add(mesh);
    });
    if (!group.children.length) {
        reject(new Error('模型为空，无法导出'));
        return;
    }
    const exporter = new GLTFExporter();
    exporter.parse(group, result => {
        if (result instanceof ArrayBuffer) {
            resolve(result);
        } else {
            reject(new Error('导出失败：未生成二进制数据'));
        }
    }, error => reject(error), {binary: true, onlyVisible: false});
});
