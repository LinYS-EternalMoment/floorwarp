import * as THREE from 'three';
import {
    UNIT_PIXELS,
    getModelBounds,
    triangleIndices
} from './model';
import {
    FIXED_PHYSICS_STEP,
    MAX_PHYSICS_STEPS_PER_FRAME,
    attachEngine,
    getCurrentModel,
    getEffectiveWorld,
    getRuntimeOverrides,
    getState,
    is3DTarget,
    readPose,
    stepAnimations,
    stepParticles,
    stepPhysics,
    stepTweens
} from './engine';

import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {SSAOPass} from 'three/examples/jsm/postprocessing/SSAOPass.js';
import {FXAAPass} from 'three/examples/jsm/postprocessing/FXAAPass.js';

const degToRad = deg => (deg * Math.PI) / 180;

/* ---- 骨骼蒙皮：动画 JSON → THREE.AnimationClip ---- */
const buildClipsFromJson = jsons => (Array.isArray(jsons) ? jsons : [])
    .map(json => {
        try {
            if (!json || !Array.isArray(json.tracks)) return null;
            return new THREE.AnimationClip(
                String(json.name || 'glTF 动画'),
                Number(json.duration) || 0.1,
                json.tracks.map(track => THREE.KeyframeTrack.parse(track)).filter(Boolean)
            );
        } catch (e) {
            return null;
        }
    })
    .filter(Boolean);

/* ---- 贴图：按 URL 共享缓存，材质只持有引用 ---- */
const textureCache = new Map();

const loadTexture = url => {
    let entry = textureCache.get(url);
    if (entry) return entry;
    entry = {texture: null, failed: false, waiting: []};
    textureCache.set(url, entry);
    try {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(url, texture => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 4;
            entry.texture = texture;
            entry.failed = false;
            const waiting = entry.waiting.splice(0);
            waiting.forEach(fn => fn(texture));
        }, undefined, () => {
            entry.failed = true;
            entry.waiting.splice(0).forEach(fn => fn(null));
        });
    } catch (e) {
        entry.failed = true;
    }
    return entry;
};

const disposeTextures = () => {
    textureCache.forEach(entry => {
        if (entry.texture) entry.texture.dispose();
    });
    textureCache.clear();
};

// 盒式投影生成 UV：每个面按自身法线的主轴做平面展开（1 贴图 ≈ 2 个世界单位）
const projectUV = (x, y, z, nx, ny, nz, target, offset) => {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    let u;
    let v;
    if (ax >= ay && ax >= az) {
        u = z * (nx >= 0 ? 1 : -1);
        v = y;
    } else if (ay >= ax && ay >= az) {
        u = x;
        v = z * (ny >= 0 ? 1 : -1);
    } else {
        u = x * (nz >= 0 ? 1 : -1);
        v = y;
    }
    target[offset] = (u * 0.5) + 0.5;
    target[offset + 1] = (v * 0.5) + 0.5;
};

const computeFaceNormal = (a, b, c) => {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    return [nx, ny, nz];
};

export const buildGeometry = object => {
    const vertices = object.vertices;
    const triangles = triangleIndices(object.faces);
    const geometry = new THREE.BufferGeometry();
    if (object.smooth) {
        const positions = new Float32Array(vertices.length * 3);
        for (let i = 0; i < vertices.length; i++) {
            positions[i * 3] = vertices[i][0];
            positions[i * 3 + 1] = vertices[i][1];
            positions[i * 3 + 2] = vertices[i][2];
        }
        const indices = [];
        for (const tri of triangles) {
            if (tri[0] >= vertices.length || tri[1] >= vertices.length || tri[2] >= vertices.length) continue;
            indices.push(tri[0], tri[1], tri[2]);
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const smoothNormals = geometry.getAttribute('normal');
        const smoothUV = new Float32Array(vertices.length * 2);
        for (let i = 0; i < vertices.length; i++) {
            const v = vertices[i];
            if (!v) continue;
            projectUV(
                v[0], v[1], v[2],
                smoothNormals.getX(i), smoothNormals.getY(i), smoothNormals.getZ(i),
                smoothUV, i * 2
            );
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(smoothUV, 2));
        geometry.userData.vertMap = null;
    } else {
        const valid = triangles.filter(tri =>
            vertices[tri[0]] && vertices[tri[1]] && vertices[tri[2]]);
        const positions = new Float32Array(valid.length * 9);
        const normals = new Float32Array(valid.length * 9);
        const uvs = new Float32Array(valid.length * 9);
        const vertMap = new Uint32Array(valid.length * 3);
        let offset = 0;
        let uvOffset = 0;
        for (let t = 0; t < valid.length; t++) {
            const tri = valid[t];
            const a = vertices[tri[0]];
            const b = vertices[tri[1]];
            const c = vertices[tri[2]];
            const normal = computeFaceNormal(a, b, c);
            for (const point of [a, b, c]) {
                positions[offset] = point[0];
                positions[offset + 1] = point[1];
                positions[offset + 2] = point[2];
                normals[offset] = normal[0];
                normals[offset + 1] = normal[1];
                normals[offset + 2] = normal[2];
                projectUV(point[0], point[1], point[2], normal[0], normal[1], normal[2], uvs, uvOffset);
                offset += 3;
                uvOffset += 2;
            }
            vertMap[t * 3] = tri[0];
            vertMap[t * 3 + 1] = tri[1];
            vertMap[t * 3 + 2] = tri[2];
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geometry.userData.vertMap = vertMap;
    }
    geometry.computeBoundingSphere();
    return geometry;
};

// Refresh a geometry built by buildGeometry in place after vertex positions changed.
// Topology must be unchanged (same vertex/face counts).
export const updateGeometryFromObject = (geometry, object) => {
    const position = geometry.getAttribute('position');
    if (!position) return;
    const vertices = object.vertices;
    const arr = position.array;
    if (object.smooth) {
        const count = Math.min(vertices.length, arr.length / 3);
        for (let i = 0; i < count; i++) {
            const v = vertices[i];
            arr[i * 3] = v[0];
            arr[i * 3 + 1] = v[1];
            arr[i * 3 + 2] = v[2];
        }
        position.needsUpdate = true;
        geometry.computeVertexNormals();
    } else {
        const normals = geometry.getAttribute('normal');
        const nArr = normals ? normals.array : null;
        const map = geometry.userData.vertMap;
        const triCount = map ? Math.floor(map.length / 3) : 0;
        for (let t = 0; t < triCount; t++) {
            const a = vertices[map[t * 3]];
            const b = vertices[map[t * 3 + 1]];
            const c = vertices[map[t * 3 + 2]];
            if (!a || !b || !c) continue;
            const o = t * 9;
            arr[o] = a[0];
            arr[o + 1] = a[1];
            arr[o + 2] = a[2];
            arr[o + 3] = b[0];
            arr[o + 4] = b[1];
            arr[o + 5] = b[2];
            arr[o + 6] = c[0];
            arr[o + 7] = c[1];
            arr[o + 8] = c[2];
            if (nArr && o + 8 < nArr.length) {
                const normal = computeFaceNormal(a, b, c);
                for (let k = 0; k < 3; k++) {
                    nArr[o + k * 3] = normal[0];
                    nArr[o + k * 3 + 1] = normal[1];
                    nArr[o + k * 3 + 2] = normal[2];
                }
            }
        }
        position.needsUpdate = true;
        if (normals) normals.needsUpdate = true;
    }
    geometry.computeBoundingSphere();
};

const materialClass = state => (
    state && state.materialMode === 'unlit' ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial
);

const applyMaterialSettings = (material, object, state) => {
    const opacity = Math.max(0, Math.min(1, (object.opacity == null ? 1 : object.opacity) *
        ((state && typeof state.opacity === 'number' ? state.opacity : 100) / 100)));
    const textureUrl = state && state.texture ? String(state.texture) : '';
    // 贴图模式下默认用白色，避免默认蓝色给贴图染色；显式设置颜色时仍按颜色着色
    const baseColor = (state && state.colorOverride) ||
        (textureUrl ? '#ffffff' : (object.color || '#4c9aff'));
    material.color.set(baseColor);
    if (!material.userData) material.userData = {};
    if (material.userData.fwTextureUrl !== textureUrl) {
        material.userData.fwTextureUrl = textureUrl;
        material.map = null;
        if (textureUrl) {
            const entry = loadTexture(textureUrl);
            if (entry.texture) {
                material.map = entry.texture;
            } else if (!entry.failed) {
                entry.waiting.push(texture => {
                    if (material.userData.fwTextureUrl !== textureUrl) return;
                    material.map = texture || null;
                    material.needsUpdate = true;
                });
            }
        }
    }
    if ('roughness' in material) {
        material.roughness = state && state.roughnessOverride != null ?
            state.roughnessOverride : (object.roughness == null ? 0.48 : object.roughness);
    }
    if ('metalness' in material) {
        material.metalness = state && state.metalnessOverride != null ?
            state.metalnessOverride : (object.metalness == null ? 0.12 : object.metalness);
    }
    material.flatShading = Boolean(state && state.flatShading);
    material.wireframe = Boolean(state && state.wireframe);
    material.transparent = opacity < 0.999;
    material.opacity = opacity;
    material.depthWrite = opacity >= 0.999;
    if (material.emissive) {
        if (state && state.emissive) {
            material.emissive.set(state.emissive);
            material.emissiveIntensity = 0.9;
        } else {
            material.emissive.setRGB(0, 0, 0);
        }
    }
    material.needsUpdate = true;
    return material;
};

export const buildMaterial = (object, state) => applyMaterialSettings(
    new (materialClass(state))({
        color: 0xffffff,
        side: THREE.DoubleSide
    }),
    object,
    state
);

// 材质变化时原地更新，避免重建几何体（改颜色 / 透明度不再触发几何重建）
const ensureMaterial = (current, object, state) => {
    const Ctor = materialClass(state);
    const wantType = Ctor === THREE.MeshBasicMaterial ? 'MeshBasicMaterial' : 'MeshStandardMaterial';
    if (current && current.type === wantType) {
        return applyMaterialSettings(current, object, state);
    }
    if (current) current.dispose();
    const material = new Ctor({color: 0xffffff, side: THREE.DoubleSide});
    return applyMaterialSettings(material, object, state);
};

const disposeGroup = group => {
    group.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
            if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
            else child.material.dispose();
        }
    });
};

export default class ThreeStageRuntime {
    constructor (canvas, vm) {
        this.canvas = canvas;
        this.vm = vm;
        this.disposed = false;
        this.entries = new Map();
        this.lastTime = 0;
        this.raf = 0;
        attachEngine(vm);
        this.renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.1, 200);
        this.camera.position.set(0, 0, 8.2);
        const projectVector = new THREE.Vector3();
        vm._fwProject = (x, y, z) => {
            projectVector.set(x, y, z).project(this.camera);
            return {x: projectVector.x * 240, y: projectVector.y * 180};
        };
        this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b4a63, 1.1);
        this.scene.add(this.hemiLight);
        this.sunLight = new THREE.DirectionalLight(0xffffff, 2.3);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.camera.left = -8;
        this.sunLight.shadow.camera.right = 8;
        this.sunLight.shadow.camera.top = 8;
        this.sunLight.shadow.camera.bottom = -8;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 40;
        this.sunLight.shadow.bias = -0.0005;
        this.scene.add(this.sunLight);
        this.scene.add(this.sunLight.target);
        const shadowPlane = new THREE.PlaneGeometry(80, 80);
        shadowPlane.rotateX(-Math.PI / 2);
        this.shadowPlane = new THREE.Mesh(
            shadowPlane,
            new THREE.ShadowMaterial({color: 0x000000, opacity: 0.22, transparent: true, depthWrite: false})
        );
        this.shadowPlane.receiveShadow = true;
        this.shadowPlane.position.y = -1.001;
        this.scene.add(this.shadowPlane);
        this.gridHelper = new THREE.GridHelper(24, 24, 0x5f8cff, 0x344563);
        this.gridHelper.material.transparent = true;
        this.gridHelper.material.opacity = 0.6;
        this.gridHelper.material.depthWrite = false;
        this.gridHelper.position.y = -0.998;
        this.gridHelper.visible = false;
        this.scene.add(this.gridHelper);
        this.pointLights = [];
        this.skyDome = this.createSkyDome();
        this.scene.add(this.skyDome);
        this.particlePoints = null;
        this.particleColorCache = new Map();
        this._pixelRatioLimit = 2;
        this.loop = this.loop.bind(this);
        this.raf = requestAnimationFrame(this.loop);
    }

    /**
     * 懒加载 model.skeletonData 里的骨架 GLB，把 SkinnedMesh 场景加进模型组，
     * 并隐藏静态绑定姿态部件（避免 z-fighting）。异步完成后检查 entry 仍有效。
     */
    loadSkeleton (target, model, group) {
        const targetId = target.id;
        const rev = model.__fwRev || 0;
        if (!this.skeletonLoads) this.skeletonLoads = new Map();
        const pending = this.skeletonLoads.get(targetId);
        if (pending) {
            pending.rev = rev;
            return;
        }
        let binary;
        try {
            const raw = atob(model.skeletonData.glb);
            binary = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) binary[i] = raw.charCodeAt(i);
        } catch (e) {
            return;
        }
        const load = new Promise(resolve => {
            const loader = new GLTFLoader();
            loader.parse(binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength), '',
                gltf => resolve(gltf), () => resolve(null));
        });
        const pendingEntry = {rev};
        this.skeletonLoads.set(targetId, pendingEntry);
        load.then(gltf => {
            if (this.skeletonLoads.get(targetId) === pendingEntry) {
                this.skeletonLoads.delete(targetId);
            }
            const entry = this.entries.get(targetId);
            if (!gltf || !gltf.scene || !entry || entry.modelRef !== model) return;
            const sd = model.skeletonData;
            const scale = Number(sd.scale) || 1;
            gltf.scene.scale.setScalar(scale);
            gltf.scene.position.set(
                -(Number(sd.center && sd.center[0]) || 0) * scale,
                -(Number(sd.center && sd.center[1]) || 0) * scale,
                -(Number(sd.center && sd.center[2]) || 0) * scale
            );
            gltf.scene.traverse(child => {
                if (child && child.isMesh) {
                    child.castShadow = true;
                    child.frustumCulled = false; // 蒙皮顶点动态变形，包围球不可靠
                }
            });
            entry.group.add(gltf.scene);
            entry.skeleton = {
                scene: gltf.scene,
                mixer: new THREE.AnimationMixer(gltf.scene),
                clips: buildClipsFromJson(sd.animations)
            };
            // 隐藏静态绑定姿态部件（只隐藏本模型组里的静态网格）
            entry.group.children.forEach(child => {
                if (child !== gltf.scene && child.userData && child.userData.fwObject) {
                    child.visible = false;
                }
            });
        }).catch(() => {});
    }

    /** 骨骼片段播放：把引擎时间轴的时间同步给 AnimationMixer */
    stepSkeleton (target, entry) {
        const skeleton = entry && entry.skeleton;
        if (!skeleton || !skeleton.mixer) return;
        const anim = target.fwAnim;
        const clip = anim && anim.clip;
        if (!anim || !clip || !clip.skeletal) return;
        try {
            skeleton.mixer.setTime(Math.max(0, anim.time), 0);
        } catch (e) {
            // 时间轴与剪辑不一致时静默跳过
        }
    }

    syncEntry (target) {
        const state = getState(target);
        const model = getCurrentModel(target);
        if (!state || !model) return null;
        let entry = this.entries.get(target.id);
        const modelRev = model.__fwRev || 0;
        // 材质签名只包含少量标量，取代原先每帧对整份模型做 JSON 序列化
        const matSig = `${state.colorOverride || ''}|${state.opacity}` +
            `|${state.roughnessOverride == null ? '' : state.roughnessOverride}` +
            `|${state.metalnessOverride == null ? '' : state.metalnessOverride}` +
            `|${state.wireframe ? 1 : 0}|${state.flatShading ? 1 : 0}` +
            `|${state.emissive || ''}|${state.materialMode || 'standard'}` +
            `|${state.texture || ''}`;
        if (!entry || entry.modelRef !== model || entry.modelRev !== modelRev) {
            if (entry) {
                this.scene.remove(entry.group);
                disposeGroup(entry.group);
            }
            const group = new THREE.Group();
            for (const object of model.objects) {
                if (!object.visible || !object.faces.length || !object.vertices.length) continue;
                const geometry = buildGeometry(object);
                const material = buildMaterial(object, state);
                const mesh = new THREE.Mesh(geometry, material);
                mesh.userData.fwObject = object;
                mesh.position.set(object.position[0], object.position[1], object.position[2]);
                mesh.rotation.set(
                    degToRad(object.rotation[0]),
                    degToRad(object.rotation[1]),
                    degToRad(object.rotation[2]),
                    'XYZ'
                );
                mesh.scale.set(object.scale[0], object.scale[1], object.scale[2]);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                group.add(mesh);
            }
            if (model.skeletonData && model.skeletonData.glb) {
                this.loadSkeleton(target, model, group);
            }
            this.scene.add(group);
            entry = {
                group,
                modelRef: model,
                modelRev,
                matSig,
                // 模型包围盒只在结构变化时计算一次，不再每帧遍历顶点
                modelBounds: getModelBounds(model),
                label: null,
                labelKey: ''
            };
            this.entries.set(target.id, entry);
        } else if (entry.matSig !== matSig) {
            entry.matSig = matSig;
            entry.group.traverse(child => {
                if (!child.isMesh || !child.userData.fwObject) return;
                child.material = ensureMaterial(child.material, child.userData.fwObject, state);
            });
        }
        const pose = readPose(target);
        this.stepSkeleton(target, entry);
        entry.group.visible = pose.visible && state.visible3d !== false;
        entry.group.position.set(pose.x, pose.y, pose.z);
        entry.group.rotation.set(degToRad(pose.rx), degToRad(pose.ry), degToRad(pose.rz), 'XYZ');
        entry.group.scale.setScalar(pose.scale);
        const bounds = entry.modelBounds;
        const scaleAbs = Math.abs(pose.scale);
        const support = Math.max(0.05, -bounds.min[1] * scaleAbs);
        const hx = Math.max(0.05, (Math.max(Math.abs(bounds.min[0]), Math.abs(bounds.max[0]))) * scaleAbs);
        const hz = Math.max(0.05, (Math.max(Math.abs(bounds.min[2]), Math.abs(bounds.max[2]))) * scaleAbs);
        const hy = Math.max(0.05, (Math.max(Math.abs(bounds.min[1]), Math.abs(bounds.max[1]))) * scaleAbs);
        target._fwBounds = {hx, hy: support, hz, halfY: hy};
        this.syncLabel(entry, state);
        return entry;
    }

    syncLabel (entry, state) {
        const label = state.label3d;
        if (!label || !label.text) {
            if (entry.label) entry.label.visible = false;
            return;
        }
        const key = `${label.text}|${label.color}|${label.size}`;
        if (entry.labelKey !== key) {
            entry.labelKey = key;
            if (entry.label) {
                entry.group.remove(entry.label);
                if (entry.label.material.map) entry.label.material.map.dispose();
                entry.label.material.dispose();
            }
            const material = new THREE.SpriteMaterial({
                map: this.makeLabelTexture(label),
                transparent: true,
                depthWrite: false
            });
            const sprite = new THREE.Sprite(material);
            sprite.scale.set(label.size * 2, label.size * 0.5, 1);
            sprite.renderOrder = 5;
            entry.label = sprite;
            entry.group.add(sprite);
        }
        const bounds = entry.modelBounds;
        entry.label.position.set(0, Math.max(0, bounds.max[1]) + label.size * 0.4, 0);
        entry.label.visible = true;
    }

    makeLabelTexture (label) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.font = '64px "Segoe UI", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(label.text);
        const width = Math.min(canvas.width - 12, Math.max(72, metrics.width + 44));
        const left = (canvas.width - width) / 2;
        ctx.fillStyle = 'rgba(16, 16, 26, 0.62)';
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(left, 16, width, 96, 30);
        } else {
            ctx.rect(left, 16, width, 96);
        }
        ctx.fill();
        ctx.fillStyle = label.color || '#ffffff';
        ctx.fillText(label.text, canvas.width / 2, canvas.height / 2);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        return texture;
    }

    createSkyDome () {
        const geometry = new THREE.SphereGeometry(120, 24, 16);
        const material = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: {
                topColor: {value: new THREE.Color('#6ea8ff')},
                bottomColor: {value: new THREE.Color('#dfe9ff')}
            },
            vertexShader: [
                'varying vec3 vLocal;',
                'void main () {',
                '  vLocal = position;',
                '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
                '}'
            ].join('\n'),
            fragmentShader: [
                'uniform vec3 topColor;',
                'uniform vec3 bottomColor;',
                'varying vec3 vLocal;',
                'void main () {',
                '  float h = clamp(normalize(vLocal).y * 0.5 + 0.5, 0.0, 1.0);',
                '  gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.85)), 1.0);',
                '}'
            ].join('\n')
        });
        const dome = new THREE.Mesh(geometry, material);
        // 天空是背景色，不参与 ACES 色调映射，否则渐变会被压暗
        material.toneMapped = false;
        dome.frustumCulled = false;
        dome.renderOrder = -10;
        dome.visible = false;
        return dome;
    }

    syncLights (lights) {
        while (this.pointLights.length < lights.length && this.pointLights.length < 8) {
            const light = new THREE.PointLight(0xffffff, 1, 14, 1);
            this.scene.add(light);
            this.pointLights.push(light);
        }
        while (this.pointLights.length > lights.length) {
            const light = this.pointLights.pop();
            this.scene.remove(light);
            light.dispose();
        }
        lights.forEach((data, index) => {
            const light = this.pointLights[index];
            if (!light) return;
            light.color.set(data.color || '#ffffff');
            light.intensity = Math.max(0, data.intensity == null ? 1.2 : data.intensity);
            light.distance = Math.max(0, data.distance == null ? 14 : data.distance);
            light.position.set(data.x || 0, data.y == null ? 3 : data.y, data.z || 0);
        });
    }

    syncParticles () {
        const list = (this.vm && this.vm.fwParticles) || [];
        if (!list.length && !this.particlePoints) return;
        if (!this.particlePoints) {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2000 * 3), 3));
            geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(2000 * 3), 3));
            const material = new THREE.PointsMaterial({
                size: 0.12,
                vertexColors: true,
                transparent: true,
                opacity: 0.95,
                depthWrite: false
            });
            const points = new THREE.Points(geometry, material);
            points.frustumCulled = false;
            this.scene.add(points);
            this.particlePoints = points;
        }
        const points = this.particlePoints;
        const position = points.geometry.getAttribute('position');
        const color = points.geometry.getAttribute('color');
        const count = Math.min(list.length, 2000);
        for (let i = 0; i < count; i++) {
            const p = list[i];
            position.array[i * 3] = p.x;
            position.array[i * 3 + 1] = p.y;
            position.array[i * 3 + 2] = p.z;
            let rgb = this.particleColorCache.get(p.color);
            if (!rgb) {
                const parsed = new THREE.Color(p.color || '#ffffff');
                rgb = [parsed.r, parsed.g, parsed.b];
                if (this.particleColorCache.size > 256) this.particleColorCache.clear();
                this.particleColorCache.set(p.color, rgb);
            }
            color.array[i * 3] = rgb[0];
            color.array[i * 3 + 1] = rgb[1];
            color.array[i * 3 + 2] = rgb[2];
        }
        position.needsUpdate = true;
        color.needsUpdate = true;
        points.geometry.setDrawRange(0, count);
        points.visible = count > 0;
    }

    followTarget (name) {
        if (!name) return null;
        try {
            const target = this.vm.runtime.getSpriteTargetByName(name);
            return target && is3DTarget(target) ? target : null;
        } catch (e) {
            return null;
        }
    }

    /** 按世界设置重建后处理链（签名变化才重建，避免每帧开销） */
    applyPostSettings (world) {
        const sig = `${world.postBloom ? 1 : 0}|${Math.round((world.postBloomStrength || 0) * 100)}` +
            `|${world.postSSAO ? 1 : 0}|${world.postFXAA ? 1 : 0}`;
        if (sig === this._postSig) return;
        this._postSig = sig;
        if (this.composer) {
            this.composer.passes.forEach(pass => {
                if (pass.dispose) pass.dispose();
            });
            this.composer.dispose();
            this.composer = null;
        }
        if (!world.postBloom && !world.postSSAO && !world.postFXAA) return;
        const size = new THREE.Vector2();
        this.renderer.getSize(size);
        const composer = new EffectComposer(this.renderer);
        composer.addPass(new RenderPass(this.scene, this.camera));
        if (world.postSSAO) {
            const ssao = new SSAOPass(this.scene, this.camera, size.x, size.y);
            ssao.kernelRadius = 0.6;
            ssao.minDistance = 0.002;
            ssao.maxDistance = 0.12;
            composer.addPass(ssao);
        }
        if (world.postBloom) {
            composer.addPass(new UnrealBloomPass(
                size.clone(),
                Math.max(0, world.postBloomStrength || 0.6),
                0.4, // radius
                0.85 // threshold
            ));
        }
        if (world.postFXAA) {
            composer.addPass(new FXAAPass());
        }
        composer.addPass(new OutputPass());
        this.composer = composer;
    }

    applyWorld () {
        const world = getEffectiveWorld(this.vm);
        this.applyPostSettings(world);
        const camera = this.camera;
        camera.fov = world.cameraFov;
        camera.updateProjectionMatrix();
        if (world.cameraFree) {
            const pos = world.cameraPos || [0, 0, 8.2];
            const target = world.cameraTarget || [0, 0, 0];
            camera.position.set(pos[0], pos[1], pos[2]);
            camera.lookAt(target[0], target[1], target[2]);
        } else {
            const follow = this.followTarget(world.cameraFollow);
            const focus = follow ? [
                follow.x / UNIT_PIXELS,
                follow.y / UNIT_PIXELS,
                getState(follow).z
            ] : [0, 0, 0];
            const yaw = degToRad(world.cameraYaw || 0);
            const pitch = degToRad(world.cameraPitch || 0);
            const distance = world.cameraDistance;
            camera.position.set(
                focus[0] + distance * Math.sin(yaw) * Math.cos(pitch),
                focus[1] + distance * Math.sin(pitch),
                focus[2] + distance * Math.cos(yaw) * Math.cos(pitch)
            );
            camera.lookAt(focus[0], focus[1], focus[2]);
        }
        const shake = world.cameraShake;
        if (shake && shake.until > Date.now()) {
            const remain = Math.max(0, (shake.until - Date.now()) / Math.max(1, shake.duration));
            const amount = Math.max(0, shake.intensity) * remain;
            camera.position.x += (Math.random() * 2 - 1) * amount;
            camera.position.y += (Math.random() * 2 - 1) * amount;
            camera.position.z += (Math.random() * 2 - 1) * amount;
        }
        if (world.fog) {
            if (!this.scene.fog || !(this.scene.fog instanceof THREE.FogExp2)) {
                this.scene.fog = new THREE.FogExp2(world.fogColor || '#c9d6ea', world.fogDensity || 0.04);
            } else {
                this.scene.fog.color.set(world.fogColor || '#c9d6ea');
                this.scene.fog.density = world.fogDensity || 0.04;
            }
        } else if (this.scene.fog) {
            this.scene.fog = null;
        }
        this.hemiLight.intensity = Math.max(0, world.ambient) * 1.7;
        this.hemiLight.color.set(world.ambientColor || '#ffffff');
        if (world.backgroundColor) {
            this.renderer.setClearColor(new THREE.Color(world.backgroundColor), 1);
        } else {
            this.renderer.setClearColor(0x000000, 0);
        }
        const sun = this.sunLight;
        sun.intensity = Math.max(0, world.sunIntensity);
        sun.color.set(world.sunColor || '#ffffff');
        const direction = world.sunDirection || [-0.45, 1, 0.65];
        const length = Math.sqrt(direction[0] ** 2 + direction[1] ** 2 + direction[2] ** 2) || 1;
        sun.position.set(
            (direction[0] / length) * 14,
            (direction[1] / length) * 14,
            (direction[2] / length) * 14
        );
        sun.target.position.set(0, 0, 0);
        const groundY = typeof world.groundY === 'number' ? world.groundY : -1.0;
        this.shadowPlane.position.y = groundY - 0.002;
        this.shadowPlane.material.opacity = world.showShadow === false ? 0 : 0.22;
        this.shadowPlane.visible = world.showShadow !== false;
        this.gridHelper.position.y = groundY + 0.003;
        this.gridHelper.visible = Boolean(world.groundVisible);

        this.syncLights(Array.isArray(world.lights) ? world.lights : []);

        const hasSky = Boolean(world.skyTop || world.skyBottom);
        this.skyDome.visible = hasSky;
        if (hasSky) {
            this.skyDome.material.uniforms.topColor.value.set(world.skyTop || '#6ea8ff');
            this.skyDome.material.uniforms.bottomColor.value.set(world.skyBottom || '#dfe9ff');
            this.skyDome.position.copy(camera.position);
        }

        const quality = Math.max(0, Math.min(2, typeof world.shadowQuality === 'number' ? world.shadowQuality : 1));
        const shadowsOn = quality > 0 && world.showShadow !== false;
        this.sunLight.castShadow = shadowsOn;
        const shadowSize = quality >= 2 ? 2048 : 1024;
        if (this.sunLight.shadow.mapSize.x !== shadowSize) {
            this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
            if (this.sunLight.shadow.map) {
                this.sunLight.shadow.map.dispose();
                this.sunLight.shadow.map = null;
            }
        }
        this._pixelRatioLimit = Math.max(0.5, Math.min(3,
            typeof world.pixelRatioLimit === 'number' ? world.pixelRatioLimit : 2));
    }

    loop (now) {
        if (this.disposed) return;
        this.raf = requestAnimationFrame(this.loop);
        const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000 || 0));
        this.lastTime = now;
        const metrics = getRuntimeOverrides(this.vm);
        metrics.deltaTime = dt;
        const instantFps = 1 / Math.max(dt, 0.001);
        metrics.fps = metrics.fps ? metrics.fps * 0.92 + instantFps * 0.08 : instantFps;
        const runtime = this.vm.runtime;
        const running = Boolean(runtime && runtime.threads && runtime.threads.length > 0);
        if (running) {
            // 物理固定步长（1/60 秒），与渲染帧率解耦，高刷屏与掉帧时结果一致
            this.physicsAcc = (this.physicsAcc || 0) + dt;
            const physicsStart = performance.now();
            let steps = 0;
            const boundsProvider = target => target._fwBounds || {hx: 1, hy: 1, hz: 1};
            while (this.physicsAcc >= FIXED_PHYSICS_STEP && steps < MAX_PHYSICS_STEPS_PER_FRAME) {
                stepPhysics(this.vm, FIXED_PHYSICS_STEP, boundsProvider);
                this.physicsAcc -= FIXED_PHYSICS_STEP;
                steps++;
            }
            if (steps >= MAX_PHYSICS_STEPS_PER_FRAME) this.physicsAcc = 0;
            metrics.physicsMs = performance.now() - physicsStart;
            metrics.physicsSteps = steps;
        } else {
            this.physicsAcc = 0;
            metrics.physicsMs = 0;
            metrics.physicsSteps = 0;
        }
        stepTweens(this.vm, dt);
        stepAnimations(this.vm, dt);
        stepParticles(this.vm, dt);
        this.syncParticles();
        const alive = new Set();
        for (const target of runtime ? runtime.targets : []) {
            if (!is3DTarget(target)) continue;
            alive.add(target.id);
            this.syncEntry(target);
        }
        for (const [id, entry] of this.entries) {
            if (!alive.has(id)) {
                this.scene.remove(entry.group);
                disposeGroup(entry.group);
                this.entries.delete(id);
            }
        }
        this.applyWorld();
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;
        if (width > 0 && height > 0) {
            const dpr = Math.min(window.devicePixelRatio || 1, this._pixelRatioLimit || 2);
            const pixelWidth = Math.round(width * dpr);
            const pixelHeight = Math.round(height * dpr);
            if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
                this.renderer.setPixelRatio(dpr);
                this.renderer.setSize(width, height, false);
                if (this.composer) {
                    this.composer.setSize(width, height);
                    this._postSig = null; // 下一帧按新尺寸重建后处理链（FXAA/SSAO 依赖像素尺寸）
                }
            }
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
        }
        // 监视器读数：灯光 / 粒子 / 对象计数每帧更新，渲染耗时与绘制调用在绘制后回填
        metrics.lights = this.pointLights.length;
        metrics.particles = Array.isArray(this.vm.fwParticles) ? this.vm.fwParticles.length : 0;
        metrics.objects3D = this.entries.size;
        // 2D 项目没有 3D 内容时跳过整帧绘制，编辑时不再为空的 3D 画布付 GPU 开销
        const hasScene = this.entries.size > 0 ||
            (this.vm.fwParticles && this.vm.fwParticles.length > 0) ||
            this.skyDome.visible ||
            this.gridHelper.visible;
        if (!hasScene) {
            metrics.drawCalls = 0;
            metrics.triangles = 0;
            metrics.renderMs = 0;
            if (this._hadScene) {
                this.renderer.clear(true, true, true);
                this._hadScene = false;
            }
            return;
        }
        this._hadScene = true;
        const renderStart = performance.now();
        if (this.composer) {
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }
        metrics.renderMs = performance.now() - renderStart;
        const info = this.renderer.info;
        metrics.drawCalls = info.render.calls;
        metrics.triangles = info.render.triangles;
        metrics.geometries = info.memory.geometries;
        metrics.textures = info.memory.textures;
    }

    dispose () {
        this.disposed = true;
        cancelAnimationFrame(this.raf);
        for (const entry of this.entries.values()) {
            this.scene.remove(entry.group);
            disposeGroup(entry.group);
        }
        this.entries.clear();
        this.pointLights.forEach(light => this.scene.remove(light));
        this.pointLights.length = 0;
        if (this.particlePoints) {
            this.scene.remove(this.particlePoints);
            this.particlePoints.geometry.dispose();
            this.particlePoints.material.dispose();
            this.particlePoints = null;
        }
        this.skyDome.geometry.dispose();
        this.skyDome.material.dispose();
        this.gridHelper.geometry.dispose();
        this.gridHelper.material.dispose();
        this.shadowPlane.geometry.dispose();
        this.shadowPlane.material.dispose();
        try {
            delete this.vm._fwProject;
        } catch (e) {
            // ignore
        }
        this.renderer.dispose();
        disposeTextures();
        try {
            this.renderer.forceContextLoss();
        } catch (e) {
            // ignore
        }
    }
}

export {THREE, degToRad, UNIT_PIXELS};
