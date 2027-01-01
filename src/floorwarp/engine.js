import {emptySprite} from '../lib/empty-assets';
import {
    DEFAULT_GROUND_Y,
    UNIT_PIXELS,
    create3DData,
    createObject,
    uid
} from './model';

export const DEFAULT_WORLD = {
    cameraFov: 40,
    cameraDistance: 8.2,
    cameraYaw: 0,
    cameraPitch: 0,
    cameraFree: false,
    cameraPos: [0, 0, 8.2],
    cameraTarget: [0, 0, 0],
    ambient: 0.65,
    ambientColor: '#ffffff',
    sunIntensity: 2.3,
    sunColor: '#ffffff',
    sunDirection: [-0.45, 1, 0.65],
    backgroundColor: null,
    groundVisible: false,
    groundY: DEFAULT_GROUND_Y,
    showShadow: true,
    fog: false,
    fogColor: '#c9d6ea',
    fogDensity: 0.04,
    cameraFollow: null,
    worldGravity: 9.8,
    timeScale: 1,
    shadowQuality: 1,
    pixelRatioLimit: 2,
    skyTop: null,
    skyBottom: null,
    particleGravity: 6,
    postBloom: false,
    postBloomStrength: 0.6,
    postSSAO: false,
    postFXAA: false,
    lights: []
};

const attachedVMs = new WeakSet();

const toNumber = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const get3DData = target => {
    if (!target || !target.sprite || !target.sprite.fw3d) return null;
    const data = target.sprite.fw3d;
    if (!Array.isArray(data.models)) return null;
    return data;
};

export const is3DTarget = target => Boolean(get3DData(target));

export const getCurrentModel = target => {
    const data = get3DData(target);
    if (!data) return null;
    const state = getState(target);
    const index = clamp(state.modelIndex, 0, data.models.length - 1);
    return data.models[index];
};

// 模型内容变更时递增版本号，渲染层据此判断是否需要重建几何，
// 避免每帧 JSON.stringify 整个模型（顶点数组）做差异比较。
export const bumpModel = model => {
    if (!model) return model;
    model.__fwRev = (model.__fwRev || 0) + 1;
    return model;
};

export const getWorld = vm => {
    if (!vm.fwWorld) {
        vm.fwWorld = {
            ...DEFAULT_WORLD,
            sunDirection: [...DEFAULT_WORLD.sunDirection],
            lights: []
        };
    }
    const world = vm.fwWorld;
    Object.keys(DEFAULT_WORLD).forEach(key => {
        if (typeof world[key] === 'undefined') {
            world[key] = Array.isArray(DEFAULT_WORLD[key]) ?
                DEFAULT_WORLD[key].map(item => (item && typeof item === 'object' ? {...item} : item)) : DEFAULT_WORLD[key];
        }
    });
    if (!Array.isArray(world.lights)) world.lights = [];
    return world;
};

export const getRuntimeOverrides = vm => {
    if (!vm.fwWorldRuntime) vm.fwWorldRuntime = {};
    return vm.fwWorldRuntime;
};

// 物理固定步长：与渲染帧率解耦，掉帧或高刷屏下结果一致
export const FIXED_PHYSICS_STEP = 1 / 60;
export const MAX_PHYSICS_STEPS_PER_FRAME = 8;

// 运行时监视器读数（Godot Monitors 的最小版本）：渲染/物理/场景计数
export const readMonitorStats = vm => {
    const overrides = getRuntimeOverrides(vm);
    const runtime = vm && vm.runtime ? vm.runtime : {};
    const targets = Array.isArray(runtime.targets) ? runtime.targets : [];
    let objects3D = 0;
    let physicsBodies = 0;
    let sprites = 0;
    let clones = 0;
    for (const target of targets) {
        if (!target) continue;
        if (target.isOriginal === false) clones++;
        if (!target.sprite || target.isStage) continue;
        sprites++;
        if (!is3DTarget(target)) continue;
        objects3D++;
        const state = target.fwState;
        if (state && (state.solid || state.physics)) physicsBodies++;
    }
    return {
        fps: toNumber(overrides.fps, 0),
        frameMs: toNumber(overrides.deltaTime, 0) * 1000,
        physicsMs: toNumber(overrides.physicsMs, 0),
        physicsSteps: toNumber(overrides.physicsSteps, 0),
        renderMs: toNumber(overrides.renderMs, 0),
        drawCalls: toNumber(overrides.drawCalls, 0),
        triangles: toNumber(overrides.triangles, 0),
        geometries: toNumber(overrides.geometries, 0),
        textures: toNumber(overrides.textures, 0),
        lights: toNumber(overrides.lights, 0),
        particles: Array.isArray(vm.fwParticles) ? vm.fwParticles.length : 0,
        objects3D,
        physicsBodies,
        sprites,
        clones,
        threads: Array.isArray(runtime.threads) ? runtime.threads.length : 0,
        running: Boolean(runtime.threads && runtime.threads.length > 0),
        fixedStepMs: FIXED_PHYSICS_STEP * 1000
    };
};

export const getEffectiveWorld = vm => {
    const base = getWorld(vm);
    const overrides = getRuntimeOverrides(vm);
    return {
        ...base,
        ...overrides,
        sunDirection: overrides.sunDirection || base.sunDirection,
        cameraPos: overrides.cameraPos || base.cameraPos,
        cameraTarget: overrides.cameraTarget || base.cameraTarget
    };
};

export const setWorldValues = (vm, values) => {
    const world = getWorld(vm);
    Object.assign(world, values);
    if (!vm.fwStageTarget && vm.runtime && typeof vm.runtime.getTargetForStage === 'function') {
        vm.fwStageTarget = vm.runtime.getTargetForStage();
    }
    if (vm.fwStageTarget && vm.fwStageTarget.sprite) {
        vm.fwStageTarget.sprite.fwWorld = {
            ...world,
            sunDirection: [...(world.sunDirection || [])],
            lights: (world.lights || []).map(light => ({...light}))
        };
        vm._fwSyncedWorldRef = vm.fwStageTarget.sprite.fwWorld;
    }
    notify(vm);
};

export const syncWorldFromStage = vm => {
    const stage = vm.runtime && vm.runtime.getTargetForStage && vm.runtime.getTargetForStage();
    if (stage) {
        vm.fwStageTarget = stage;
        if (stage.sprite && stage.sprite.fwWorld) {
            vm.fwWorld = {
                ...DEFAULT_WORLD,
                ...stage.sprite.fwWorld,
                sunDirection: [...(stage.sprite.fwWorld.sunDirection || DEFAULT_WORLD.sunDirection)]
            };
        } else {
            // 新项目没有保存世界设置时回到默认值，避免上一个项目的天空 / 地面 / 灯光残留
            vm.fwWorld = {
                ...DEFAULT_WORLD,
                sunDirection: [...DEFAULT_WORLD.sunDirection],
                lights: []
            };
        }
    }
};

export const getState = target => {
    const data = get3DData(target);
    if (!data) return null;
    if (!target.fwState) {
        const transform = data.transform || {};
        target.fwState = {
            z: toNumber(transform.z, 0),
            rx: toNumber(transform.rx, 0),
            ry: toNumber(transform.ry, 0),
            rz: toNumber(transform.rz, 0),
            vx: 0,
            vy: 0,
            vz: 0,
            gravity: target.runtime && typeof target.runtime._fwWorldGravity === 'number' ?
                target.runtime._fwWorldGravity : 9.8,
            bounce: 0.35,
            friction: 0,
            airDrag: 0.5,
            mass: 1,
            ground: DEFAULT_GROUND_Y,
            physics: false,
            solid: false,
            onGround: false,
            modelIndex: clamp(toNumber(data.currentModel, 0), 0, data.models.length - 1),
            scale3d: 100,
            colorOverride: null,
            roughnessOverride: null,
            metalnessOverride: null,
            emissive: null,
            wireframe: false,
            flatShading: false,
            materialMode: 'standard',
            label3d: null,
            opacity: 100,
            texture: null,
            visible3d: true,
            layer: 0,
            collisionMask: DEFAULT_COLLISION_MASK
        };
    }
    return target.fwState;
};

export const resetTargetRuntime = target => {
    delete target.fwState;
    if (is3DTarget(target)) getState(target);
};

export const resetRuntime = vm => {
    vm.fwWorldRuntime = {};
    vm.fwParticles = [];
    const targets = vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
    targets.forEach(target => {
        if (is3DTarget(target)) {
            target.fwTween = null;
            target.fwAnim = null;
            resetTargetRuntime(target);
        }
    });
    vm.fwPhysicsActive = false;
};

export const notify = (vm, options = {}) => {
    if (!vm) return;
    if (options.projectChanged) {
        try {
            if (vm.runtime && typeof vm.runtime.emitProjectChanged === 'function') {
                vm.runtime.emitProjectChanged();
            } else if (typeof vm.emit === 'function') {
                vm.emit('PROJECT_CHANGED');
            }
        } catch (e) {
            // ignore
        }
    }
    try {
        vm.emit('FLOORWARP_UPDATE');
    } catch (e) {
        // ignore
    }
    try {
        if (vm.runtime && vm.runtime.requestRedraw) vm.runtime.requestRedraw();
    } catch (e) {
        // ignore
    }
};

export const attachEngine = vm => {
    if (!vm || attachedVMs.has(vm)) return;
    attachedVMs.add(vm);
    getWorld(vm);
    syncWorldFromStage(vm);
    const onReset = () => {
        syncWorldFromStage(vm);
        resetRuntime(vm);
        notify(vm);
    };
    vm.on('PROJECT_START', onReset);
    vm.on('PROJECT_STOP_ALL', onReset);
    // 打开另一个项目时同步世界设置，没存过世界设置的项目回到默认值
    if (vm.runtime && typeof vm.runtime.on === 'function') {
        vm.runtime.on('PROJECT_LOADED', () => {
            vm._fwSyncedWorldRef = null;
            syncWorldFromStage(vm);
            resetRuntime(vm);
            notify(vm);
        });
    }
    vm.on('targetsUpdate', () => {
        const stage = vm.runtime && vm.runtime.getTargetForStage && vm.runtime.getTargetForStage();
        const stageWorld = stage && stage.sprite && stage.sprite.fwWorld;
        if (stageWorld && vm._fwSyncedWorldRef !== stageWorld) {
            vm._fwSyncedWorldRef = stageWorld;
            syncWorldFromStage(vm);
        }
        vm.emit('FLOORWARP_UPDATE');
    });
};

const emitLandedSignal = (vm, target) => {
    try {
        if (vm.runtime && typeof vm.runtime.startHats === 'function') {
            vm.runtime.startHats('floorwarp3d_whenLanded', {}, target);
        }
    } catch (e) {
        // ignore
    }
};

export const create3DSprite = async (vm, options = {}) => {
    const shape = options.shape || 'cube';
    const name = options.name || '3D 角色';
    const spriteJSON = emptySprite(name, 'Pop', '3D 造型 1');
    spriteJSON.scratchX = 0;
    spriteJSON.scratchY = 0;
    spriteJSON.scale = 1;
    spriteJSON.direction = 90;
    spriteJSON.visible = true;
    const known = new Set(vm.runtime.targets.map(target => target.id));
    const result = await vm.addSprite(JSON.stringify(spriteJSON));
    let target = result && result.id ? result : null;
    if (!target) {
        target = vm.runtime.targets.find(item => !item.isStage && !known.has(item.id));
    }
    if (!target) throw new Error('无法创建 3D 角色');
    target.sprite.fw3d = create3DData(shape, '3D 造型 1');
    resetTargetRuntime(target);
    vm.setEditingTarget(target.id);
    vm.emitTargetsUpdate();
    notify(vm, {projectChanged: true});
    return target;
};

export const readPose = target => {
    const state = getState(target);
    if (!state) return null;
    const scale = (target.size / 100) * (state.scale3d / 100);
    return {
        x: target.x / UNIT_PIXELS,
        y: target.y / UNIT_PIXELS,
        z: state.z,
        rx: state.rx,
        ry: state.ry,
        rz: state.rz + (90 - target.direction),
        scale,
        visible: Boolean(target.visible),
        modelIndex: clamp(state.modelIndex, 0, target.sprite.fw3d.models.length - 1)
    };
};

export const api = {
    setPosition (vm, target, x, y, z) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        target.setXY(toNumber(x) * UNIT_PIXELS, toNumber(y) * UNIT_PIXELS);
        state.z = toNumber(z);
        notify(vm);
    },
    changePosition (vm, target, dx, dy, dz) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        target.setXY(target.x + toNumber(dx) * UNIT_PIXELS, target.y + toNumber(dy) * UNIT_PIXELS);
        state.z += toNumber(dz);
        notify(vm);
    },
    getPosition (target) {
        if (!is3DTarget(target)) return {x: 0, y: 0, z: 0};
        return {
            x: target.x / UNIT_PIXELS,
            y: target.y / UNIT_PIXELS,
            z: getState(target).z
        };
    },
    setRotation (vm, target, rx, ry, rz) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.rx = toNumber(rx);
        state.ry = toNumber(ry);
        state.rz = toNumber(rz);
        notify(vm);
    },
    changeRotation (vm, target, dx, dy, dz) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.rx += toNumber(dx);
        state.ry += toNumber(dy);
        state.rz += toNumber(dz);
        notify(vm);
    },
    getRotation (target) {
        if (!is3DTarget(target)) return {rx: 0, ry: 0, rz: 0};
        const state = getState(target);
        return {rx: state.rx, ry: state.ry, rz: state.rz};
    },
    setScale3D (vm, target, scale) {
        if (!is3DTarget(target)) return;
        getState(target).scale3d = Math.max(0, toNumber(scale, 100));
        vm.runtime.requestRedraw();
    },
    getScale3D (target) {
        if (!is3DTarget(target)) return 100;
        return getState(target).scale3d;
    },
    setModel (vm, target, selector) {
        const data = get3DData(target);
        if (!data) return;
        const state = getState(target);
        let index;
        if (typeof selector === 'number' || /^\d+(\.\d+)?$/.test(String(selector).trim())) {
            index = Math.floor(toNumber(selector, 1)) - 1;
        } else {
            index = data.models.findIndex(model => model.name === String(selector));
        }
        if (index >= 0 && index < data.models.length) {
            state.modelIndex = index;
            notify(vm);
        }
    },
    nextModel (vm, target) {
        const data = get3DData(target);
        if (!data) return;
        const state = getState(target);
        state.modelIndex = (state.modelIndex + 1) % data.models.length;
        notify(vm);
    },
    getModelName (target) {
        const model = getCurrentModel(target);
        return model ? model.name : '';
    },
    getModelCount (target) {
        const data = get3DData(target);
        return data ? data.models.length : 0;
    },
    setColor (vm, target, color) {
        if (!is3DTarget(target)) return;
        getState(target).colorOverride = color ? String(color) : null;
        notify(vm);
    },
    getColor (target) {
        if (!is3DTarget(target)) return '#000000';
        return getState(target).colorOverride || '#ffffff';
    },
    setOpacity (vm, target, percent) {
        if (!is3DTarget(target)) return;
        getState(target).opacity = clamp(toNumber(percent, 100), 0, 100);
        notify(vm);
    },
    getOpacity (target) {
        if (!is3DTarget(target)) return 100;
        return getState(target).opacity;
    },
    setPhysics (vm, target, enabled) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.physics = Boolean(enabled);
        if (!state.physics) {
            state.vx = 0;
            state.vy = 0;
            state.vz = 0;
            state.onGround = false;
        }
        notify(vm);
    },
    isPhysics (target) {
        return Boolean(is3DTarget(target) && getState(target).physics);
    },
    setGravity (vm, target, gravity) {
        if (!is3DTarget(target)) return;
        getState(target).gravity = toNumber(gravity, 9.8);
    },
    setVelocity (vm, target, vx, vy, vz) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.vx = toNumber(vx);
        state.vy = toNumber(vy);
        state.vz = toNumber(vz);
    },
    changeVelocity (vm, target, dx, dy, dz) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.vx += toNumber(dx);
        state.vy += toNumber(dy);
        state.vz += toNumber(dz);
    },
    getVelocity (target) {
        if (!is3DTarget(target)) return {vx: 0, vy: 0, vz: 0};
        const state = getState(target);
        return {vx: state.vx, vy: state.vy, vz: state.vz};
    },
    setBounce (vm, target, bounce) {
        if (!is3DTarget(target)) return;
        getState(target).bounce = clamp(toNumber(bounce, 0.35), 0, 1);
    },
    setGround (vm, target, ground) {
        if (!is3DTarget(target)) return;
        getState(target).ground = toNumber(ground, DEFAULT_GROUND_Y);
    },
    getGround (target) {
        return is3DTarget(target) ? getState(target).ground : DEFAULT_GROUND_Y;
    },
    setSolid (vm, target, solid) {
        if (!is3DTarget(target)) return;
        getState(target).solid = Boolean(solid);
    },
    isOnGround (target) {
        return Boolean(is3DTarget(target) && getState(target).onGround);
    },
    setCameraFov (vm, fov) {
        getRuntimeOverrides(vm).cameraFov = clamp(toNumber(fov, 40), 10, 120);
        notify(vm);
    },
    setCameraDistance (vm, distance) {
        getRuntimeOverrides(vm).cameraDistance = clamp(toNumber(distance, 8.2), 1.5, 60);
        notify(vm);
    },
    setCameraAngle (vm, yaw, pitch) {
        const overrides = getRuntimeOverrides(vm);
        overrides.cameraYaw = clamp(toNumber(yaw, 0), -360, 360);
        overrides.cameraPitch = clamp(toNumber(pitch, 0), -85, 85);
        notify(vm);
    },
    resetCamera (vm) {
        const overrides = getRuntimeOverrides(vm);
        delete overrides.cameraFov;
        delete overrides.cameraDistance;
        delete overrides.cameraYaw;
        delete overrides.cameraPitch;
        notify(vm);
    },
    setAmbientLight (vm, intensity) {
        getRuntimeOverrides(vm).ambient = clamp(toNumber(intensity, 0.65), 0, 5);
        notify(vm);
    },
    setSunIntensity (vm, intensity) {
        getRuntimeOverrides(vm).sunIntensity = clamp(toNumber(intensity, 2.3), 0, 10);
        notify(vm);
    },
    setSunColor (vm, color) {
        getRuntimeOverrides(vm).sunColor = String(color || '#ffffff');
        notify(vm);
    },
    setSunDirection (vm, x, y, z) {
        const nx = toNumber(x, -0.45);
        const ny = toNumber(y, 1);
        const nz = toNumber(z, 0.65);
        const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        getRuntimeOverrides(vm).sunDirection = [nx / length, ny / length, nz / length];
        notify(vm);
    },
    setGroundVisible (vm, visible) {
        getRuntimeOverrides(vm).groundVisible = Boolean(visible);
        notify(vm);
    },
    setShowShadow (vm, show) {
        getRuntimeOverrides(vm).showShadow = Boolean(show);
        notify(vm);
    },
    moveAxis3D (vm, target, axis, steps) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const amount = toNumber(steps);
        const key = String(axis || 'z').toLowerCase();
        if (key === 'x') {
            target.setXY(target.x + amount * UNIT_PIXELS, target.y);
        } else if (key === 'y') {
            target.setXY(target.x, target.y + amount * UNIT_PIXELS);
        } else {
            state.z += amount;
        }
        notify(vm);
    },
    moveForward3D (vm, target, steps) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const amount = toNumber(steps);
        const yaw = (toNumber(state.ry) * Math.PI) / 180;
        const dx = -Math.sin(yaw) * amount;
        const dz = -Math.cos(yaw) * amount;
        target.setXY(target.x + dx * UNIT_PIXELS, target.y);
        state.z += dz;
        notify(vm);
    },
    jump3D (vm, target, speed) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.vy = toNumber(speed, 5);
        state.onGround = false;
        notify(vm);
    },
    lookAt3D (vm, target, x, y, z) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const dx = toNumber(x) - target.x / UNIT_PIXELS;
        const dy = toNumber(y) - target.y / UNIT_PIXELS;
        const dz = toNumber(z) - state.z;
        const horizontal = Math.sqrt(dx * dx + dz * dz);
        const distance = Math.sqrt(horizontal * horizontal + dy * dy) || 1;
        state.ry = (Math.atan2(-dx, -dz) * 180) / Math.PI;
        state.rx = (Math.asin(clamp(dy / distance, -1, 1)) * 180) / Math.PI;
        state.rz = 0;
        notify(vm);
    },
    pointInDirection3D (vm, target, yaw, pitch) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.ry = toNumber(yaw);
        state.rx = toNumber(pitch);
        state.rz = 0;
        notify(vm);
    },
    getDistanceTo (target, x, y, z) {
        if (!is3DTarget(target)) return 0;
        const state = getState(target);
        const dx = toNumber(x) - target.x / UNIT_PIXELS;
        const dy = toNumber(y) - target.y / UNIT_PIXELS;
        const dz = toNumber(z) - state.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    getDistanceToTarget (vm, target, name) {
        if (!is3DTarget(target)) return 0;
        const other = findSpriteTarget(vm, target, name);
        if (!other || !is3DTarget(other)) return 0;
        const a = getState(target);
        const b = getState(other);
        const dx = other.x / UNIT_PIXELS - target.x / UNIT_PIXELS;
        const dy = other.y / UNIT_PIXELS - target.y / UNIT_PIXELS;
        const dz = b.z - a.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    getSpeed (target) {
        if (!is3DTarget(target)) return 0;
        const state = getState(target);
        return Math.sqrt(state.vx * state.vx + state.vy * state.vy + state.vz * state.vz);
    },
    setVelocityAxis (vm, target, axis, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = `v${String(axis || 'y').toLowerCase()}`;
        if (key === 'vx' || key === 'vy' || key === 'vz') state[key] = toNumber(value);
        notify(vm);
    },
    changeVelocityAxis (vm, target, axis, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = `v${String(axis || 'y').toLowerCase()}`;
        if (key === 'vx' || key === 'vy' || key === 'vz') state[key] += toNumber(value);
        notify(vm);
    },
    stopMotion3D (vm, target) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.vx = 0;
        state.vy = 0;
        state.vz = 0;
        state.onGround = false;
        notify(vm);
    },
    setFriction (vm, target, friction) {
        if (!is3DTarget(target)) return;
        getState(target).friction = clamp(toNumber(friction), 0, 1);
    },
    getFriction (target) {
        return is3DTarget(target) ? toNumber(getState(target).friction, 0) : 0;
    },
    getBounce (target) {
        return is3DTarget(target) ? toNumber(getState(target).bounce, 0.35) : 0;
    },
    getGravity (target) {
        return is3DTarget(target) ? toNumber(getState(target).gravity, 9.8) : 0;
    },
    getSize3D (target, axis) {
        if (!is3DTarget(target)) return 0;
        const bounds = getBounds(target);
        const key = String(axis || 'x').toLowerCase();
        if (key === 'y') return toNumber(bounds.halfY != null ? bounds.halfY : bounds.hy, 1) * 2;
        if (key === 'z') return toNumber(bounds.hz, 1) * 2;
        return toNumber(bounds.hx, 1) * 2;
    },
    touching3D (vm, target, name) {
        if (!is3DTarget(target)) return false;
        const other = findSpriteTarget(vm, target, name);
        if (!other || other === target || !is3DTarget(other)) return false;
        const a = getBounds(target);
        const b = getBounds(other);
        const ax = target.x / UNIT_PIXELS;
        const ay = target.y / UNIT_PIXELS;
        const az = getState(target).z;
        const bx = other.x / UNIT_PIXELS;
        const by = other.y / UNIT_PIXELS;
        const bz = getState(other).z;
        return Math.abs(ax - bx) <= a.hx + b.hx &&
            Math.abs(ay - by) <= a.hy + b.hy &&
            Math.abs(az - bz) <= a.hz + b.hz;
    },
    isSolid (target) {
        return Boolean(is3DTarget(target) && getState(target).solid);
    },
    setRoughness (vm, target, value) {
        if (!is3DTarget(target)) return;
        getState(target).roughnessOverride = clamp(toNumber(value, 0.48), 0, 1);
        notify(vm);
    },
    getRoughness (target) {
        if (!is3DTarget(target)) return 0;
        const state = getState(target);
        return state.roughnessOverride == null ? null : state.roughnessOverride;
    },
    setMetalness (vm, target, value) {
        if (!is3DTarget(target)) return;
        getState(target).metalnessOverride = clamp(toNumber(value, 0.12), 0, 1);
        notify(vm);
    },
    getMetalness (target) {
        if (!is3DTarget(target)) return 0;
        const state = getState(target);
        return state.metalnessOverride == null ? null : state.metalnessOverride;
    },
    resetMaterial (vm, target) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.colorOverride = null;
        state.roughnessOverride = null;
        state.metalnessOverride = null;
        state.opacity = 100;
        notify(vm);
    },
    setRotationAxis (vm, target, axis, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = String(axis || 'ry').toLowerCase();
        if (key === 'rx' || key === 'ry' || key === 'rz') state[key] = toNumber(value);
        notify(vm);
    },
    changeRotationAxis (vm, target, axis, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = String(axis || 'ry').toLowerCase();
        if (key === 'rx' || key === 'ry' || key === 'rz') state[key] += toNumber(value);
        notify(vm);
    },
    changeOpacity (vm, target, delta) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        state.opacity = clamp(toNumber(state.opacity, 100) + toNumber(delta), 0, 100);
        notify(vm);
    },
    snapToGround (vm, target) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const bounds = getBounds(target);
        target.setXY(target.x, (state.ground + bounds.hy) * UNIT_PIXELS);
        state.vy = 0;
        state.onGround = true;
        notify(vm);
    },
    addPart (vm, target, shape) {
        if (!is3DTarget(target)) return;
        const model = getCurrentModel(target);
        if (!model) return;
        const type = String(shape || 'cube').toLowerCase();
        const object = createObject(type === 'empty' ? 'cube' : type);
        const count = model.objects.length;
        object.position = [((count % 3) - 1) * 0.75, 0, -Math.floor(count / 3) * 0.75];
        model.objects.push(object);
        bumpModel(model);
        notify(vm, {projectChanged: true});
    },
    removePart (vm, target) {
        if (!is3DTarget(target)) return;
        const model = getCurrentModel(target);
        if (!model || !model.objects.length) return;
        model.objects.pop();
        bumpModel(model);
        notify(vm, {projectChanged: true});
    },
    getPartCount (target) {
        const model = getCurrentModel(target);
        return model ? model.objects.length : 0;
    },
    changeCameraAngle (vm, dyaw, dpitch) {
        const overrides = getRuntimeOverrides(vm);
        const current = getEffectiveWorld(vm);
        overrides.cameraFree = false;
        overrides.cameraYaw = clamp(toNumber(current.cameraYaw, 0) + toNumber(dyaw), -360, 360);
        overrides.cameraPitch = clamp(toNumber(current.cameraPitch, 0) + toNumber(dpitch, 0), -85, 85);
        notify(vm);
    },
    changeCameraDistance (vm, delta) {
        const overrides = getRuntimeOverrides(vm);
        const current = getEffectiveWorld(vm);
        overrides.cameraDistance = clamp(toNumber(current.cameraDistance, 8.2) + toNumber(delta), 1.5, 60);
        notify(vm);
    },
    getCameraFov (vm) {
        return toNumber(getEffectiveWorld(vm).cameraFov, 40);
    },
    getCameraDistance (vm) {
        return toNumber(getEffectiveWorld(vm).cameraDistance, 8.2);
    },
    getCameraAngle (vm, part) {
        const world = getEffectiveWorld(vm);
        return String(part || 'yaw').toLowerCase() === 'pitch' ?
            toNumber(world.cameraPitch, 0) : toNumber(world.cameraYaw, 0);
    },
    setCameraFree (vm, enabled) {
        getRuntimeOverrides(vm).cameraFree = Boolean(enabled);
        notify(vm);
    },
    setCameraPosition (vm, x, y, z) {
        const overrides = getRuntimeOverrides(vm);
        overrides.cameraFree = true;
        overrides.cameraPos = [toNumber(x), toNumber(y, 2), toNumber(z, 8)];
        notify(vm);
    },
    setCameraTarget (vm, x, y, z) {
        getRuntimeOverrides(vm).cameraTarget = [toNumber(x), toNumber(y), toNumber(z)];
        notify(vm);
    },
    getCameraPosition (vm) {
        const world = getEffectiveWorld(vm);
        if (world.cameraFree) {
            const pos = world.cameraPos || [0, 0, 8.2];
            return {x: toNumber(pos[0]), y: toNumber(pos[1], 2), z: toNumber(pos[2], 8)};
        }
        const yaw = (toNumber(world.cameraYaw) * Math.PI) / 180;
        const pitch = (toNumber(world.cameraPitch) * Math.PI) / 180;
        const distance = toNumber(world.cameraDistance, 8.2);
        return {
            x: distance * Math.sin(yaw) * Math.cos(pitch),
            y: distance * Math.sin(pitch),
            z: distance * Math.cos(yaw) * Math.cos(pitch)
        };
    },
    setAmbientColor (vm, color) {
        getRuntimeOverrides(vm).ambientColor = String(color || '#ffffff');
        notify(vm);
    },
    setBackgroundColor (vm, color) {
        getRuntimeOverrides(vm).backgroundColor = color ? String(color) : null;
        notify(vm);
    },
    clearBackgroundColor (vm) {
        getRuntimeOverrides(vm).backgroundColor = null;
        notify(vm);
    },
    getSunIntensity (vm) {
        return toNumber(getEffectiveWorld(vm).sunIntensity, 0);
    },
    getAmbientLight (vm) {
        return toNumber(getEffectiveWorld(vm).ambient, 0);
    },

    /* ---- 坐标轴 / 朝向 ---- */
    setPositionAxis (vm, target, axis, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = String(axis || 'x').toLowerCase();
        if (key === 'x') target.setXY(toNumber(value) * UNIT_PIXELS, target.y);
        else if (key === 'y') target.setXY(target.x, toNumber(value) * UNIT_PIXELS);
        else if (key === 'z') state.z = toNumber(value);
        notify(vm);
    },
    changePositionAxis (vm, target, axis, delta) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        const key = String(axis || 'x').toLowerCase();
        if (key === 'x') target.setXY(target.x + toNumber(delta) * UNIT_PIXELS, target.y);
        else if (key === 'y') target.setXY(target.x, target.y + toNumber(delta) * UNIT_PIXELS);
        else if (key === 'z') state.z += toNumber(delta);
        notify(vm);
    },
    turn3D (vm, target, degrees) {
        if (!is3DTarget(target)) return;
        getState(target).ry += toNumber(degrees);
        notify(vm);
    },
    getFacing (target) {
        if (!is3DTarget(target)) return {yaw: 0, pitch: 0};
        const state = getState(target);
        return {yaw: state.ry, pitch: state.rx};
    },
    getFacingAxis (target, part) {
        const facing = api.getFacing(target);
        return String(part || 'yaw').toLowerCase() === 'pitch' ? facing.pitch : facing.yaw;
    },
    moveToSprite (vm, target, name) {
        if (!is3DTarget(target)) return;
        const other = findSpriteTarget(vm, target, name);
        if (!other || !is3DTarget(other)) return;
        target.setXY(other.x, other.y);
        getState(target).z = getState(other).z;
        notify(vm);
    },
    lookAtSprite (vm, target, name) {
        if (!is3DTarget(target)) return;
        const other = findSpriteTarget(vm, target, name);
        if (!other || !is3DTarget(other)) return;
        api.lookAt3D(
            vm,
            target,
            other.x / UNIT_PIXELS,
            other.y / UNIT_PIXELS,
            getState(other).z
        );
    },

    /* ---- 物理扩展 ---- */
    isFalling (target) {
        if (!is3DTarget(target)) return false;
        const state = getState(target);
        return Boolean(state.physics && !state.onGround && state.vy < 0);
    },
    getGroundHeight (target) {
        return is3DTarget(target) ? toNumber(getState(target).ground, DEFAULT_GROUND_Y) : DEFAULT_GROUND_Y;
    },
    setAirDrag (vm, target, value) {
        if (!is3DTarget(target)) return;
        getState(target).airDrag = clamp(toNumber(value, 0.5), 0, 1);
    },
    getAirDrag (target) {
        return is3DTarget(target) ? toNumber(getState(target).airDrag, 0.5) : 0;
    },
    setMass (vm, target, mass) {
        if (!is3DTarget(target)) return;
        getState(target).mass = Math.max(0.05, toNumber(mass, 1));
    },
    getMass (target) {
        return is3DTarget(target) ? toNumber(getState(target).mass, 1) : 1;
    },
    touchingAny3D (vm, target) {
        if (!is3DTarget(target)) return false;
        const targets = vm && vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        return targets.some(other => (
            other !== target &&
            is3DTarget(other) &&
            api.touching3D(vm, target, other.sprite ? other.sprite.name : '')
        ));
    },
    getNearest3D (vm, target) {
        if (!is3DTarget(target)) return '';
        const targets = vm && vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        let best = null;
        let bestDistance = Infinity;
        targets.forEach(other => {
            if (other === target || !is3DTarget(other)) return;
            const distance = api.getDistanceToTarget(vm, target, other.sprite ? other.sprite.name : '');
            if (distance < bestDistance) {
                bestDistance = distance;
                best = other;
            }
        });
        return best ? best.getName() : '';
    },

    /* ---- 外观扩展 ---- */
    setVisible3D (vm, target, visible) {
        if (!is3DTarget(target)) return;
        getState(target).visible3d = Boolean(visible);
        notify(vm);
    },
    getVisible3D (target) {
        return is3DTarget(target) ? getState(target).visible3d !== false : false;
    },
    cloneModel3D (vm, target) {
        const data = get3DData(target);
        if (!data) return;
        const model = getCurrentModel(target);
        if (!model) return;
        const copy = JSON.parse(JSON.stringify(model));
        copy.id = uid('model');
        copy.name = `${model.name} 副本`;
        data.models.push(copy);
        getState(target).modelIndex = data.models.length - 1;
        notify(vm, {projectChanged: true});
    },
    deleteModel3D (vm, target) {
        const data = get3DData(target);
        if (!data || data.models.length <= 1) return;
        const state = getState(target);
        const index = clamp(state.modelIndex, 0, data.models.length - 1);
        data.models.splice(index, 1);
        state.modelIndex = Math.min(index, data.models.length - 1);
        notify(vm, {projectChanged: true});
    },
    setEmissive (vm, target, color) {
        if (!is3DTarget(target)) return;
        getState(target).emissive = color ? String(color) : null;
        notify(vm);
    },
    clearEmissive (vm, target) {
        if (!is3DTarget(target)) return;
        getState(target).emissive = null;
        notify(vm);
    },
    getEmissive (target) {
        return is3DTarget(target) ? (getState(target).emissive || '') : '';
    },
    setWireframe (vm, target, enabled) {
        if (!is3DTarget(target)) return;
        getState(target).wireframe = Boolean(enabled);
        notify(vm);
    },
    getWireframe (target) {
        return is3DTarget(target) ? Boolean(getState(target).wireframe) : false;
    },
    setFlatShading (vm, target, enabled) {
        if (!is3DTarget(target)) return;
        getState(target).flatShading = Boolean(enabled);
        notify(vm);
    },
    getFlatShading (target) {
        return is3DTarget(target) ? Boolean(getState(target).flatShading) : false;
    },

    /* ---- 相机扩展 ---- */
    setCameraFollow (vm, name) {
        getRuntimeOverrides(vm).cameraFollow = name ? String(name) : null;
        notify(vm);
    },
    getCameraFollow (vm) {
        const follow = getEffectiveWorld(vm).cameraFollow;
        return follow ? String(follow) : '';
    },
    shakeCamera (vm, intensity, seconds) {
        const duration = Math.max(0.05, toNumber(seconds, 0.4));
        getRuntimeOverrides(vm).cameraShake = {
            intensity: clamp(toNumber(intensity, 0.5), 0, 5),
            until: Date.now() + duration * 1000,
            duration: duration * 1000
        };
        notify(vm);
    },
    stopCameraShake (vm) {
        delete getRuntimeOverrides(vm).cameraShake;
        notify(vm);
    },
    getCameraTargetAxis (vm, axis) {
        const target = getEffectiveWorld(vm).cameraTarget || [0, 0, 0];
        const key = String(axis || 'x').toLowerCase();
        return toNumber(target[key === 'y' ? 1 : (key === 'z' ? 2 : 0)], 0);
    },
    getScreenPosition (vm, target, axis) {
        if (!is3DTarget(target) || typeof vm._fwProject !== 'function') return 0;
        const state = getState(target);
        const point = vm._fwProject(
            target.x / UNIT_PIXELS,
            target.y / UNIT_PIXELS,
            state.z
        );
        if (!point) return 0;
        return String(axis || 'x').toLowerCase() === 'y' ? point.y : point.x;
    },

    /* ---- 环境扩展 ---- */
    setFog (vm, enabled) {
        getRuntimeOverrides(vm).fog = Boolean(enabled);
        notify(vm);
    },
    isFog (vm) {
        return Boolean(getEffectiveWorld(vm).fog);
    },
    setFogColor (vm, color) {
        getRuntimeOverrides(vm).fogColor = String(color || '#c9d6ea');
        notify(vm);
    },
    setFogDensity (vm, density) {
        getRuntimeOverrides(vm).fogDensity = clamp(toNumber(density, 0.04), 0, 0.5);
        notify(vm);
    },
    setWorldGravity (vm, gravity) {
        const value = clamp(toNumber(gravity, 9.8), 0, 100);
        getRuntimeOverrides(vm).worldGravity = value;
        if (vm.runtime) vm.runtime._fwWorldGravity = value;
        const targets = vm.runtime && vm.runtime.targets ? vm.runtime.targets : [];
        targets.forEach(target => {
            if (is3DTarget(target)) getState(target).gravity = value;
        });
        notify(vm);
    },
    getWorldGravity (vm) {
        const world = getEffectiveWorld(vm);
        if (typeof world.worldGravity === 'number') return world.worldGravity;
        return vm.runtime && typeof vm.runtime._fwWorldGravity === 'number' ?
            vm.runtime._fwWorldGravity : 9.8;
    },
    setSkyColor (vm, color) {
        getRuntimeOverrides(vm).backgroundColor = color ? String(color) : null;
        notify(vm);
    },

    /* ---- 时间 / 调试 ---- */
    getDeltaTime (vm) {
        return toNumber(getRuntimeOverrides(vm).deltaTime, 0);
    },
    getFps (vm) {
        return toNumber(getRuntimeOverrides(vm).fps, 0);
    },

    /* ---- 时间缩放（慢动作 / 快进） ---- */
    setTimeScale (vm, value) {
        getRuntimeOverrides(vm).timeScale = clamp(toNumber(value, 1), 0, 20);
        notify(vm);
    },
    changeTimeScale (vm, delta) {
        const current = toNumber(getEffectiveWorld(vm).timeScale, 1);
        getRuntimeOverrides(vm).timeScale = clamp(current + toNumber(delta, 0), 0, 20);
        notify(vm);
    },
    getTimeScale (vm) {
        return toNumber(getEffectiveWorld(vm).timeScale, 1);
    },

    /* ---- 动态灯光 ---- */
    addLight (vm, color, x, y, z, intensity, distance) {
        const world = getWorld(vm);
        const lights = world.lights;
        if (lights.length >= 8) lights.shift();
        lights.push({
            color: String(color || '#ffffff'),
            x: toNumber(x, 0),
            y: toNumber(y, 3),
            z: toNumber(z, 0),
            intensity: clamp(toNumber(intensity, 1.2), 0, 30),
            distance: clamp(toNumber(distance, 14), 0, 200)
        });
        setWorldValues(vm, {});
        notify(vm);
    },
    setLightPosition (vm, index, x, y, z) {
        const light = (getWorld(vm).lights || [])[clamp(toNumber(index, 1) - 1, 0, 7)];
        if (!light) return;
        light.x = toNumber(x, light.x);
        light.y = toNumber(y, light.y);
        light.z = toNumber(z, light.z);
        setWorldValues(vm, {});
        notify(vm);
    },
    setLightColor (vm, index, color) {
        const light = (getWorld(vm).lights || [])[clamp(toNumber(index, 1) - 1, 0, 7)];
        if (!light) return;
        light.color = String(color || '#ffffff');
        setWorldValues(vm, {});
        notify(vm);
    },
    setLightIntensity (vm, index, value) {
        const light = (getWorld(vm).lights || [])[clamp(toNumber(index, 1) - 1, 0, 7)];
        if (!light) return;
        light.intensity = clamp(toNumber(value, light.intensity), 0, 30);
        setWorldValues(vm, {});
        notify(vm);
    },
    setLightDistance (vm, index, value) {
        const light = (getWorld(vm).lights || [])[clamp(toNumber(index, 1) - 1, 0, 7)];
        if (!light) return;
        light.distance = clamp(toNumber(value, light.distance), 0, 200);
        setWorldValues(vm, {});
        notify(vm);
    },
    removeLight (vm, index) {
        const lights = getWorld(vm).lights || [];
        const at = clamp(toNumber(index, lights.length) - 1, 0, Math.max(0, lights.length - 1));
        if (lights.length) lights.splice(at, 1);
        setWorldValues(vm, {});
        notify(vm);
    },
    clearLights (vm) {
        getWorld(vm).lights.length = 0;
        setWorldValues(vm, {});
        notify(vm);
    },
    getLightCount (vm) {
        return (getWorld(vm).lights || []).length;
    },

    /* ---- 3D 文字标签（始终面向摄像机） ---- */
    setLabel3D (vm, target, text, color, size) {
        if (!is3DTarget(target)) return;
        getState(target).label3d = {
            text: String(text == null ? '' : text).slice(0, 64),
            color: String(color || '#ffffff'),
            size: clamp(toNumber(size, 0.5), 0.1, 4)
        };
        notify(vm);
    },
    clearLabel3D (vm, target) {
        if (!is3DTarget(target)) return;
        getState(target).label3d = null;
        notify(vm);
    },
    getLabel3D (target) {
        if (!is3DTarget(target)) return '';
        const label = getState(target).label3d;
        return label ? label.text : '';
    },

    /* ---- 补间动画 ---- */
    tweenPositionTo (vm, target, x, y, z, seconds, easing, loopMode) {
        if (!is3DTarget(target)) return;
        startTween(target, {x: toNumber(x), y: toNumber(y), z: toNumber(z)}, seconds, easing, loopMode);
        notify(vm);
    },
    tweenScaleTo (vm, target, scale, seconds, easing, loopMode) {
        if (!is3DTarget(target)) return;
        startTween(target, {scale: clamp(toNumber(scale, 100), 1, 2000)}, seconds, easing, loopMode);
        notify(vm);
    },
    tweenRotationTo (vm, target, rx, ry, rz, seconds, easing, loopMode) {
        if (!is3DTarget(target)) return;
        startTween(target, {rx: toNumber(rx), ry: toNumber(ry), rz: toNumber(rz)}, seconds, easing, loopMode);
        notify(vm);
    },
    stopTween (vm, target) {
        if (target) target.fwTween = null;
        notify(vm);
    },
    isTweening (target) {
        return Boolean(target && target.fwTween);
    },
    getTweenEasing (target) {
        return (target && target.fwTween && target.fwTween.easing) || '';
    },
    getTweenLoop (target) {
        return (target && target.fwTween && target.fwTween.loopMode) || '';
    },

    /* ---- 关键帧动画时间轴 ---- */
    playAnimation (vm, target, name) {
        if (!is3DTarget(target)) return false;
        return playAnimationClip(vm, target, name);
    },
    stopAnimation (vm, target) {
        if (!target) return;
        target.fwAnim = null;
        notify(vm);
    },
    isAnimating (target) {
        return Boolean(target && target.fwAnim);
    },
    getAnimationTime (target) {
        return target && target.fwAnim ? toNumber(target.fwAnim.time, 0) : 0;
    },
    getAnimationName (target) {
        return (target && target.fwAnim && target.fwAnim.clipName) || '';
    },

    /* ---- 射线 / 落地检测 ---- */
    raycastDown (vm, target) {
        if (!is3DTarget(target)) return 0;
        const state = getState(target);
        const bounds = getBounds(target);
        const bottom = target.y / UNIT_PIXELS - bounds.hy;
        return Math.max(0, bottom - toNumber(state.ground, DEFAULT_GROUND_Y));
    },
    raycastToSprite (vm, target, name) {
        const other = findSpriteTarget(vm, target, name);
        if (!other || other === target) return -1;
        const state = getState(other);
        const dx = other.x / UNIT_PIXELS - target.x / UNIT_PIXELS;
        const dy = other.y / UNIT_PIXELS - target.y / UNIT_PIXELS;
        const dz = (state ? state.z : 0) - getState(target).z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },
    raycast3D (vm, target, dx, dy, dz, maxDist) {
        const hit = raycastFromTarget(
            vm,
            target,
            toNumber(dx, 1),
            toNumber(dy, 0),
            toNumber(dz, 0),
            toNumber(maxDist, 100)
        );
        return hit ? Math.round(hit.distance * 1000) / 1000 : -1;
    },
    raycastName3D (vm, target, dx, dy, dz, maxDist) {
        const hit = raycastFromTarget(
            vm,
            target,
            toNumber(dx, 1),
            toNumber(dy, 0),
            toNumber(dz, 0),
            toNumber(maxDist, 100)
        );
        if (!hit || !hit.target) return '';
        return typeof hit.target.getName === 'function' ?
            hit.target.getName() :
            ((hit.target.sprite && hit.target.sprite.name) || '');
    },
    isOverlapping3D (vm, target, name) {
        if (!is3DTarget(target)) return false;
        const other = findSpriteTarget(vm, target, name);
        if (!other || other === target || !is3DTarget(other)) return false;
        return targetsOverlap(target, other);
    },

    /* ---- 角色控制器 / 输入 ---- */
    moveWithCollide3D (vm, target, dx, dy, dz) {
        if (!is3DTarget(target)) return false;
        const result = moveWithCollision(vm, target, toNumber(dx, 0), toNumber(dy, 0), toNumber(dz, 0));
        const blocked = result.blocked.x || result.blocked.y || result.blocked.z;
        if (blocked) notify(vm);
        return blocked;
    },
    isOnFloor3D (vm, target) {
        return isTargetOnFloor(vm, target);
    },
    setVelocityY3D (vm, target, value) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        if (!state) return;
        state.vy = toNumber(value, 0);
        notify(vm);
    },
    getVelocityY3D (target) {
        if (!target) return 0;
        const state = getState(target);
        return state ? toNumber(state.vy, 0) : 0;
    },
    gamepadConnected3D (vm, target, pad) {
        return Boolean(readGamepad(listGamepads(), toNumber(pad, 0)));
    },
    gamepadAxis3D (vm, target, axis, pad) {
        const gamepad = readGamepad(listGamepads(), toNumber(pad, 0));
        if (!gamepad || !Array.isArray(gamepad.axes) || gamepad.axes.length === 0) return 0;
        const index = clamp(Math.round(toNumber(axis, 0)), 0, gamepad.axes.length - 1);
        const value = Number(gamepad.axes[index]);
        return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0;
    },
    gamepadButton3D (vm, target, button, pad) {
        const gamepad = readGamepad(listGamepads(), toNumber(pad, 0));
        if (!gamepad || !Array.isArray(gamepad.buttons) || gamepad.buttons.length === 0) return false;
        const index = clamp(Math.round(toNumber(button, 0)), 0, gamepad.buttons.length - 1);
        const held = gamepad.buttons[index];
        return Boolean(held && (held.pressed || toNumber(held.value, 0) > 0.5));
    },
    captureMouse3D (vm, target) {
        bindInputListeners();
        const canvas = get3DCanvas();
        if (canvas && typeof canvas.requestPointerLock === 'function') {
            try {
                const request = canvas.requestPointerLock();
                if (request && typeof request.catch === 'function') request.catch(() => {});
            } catch (e) {
                // 浏览器拒绝（如无用户手势）时静默失败
            }
        }
    },
    releaseMouse3D (vm, target) {
        if (typeof document !== 'undefined' && document.exitPointerLock) {
            document.exitPointerLock();
        }
        fwInput.mouseDX = 0;
        fwInput.mouseDY = 0;
    },
    isMouseCaptured3D (vm, target) {
        bindInputListeners();
        return typeof document !== 'undefined' && document.pointerLockElement !== null;
    },
    mouseDeltaX3D (vm, target) {
        bindInputListeners();
        const value = fwInput.mouseDX;
        fwInput.mouseDX = 0;
        return value;
    },
    mouseDeltaY3D (vm, target) {
        bindInputListeners();
        const value = fwInput.mouseDY;
        fwInput.mouseDY = 0;
        return value;
    },
    setLayer3D (vm, target, layer) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        if (!state) return;
        state.layer = clamp(Math.round(toNumber(layer, 0)), 0, 15);
        notify(vm);
    },
    getLayer3D (target) {
        if (!target) return 0;
        const state = getState(target);
        return state ? Math.round(toNumber(state.layer, 0)) : 0;
    },
    setCollisionMask3D (vm, target, mask) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        if (!state) return;
        state.collisionMask = Math.max(0, Math.round(toNumber(mask, DEFAULT_COLLISION_MASK))) & 0xffff;
        notify(vm);
    },
    getCollisionMask3D (target) {
        if (!target) return DEFAULT_COLLISION_MASK;
        const state = getState(target);
        return state ? Math.round(toNumber(state.collisionMask, DEFAULT_COLLISION_MASK)) : DEFAULT_COLLISION_MASK;
    },
    setPostSettings (vm, patch = {}) {
        const values = {};
        if (typeof patch.postBloom !== 'undefined') values.postBloom = Boolean(patch.postBloom);
        if (typeof patch.postBloomStrength !== 'undefined') {
            values.postBloomStrength = clamp(toNumber(patch.postBloomStrength, 0.6), 0, 3);
        }
        if (typeof patch.postSSAO !== 'undefined') values.postSSAO = Boolean(patch.postSSAO);
        if (typeof patch.postFXAA !== 'undefined') values.postFXAA = Boolean(patch.postFXAA);
        if (Object.keys(values).length) setWorldValues(vm, values);
    },
    getPostSettings (vm) {
        const world = getEffectiveWorld(vm);
        return {
            postBloom: Boolean(world.postBloom),
            postBloomStrength: clamp(toNumber(world.postBloomStrength, 0.6), 0, 3),
            postSSAO: Boolean(world.postSSAO),
            postFXAA: Boolean(world.postFXAA)
        };
    },
    setDebugSettings (vm, patch = {}) {
        if (!vm) return;
        const debug = vm._fwDebug || (vm._fwDebug = {slowMotionMs: 0, stepHighlight: false});
        if (typeof patch.slowMotionMs !== 'undefined') {
            debug.slowMotionMs = clamp(Math.round(toNumber(patch.slowMotionMs, 0)), 0, 2000);
        }
        if (typeof patch.stepHighlight !== 'undefined') {
            debug.stepHighlight = Boolean(patch.stepHighlight);
        }
        if (vm.runtime) {
            vm.runtime._fwSlowMotionMs = debug.slowMotionMs;
            vm.runtime._fwStepHighlight = debug.stepHighlight;
        }
    },
    getDebugSettings (vm) {
        const debug = (vm && vm._fwDebug) || {slowMotionMs: 0, stepHighlight: false};
        return {
            slowMotionMs: clamp(Math.round(toNumber(debug.slowMotionMs, 0)), 0, 2000),
            stepHighlight: Boolean(debug.stepHighlight)
        };
    },

    /* ---- 粒子爆发 ---- */
    burstParticles (vm, target, count, color, speed, life) {
        if (!is3DTarget(target)) return;
        const state = getState(target);
        if (!Array.isArray(vm.fwParticles)) vm.fwParticles = [];
        const total = clamp(Math.round(toNumber(count, 12)), 1, 120);
        const budget = Math.max(0, 2000 - vm.fwParticles.length);
        const n = Math.min(total, budget);
        const spd = clamp(toNumber(speed, 3), 0, 30);
        const lifeSec = clamp(toNumber(life, 1), 0.1, 10);
        const colorValue = String(color || '#ffd166');
        for (let i = 0; i < n; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            vm.fwParticles.push({
                x: target.x / UNIT_PIXELS,
                y: target.y / UNIT_PIXELS,
                z: state.z,
                vx: Math.sin(phi) * Math.cos(theta) * spd,
                vy: Math.abs(Math.cos(phi)) * spd,
                vz: Math.sin(phi) * Math.sin(theta) * spd,
                color: colorValue,
                size: 0.07 + Math.random() * 0.06,
                life: lifeSec,
                maxLife: lifeSec
            });
        }
        notify(vm);
    },
    stopParticles (vm) {
        if (Array.isArray(vm.fwParticles)) vm.fwParticles.length = 0;
        notify(vm);
    },

    /* ---- 材质贴图 ---- */
    setTexture (vm, target, url) {
        if (!is3DTarget(target)) return;
        const text = url == null ? '' : String(url).trim();
        getState(target).texture = text || null;
        notify(vm);
    },
    clearTexture (vm, target) {
        if (!is3DTarget(target)) return;
        getState(target).texture = null;
        notify(vm);
    },
    getTexture (target) {
        if (!is3DTarget(target)) return '';
        return getState(target).texture || '';
    },

    /* ---- 材质模式 ---- */
    setMaterialMode (vm, target, mode) {
        if (!is3DTarget(target)) return;
        getState(target).materialMode = String(mode || 'standard').toLowerCase() === 'unlit' ?
            'unlit' : 'standard';
        notify(vm);
    },
    getMaterialMode (target) {
        if (!is3DTarget(target)) return 'standard';
        return getState(target).materialMode || 'standard';
    },

    /* ---- 天空渐变 ---- */
    setSkyGradient (vm, top, bottom) {
        getRuntimeOverrides(vm).skyTop = top ? String(top) : null;
        getRuntimeOverrides(vm).skyBottom = bottom ? String(bottom) : null;
        notify(vm);
    },
    clearSkyGradient (vm) {
        delete getRuntimeOverrides(vm).skyTop;
        delete getRuntimeOverrides(vm).skyBottom;
        notify(vm);
    },

    /* ---- 画质 / 性能 ---- */
    setShadowQuality (vm, level) {
        getRuntimeOverrides(vm).shadowQuality = clamp(Math.round(toNumber(level, 1)), 0, 2);
        notify(vm);
    },
    getShadowQuality (vm) {
        return clamp(Math.round(toNumber(getEffectiveWorld(vm).shadowQuality, 1)), 0, 2);
    },
    setPixelRatio (vm, ratio) {
        getRuntimeOverrides(vm).pixelRatioLimit = clamp(toNumber(ratio, 2), 0.5, 3);
        notify(vm);
    },
    getPixelRatio (vm) {
        return clamp(toNumber(getEffectiveWorld(vm).pixelRatioLimit, 2), 0.5, 3);
    },
    getMonitorStats (vm) {
        return readMonitorStats(vm);
    }
};

// The floorwarp3d extension bridge calls every target method as api[m](vm, target, ...args),
// while UI code calls target getters directly as api[m](target, ...args); accept both.
const TARGET_GETTERS = [
    'getPosition', 'getRotation', 'getScale3D', 'getModelName', 'getModelCount', 'getColor',
    'getOpacity', 'isPhysics', 'getGravity', 'getVelocity', 'getGround', 'isOnGround', 'isSolid',
    'getSpeed', 'getBounce', 'getFriction', 'getDistanceTo', 'getSize3D', 'getRoughness',
    'getMetalness', 'getPartCount',
    'getFacingAxis', 'isFalling', 'getGroundHeight', 'getAirDrag', 'getMass',
    'getVisible3D', 'getEmissive', 'getWireframe', 'getFlatShading',
    'getLabel3D', 'getMaterialMode', 'isTweening', 'isAnimating', 'getAnimationTime', 'getAnimationName', 'getVelocityY3D', 'getLayer3D', 'getCollisionMask3D'
];
TARGET_GETTERS.forEach(name => {
    const getter = api[name];
    api[name] = function (...args) {
        if (args.length >= 2 && args[0] && !args[0].sprite && args[0].runtime &&
            args[1] && args[1].sprite) {
            return getter.apply(this, args.slice(1));
        }
        return getter.apply(this, args);
    };
});

const findSpriteTarget = (vm, target, name) => {
    if (name == null) return null;
    const wanted = String(name).trim();
    if (!wanted || wanted === '_myself_') return target;
    try {
        if (vm && vm.runtime && typeof vm.runtime.getSpriteTargetByName === 'function') {
            return vm.runtime.getSpriteTargetByName(wanted) || null;
        }
    } catch (e) {
        // ignore
    }
    return null;
};

const getBounds = target => target._fwBounds || {hx: 1, hy: 1, hz: 1, halfY: 1};

/** 3D 角色在世界坐标里的近似 AABB：center 为几何中心，half 为半尺寸（世界单位） */
export const getWorldBounds = target => {
    if (!is3DTarget(target)) return null;
    const state = getState(target);
    const bounds = getBounds(target);
    const halfY = Math.max(0.05, toNumber(bounds.halfY, toNumber(bounds.hy, 1)));
    const support = toNumber(bounds.hy, halfY);
    return {
        center: {
            x: target.x / UNIT_PIXELS,
            y: target.y / UNIT_PIXELS + (halfY - support),
            z: toNumber(state.z, 0)
        },
        half: {
            x: Math.max(0.05, toNumber(bounds.hx, 1)),
            y: halfY,
            z: Math.max(0.05, toNumber(bounds.hz, 1))
        }
    };
};

/** 射线与 AABB 的 slab 求交，返回最近交点距离 t（0 起算）或 null 表示不相交 */
export const raycastAabb = (origin, dir, center, half) => {
    let tMin = 0;
    let tMax = Infinity;
    const axes = ['x', 'y', 'z'];
    for (let i = 0; i < axes.length; i++) {
        const axis = axes[i];
        const o = origin[axis] - center[axis];
        const d = dir[axis];
        const h = half[axis];
        if (Math.abs(d) < 1e-9) {
            if (Math.abs(o) > h) return null;
            continue;
        }
        let t1 = (-h - o) / d;
        let t2 = (h - o) / d;
        if (t1 > t2) {
            const swap = t1;
            t1 = t2;
            t2 = swap;
        }
        if (t1 > tMin) tMin = t1;
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) return null;
    }
    return tMin;
};

const isValidRayDirection = (dx, dy, dz) => (
    Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz) &&
    (dx * dx + dy * dy + dz * dz) > 1e-18
);

/** 默认碰撞掩码：16 层全开 */
export const DEFAULT_COLLISION_MASK = 0xffff;

const dot3 = (u, v) => u.x * v.x + u.y * v.y + u.z * v.z;

/**
 * three.js Euler 'XYZ'（M = RX·RY·RZ，角度制）的三个列向量，即本地轴在世界系的方向。
 * 与 three-runtime 的 rotation.set(rx, ry, rz) 约定一致。
 */
export const eulerBasis = (rxDeg, ryDeg, rzDeg) => {
    const rad = Math.PI / 180;
    const a = Math.cos(toNumber(rxDeg, 0) * rad);
    const b = Math.sin(toNumber(rxDeg, 0) * rad);
    const c = Math.cos(toNumber(ryDeg, 0) * rad);
    const d = Math.sin(toNumber(ryDeg, 0) * rad);
    const e = Math.cos(toNumber(rzDeg, 0) * rad);
    const f = Math.sin(toNumber(rzDeg, 0) * rad);
    return [
        {x: c * e, y: a * f + b * d * e, z: b * f - a * d * e},
        {x: -c * f, y: a * e - b * d * f, z: b * e + a * d * f},
        {x: d, y: -b * c, z: a * c}
    ];
};

/** 射线 vs 旋转后的盒（OBB）：把射线变换到本地系再走 slab 求交 */
export const raycastObb = (origin, dir, center, half, basis) => {
    const o = {x: origin.x - center.x, y: origin.y - center.y, z: origin.z - center.z};
    const localOrigin = {x: dot3(o, basis[0]), y: dot3(o, basis[1]), z: dot3(o, basis[2])};
    const localDir = {x: dot3(dir, basis[0]), y: dot3(dir, basis[1]), z: dot3(dir, basis[2])};
    return raycastAabb(localOrigin, localDir, {x: 0, y: 0, z: 0}, half);
};

/** 自己的碰撞掩码是否包含对方的碰撞层 */
const layerAllows = (self, other) => {
    const selfState = getState(self);
    const otherState = getState(other);
    const mask = Math.round(toNumber(selfState ? selfState.collisionMask : DEFAULT_COLLISION_MASK, DEFAULT_COLLISION_MASK));
    const layer = Math.round(toNumber(otherState ? otherState.layer : 0, 0));
    return ((mask >> layer) & 1) === 1;
};

/** 从 target 的几何中心沿方向 (dx,dy,dz) 发射射线，返回命中的最近 3D 角色（自身除外，按层掩码过滤，旋转目标用 OBB） */
export const raycastFromTarget = (vm, target, dx, dy, dz, maxDist) => {
    if (!is3DTarget(target) || !isValidRayDirection(dx, dy, dz)) return null;
    const max = Math.max(0, toNumber(maxDist, 100));
    if (max <= 0) return null;
    const length = Math.sqrt((dx * dx) + (dy * dy) + (dz * dz));
    const dir = {x: dx / length, y: dy / length, z: dz / length};
    const origin = getWorldBounds(target).center;
    const targets = (vm && vm.runtime && vm.runtime.targets) || [];
    let best = null;
    for (let i = 0; i < targets.length; i++) {
        const other = targets[i];
        if (!other || other === target || other.isStage || !other.visible || !is3DTarget(other)) continue;
        if (!layerAllows(target, other)) continue;
        const box = getWorldBounds(other);
        if (!box) continue;
        const otherState = getState(other);
        let t;
        if (otherState && (otherState.rx || otherState.ry || otherState.rz)) {
            const basis = eulerBasis(otherState.rx, otherState.ry, otherState.rz);
            t = raycastObb(origin, dir, box.center, box.half, basis);
        } else {
            t = raycastAabb(origin, dir, box.center, box.half);
        }
        if (t !== null && t <= max && (!best || t < best.distance)) {
            best = {target: other, distance: t};
        }
    }
    return best;
};

/** 两组 AABB（center + half）是否相交 */
export const aabbOverlap = (centerA, halfA, centerB, halfB) => (
    Math.abs(centerA.x - centerB.x) < halfA.x + halfB.x &&
    Math.abs(centerA.y - centerB.y) < halfA.y + halfB.y &&
    Math.abs(centerA.z - centerB.z) < halfA.z + halfB.z
);

/** 两个 3D 角色的 AABB 是否重叠 */
export const targetsOverlap = (a, b) => {
    const boxA = getWorldBounds(a);
    const boxB = getWorldBounds(b);
    if (!boxA || !boxB) return false;
    return aabbOverlap(boxA.center, boxA.half, boxB.center, boxB.half);
};

/** 收集场景里除自身外的可见 3D 角色 */
export const otherVisible3DTargets = (vm, target) => {
    const targets = (vm && vm.runtime && vm.runtime.targets) || [];
    const result = [];
    for (let i = 0; i < targets.length; i++) {
        const other = targets[i];
        if (!other || other === target || other.isStage || !other.visible || !is3DTarget(other)) continue;
        result.push(other);
    }
    return result;
};

/**
 * 逐轴移动 + AABB 碰撞回退（Godot move_and_slide 的简化版）。
 * 沿 X → Y → Z 依次尝试；每轴按 0.25 世界单位分步推进（最多 32 步），
 * 碰到阻挡时停在上一个无重叠的位置，不会瞬移穿过薄障碍。
 * 只考虑对方碰撞层 ∈ 自己碰撞掩码的角色。
 * 返回 {blocked: {x, y, z}}，并直接把最终位置写回 target / state。
 */
export const moveWithCollision = (vm, target, dx, dy, dz) => {
    const state = getState(target);
    const unit = UNIT_PIXELS;
    const start = {
        x: toNumber(target.x, 0),
        y: toNumber(target.y, 0),
        z: state ? toNumber(state.z, 0) : 0
    };
    const want = {
        x: start.x + toNumber(dx, 0) * unit,
        y: start.y + toNumber(dy, 0) * unit,
        z: start.z + toNumber(dz, 0)
    };
    const others = otherVisible3DTargets(vm, target).filter(other => layerAllows(target, other));
    const blocked = {x: false, y: false, z: false};
    const pos = {x: start.x, y: start.y, z: start.z};
    const apply = next => {
        target.x = next.x;
        target.y = next.y;
        if (state) state.z = next.z;
    };
    const hitsAnything = () => {
        const boxSelf = getWorldBounds(target);
        if (!boxSelf) return false;
        return others.some(other => {
            const boxOther = getWorldBounds(other);
            return boxOther ? aabbOverlap(boxSelf.center, boxSelf.half, boxOther.center, boxOther.half) : false;
        });
    };
    for (const axis of ['x', 'y', 'z']) {
        const delta = want[axis] - pos[axis];
        if (Math.abs(delta) < 1e-9) continue;
        // 单位：x/y 用像素，z 用世界单位；步长统一 0.25 世界单位（15px）
        const axisDeltaWorld = axis === 'z' ? delta : delta / unit;
        const steps = clamp(Math.ceil(Math.abs(axisDeltaWorld) / 0.25), 1, 32);
        const inc = delta / steps;
        for (let i = 0; i < steps; i++) {
            const next = {x: pos.x, y: pos.y, z: pos.z};
            next[axis] += inc;
            apply(next);
            if (hitsAnything()) {
                apply(pos);
                blocked[axis] = true;
                break;
            }
            pos[axis] = next[axis];
        }
    }
    return {blocked};
};

/** 地面判定：贴地（0.15 容差）或脚下一个细探测盒压在其他角色顶上 */
export const isTargetOnFloor = (vm, target) => {
    if (!is3DTarget(target)) return false;
    const state = getState(target);
    const bounds = getBounds(target);
    if (!state || !bounds) return false;
    const bottom = target.y / UNIT_PIXELS - bounds.hy;
    if (bottom - toNumber(state.ground, DEFAULT_GROUND_Y) <= 0.15) return true;
    const world = getWorldBounds(target);
    if (!world) return false;
    const probe = {
        center: {x: world.center.x, y: world.center.y - world.half.y - 0.06, z: world.center.z},
        half: {x: world.half.x * 0.9, y: 0.06, z: world.half.z * 0.9}
    };
    const others = otherVisible3DTargets(vm, target).filter(other => layerAllows(target, other));
    return others.some(other => {
        const boxOther = getWorldBounds(other);
        return boxOther ? aabbOverlap(probe.center, probe.half, boxOther.center, boxOther.half) : false;
    });
};

/* ---- 输入（手柄 / 鼠标捕获）---- */

const fwInput = {
    listenersBound: false,
    mouseDX: 0,
    mouseDY: 0
};

const bindInputListeners = () => {
    if (fwInput.listenersBound || typeof document === 'undefined') return;
    fwInput.listenersBound = true;
    document.addEventListener('mousemove', event => {
        if (typeof document === 'undefined' || !document.pointerLockElement) return;
        fwInput.mouseDX += event.movementX || 0;
        fwInput.mouseDY += event.movementY || 0;
    });
    document.addEventListener('pointerlockchange', () => {
        if (typeof document !== 'undefined' && !document.pointerLockElement) {
            fwInput.mouseDX = 0;
            fwInput.mouseDY = 0;
        }
    });
};

const get3DCanvas = () => {
    if (typeof document === 'undefined') return null;
    const layer = document.querySelector('.floorwarp3d-layer');
    return layer ? layer.querySelector('canvas') : null;
};

/** 在手柄列表里选择指定序号的手柄；序号非法时回退到第一个已连接手柄 */
export const readGamepad = (pads, padIndex) => {
    if (!Array.isArray(pads)) return null;
    const index = Math.round(toNumber(padIndex, 0));
    if (index >= 0 && index < pads.length && pads[index]) return pads[index];
    for (let i = 0; i < pads.length; i++) {
        if (pads[i]) return pads[i];
    }
    return null;
};

const listGamepads = () => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return [];
    try {
        return Array.from(navigator.getGamepads() || []).filter(Boolean);
    } catch (e) {
        return [];
    }
};

const DEFAULT_BOUNDS = {hx: 1, hy: 1, hz: 1, halfY: 1};

export const stepPhysics = (vm, dt, boundsProvider) => {
    if (!vm || !vm.runtime) return;
    const timeScale = clamp(toNumber(getEffectiveWorld(vm).timeScale, 1), 0, 20);
    if (timeScale <= 0) return;
    const clampedDt = clamp(dt * timeScale, 0, 0.05);
    if (clampedDt <= 0) return;
    const runtime = vm.runtime;
    const dynamicBodies = [];
    const targets = runtime.targets || [];
    for (const target of targets) {
        if (!is3DTarget(target) || !target.visible) continue;
        const state = getState(target);
        if (!state.solid && !state.physics) continue;
        // 边界由渲染层每帧写入 target._fwBounds，避免物理步进里重复遍历顶点
        const bounds = target._fwBounds || (boundsProvider ? boundsProvider(target) : DEFAULT_BOUNDS);
        dynamicBodies.push({target, state, bounds});
        if (!state.physics || target.dragging) continue;
        state.vy -= state.gravity * clampedDt;
        let x = target.x / UNIT_PIXELS + state.vx * clampedDt;
        let y = target.y / UNIT_PIXELS + state.vy * clampedDt;
        let z = state.z + state.vz * clampedDt;
        const floor = state.ground + bounds.hy;
        if (y <= floor) {
            y = floor;
            if (state.vy < -1.0) {
                emitLandedSignal(vm, target);
            }
            if (state.vy < 0) {
                state.vy = -state.vy * state.bounce;
                if (Math.abs(state.vy) < 0.55) state.vy = 0;
            }
            state.onGround = true;
        } else {
            state.onGround = false;
        }
        const drag = clamp(toNumber(state.airDrag, 0.5), 0, 1);
        const airDrag = Math.pow(1 - 0.03 * drag, clampedDt * 60);
        state.vx *= airDrag;
        state.vz *= airDrag;
        const friction = clamp(toNumber(state.friction, 0), 0, 1);
        if (friction > 0) {
            const frictionDrag = Math.exp(-friction * 8 * clampedDt);
            state.vx *= frictionDrag;
            state.vz *= frictionDrag;
            if (state.onGround) {
                state.vy *= Math.exp(-friction * 4 * clampedDt);
            }
        }
        target.setXY(x * UNIT_PIXELS, y * UNIT_PIXELS);
        state.z = z;
    }
    if (dynamicBodies.length > 1) {
        // 沿 X 轴扫描排序：物体越多，比两两配对快得越多
        const sorted = dynamicBodies
            .map(body => ({
                body,
                px: body.target.x / UNIT_PIXELS,
                left: body.target.x / UNIT_PIXELS - body.bounds.hx
            }))
            .sort((a, b) => a.left - b.left);
        for (let i = 0; i < sorted.length; i++) {
            const a = sorted[i];
            const right = a.px + a.body.bounds.hx;
            for (let j = i + 1; j < sorted.length; j++) {
                const b = sorted[j];
                if (b.left > right) break;
                if (!a.body.state.physics && !b.body.state.physics) continue;
                resolvePair(vm, a.body, b.body);
            }
        }
    }
};

/* ---- 补间动画 ---- */

const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

// 缓动曲线表：名字与 floorwarp3d 积木下拉菜单的取值一一对应
export const TWEEN_EASINGS = {
    linear: t => t,
    easeInQuad: t => t * t,
    easeOutQuad: t => 1 - (1 - t) * (1 - t),
    easeInOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - (Math.pow(-2 * t + 2, 2) / 2)),
    easeInCubic: t => t * t * t,
    easeOutCubic,
    easeInOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (Math.pow(-2 * t + 2, 3) / 2)),
    easeInQuart: t => t * t * t * t,
    easeOutQuart: t => 1 - Math.pow(1 - t, 4),
    easeInOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    easeOutBack: t => {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + (c3 * Math.pow(t - 1, 3)) + (c1 * Math.pow(t - 1, 2));
    },
    easeOutBounce: t => {
        const n1 = 7.5625;
        const d1 = 2.75;
        if (t < 1 / d1) return n1 * t * t;
        if (t < 2 / d1) {
            const u = t - (1.5 / d1);
            return (n1 * u * u) + 0.75;
        }
        if (t < 2.5 / d1) {
            const u = t - (2.25 / d1);
            return (n1 * u * u) + 0.9375;
        }
        const u = t - (2.625 / d1);
        return (n1 * u * u) + 0.984375;
    },
    easeOutElastic: t => {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        const c4 = (2 * Math.PI) / 3;
        return Math.pow(2, -10 * t) * Math.sin(((t * 10) - 0.75) * c4) + 1;
    }
};

export const TWEEN_LOOP_MODES = ['none', 'loop', 'pingpong'];

export const resolveTweenEasing = name => {
    const key = name == null ? '' : String(name);
    if (key === 'default' || key === '') return 'easeOutCubic';
    return Object.prototype.hasOwnProperty.call(TWEEN_EASINGS, key) ? key : 'easeOutCubic';
};

export const resolveTweenLoop = name => {
    const key = name == null ? '' : String(name).toLowerCase();
    return TWEEN_LOOP_MODES.indexOf(key) === -1 ? 'none' : key;
};

const startTween = (target, fields, duration, easing, loopMode) => {
    const state = getState(target);
    if (!state) return;
    const easingName = resolveTweenEasing(easing);
    target.fwTween = {
        fields,
        from: {
            x: target.x / UNIT_PIXELS,
            y: target.y / UNIT_PIXELS,
            z: state.z,
            rx: state.rx,
            ry: state.ry,
            rz: state.rz,
            scale: state.scale3d
        },
        easing: easingName,
        easingFn: TWEEN_EASINGS[easingName],
        loopMode: resolveTweenLoop(loopMode),
        elapsed: 0,
        duration: Math.max(0.01, toNumber(duration, 0.6))
    };
};

export const stepTweens = (vm, dt) => {
    if (!vm || !vm.runtime) return;
    const targets = vm.runtime.targets || [];
    for (const target of targets) {
        const tween = target.fwTween;
        if (!tween) continue;
        const state = getState(target);
        if (!state) {
            target.fwTween = null;
            continue;
        }
        tween.elapsed += dt;
        const total = tween.elapsed / tween.duration;
        const looping = tween.loopMode === 'loop' || tween.loopMode === 'pingpong';
        let progress;
        if (looping) {
            const cycle = Math.floor(total);
            progress = total - cycle;
            if (tween.loopMode === 'pingpong' && cycle % 2 === 1) progress = 1 - progress;
        } else {
            progress = Math.min(1, total);
        }
        const ease = tween.easingFn || easeOutCubic;
        const k = ease(progress);
        const {from, fields} = tween;
        if (fields.x != null || fields.y != null || fields.z != null) {
            const x = from.x + ((fields.x == null ? from.x : fields.x) - from.x) * k;
            const y = from.y + ((fields.y == null ? from.y : fields.y) - from.y) * k;
            const z = from.z + ((fields.z == null ? from.z : fields.z) - from.z) * k;
            target.setXY(x * UNIT_PIXELS, y * UNIT_PIXELS);
            state.z = z;
        }
        if (fields.scale != null) {
            state.scale3d = from.scale + (fields.scale - from.scale) * k;
        }
        if (fields.rx != null) state.rx = from.rx + (fields.rx - from.rx) * k;
        if (fields.ry != null) state.ry = from.ry + (fields.ry - from.ry) * k;
        if (fields.rz != null) state.rz = from.rz + (fields.rz - from.rz) * k;
        if (!looping && total >= 1) target.fwTween = null;
    }
};

/* ---- 关键帧动画时间轴 ---- */

// 可被关键帧驱动的属性；键名与 capturePose 的字段一一对应
export const ANIMATION_PROPERTIES = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale'];
export const ANIMATION_PROPERTY_LABELS = {
    x: '位置 X',
    y: '位置 Y',
    z: '位置 Z',
    rx: '旋转 X',
    ry: '旋转 Y',
    rz: '旋转 Z',
    scale: '缩放 %'
};
export const DEFAULT_ANIMATION_DURATION = 2;
const ANIMATION_MIN_DURATION = 0.1;
const ANIMATION_MAX_DURATION = 600;

export const normalizeAnimationClip = (clip, index = 0) => {
    const source = clip && typeof clip === 'object' ? clip : {};
    const duration = clamp(
        toNumber(source.duration, DEFAULT_ANIMATION_DURATION),
        ANIMATION_MIN_DURATION,
        ANIMATION_MAX_DURATION
    );
    const skeletal = source.skeletal === true;
    const rawTracks = !skeletal && source.tracks && typeof source.tracks === 'object' ? source.tracks : {};
    const tracks = {};
    ANIMATION_PROPERTIES.forEach(prop => {
        const rawKeys = Array.isArray(rawTracks[prop]) ? rawTracks[prop] : [];
        const keys = rawKeys
            .filter(key => key && Number.isFinite(Number(key.t)) && Number.isFinite(Number(key.v)))
            .map(key => ({
                t: clamp(Number(key.t), 0, duration),
                v: Number(key.v),
                easing: Object.prototype.hasOwnProperty.call(TWEEN_EASINGS, key.easing) ? key.easing : 'linear'
            }))
            .sort((a, b) => a.t - b.t);
        // 同一时间只保留最后一个关键帧
        const unique = [];
        keys.forEach(key => {
            if (unique.length && Math.abs(unique[unique.length - 1].t - key.t) < 0.001) {
                unique[unique.length - 1] = key;
            } else {
                unique.push(key);
            }
        });
        if (unique.length) tracks[prop] = unique;
    });
    return {
        id: String(source.id || `anim_${index + 1}`),
        name: String(source.name || `动画 ${index + 1}`).slice(0, 40),
        duration,
        loop: source.loop !== false,
        skeletal,
        tracks
    };
};

export const getAnimations = target => {
    const data = get3DData(target);
    if (!data || !Array.isArray(data.animations)) return [];
    return data.animations.map((clip, index) => normalizeAnimationClip(clip, index));
};

const ensureAnimationList = target => {
    const data = get3DData(target);
    if (!data) return null;
    if (!Array.isArray(data.animations)) data.animations = [];
    return data.animations;
};

export const findAnimationClip = (target, clipId) => {
    const list = getAnimations(target);
    return list.find(clip => clip.id === clipId) || null;
};

export const createAnimationClip = (target, name) => {
    const list = ensureAnimationList(target);
    if (!list) return null;
    const used = new Set(list.map(clip => clip && clip.name));
    let label = name ? String(name).slice(0, 40) : '';
    if (!label) {
        let n = list.length + 1;
        while (used.has(`动画 ${n}`)) n++;
        label = `动画 ${n}`;
    }
    const clip = normalizeAnimationClip({
        id: uid('anim'),
        name: label,
        duration: DEFAULT_ANIMATION_DURATION,
        loop: true,
        tracks: {}
    }, list.length);
    list.push(clip);
    return clip;
};

export const updateAnimationClip = (target, clipId, patch = {}) => {
    const list = ensureAnimationList(target);
    if (!list) return null;
    const index = list.findIndex(clip => clip && clip.id === clipId);
    if (index < 0) return null;
    const current = normalizeAnimationClip(list[index], index);
    const next = normalizeAnimationClip({
        ...current,
        ...patch,
        id: current.id
    }, index);
    list[index] = next;
    if (target.fwAnim && target.fwAnim.clipId === clipId) target.fwAnim.clip = next;
    return next;
};

export const removeAnimationClip = (target, clipId) => {
    const list = ensureAnimationList(target);
    if (!list) return false;
    const index = list.findIndex(clip => clip && clip.id === clipId);
    if (index < 0) return false;
    list.splice(index, 1);
    if (target.fwAnim && target.fwAnim.clipId === clipId) target.fwAnim = null;
    return true;
};

export const capturePose = target => {
    if (!is3DTarget(target)) return null;
    const state = getState(target);
    return {
        x: target.x / UNIT_PIXELS,
        y: target.y / UNIT_PIXELS,
        z: state.z,
        rx: state.rx,
        ry: state.ry,
        rz: state.rz,
        scale: state.scale3d
    };
};

export const applyAnimationPose = (target, pose) => {
    if (!is3DTarget(target) || !pose) return;
    const state = getState(target);
    const hasX = Number.isFinite(pose.x);
    const hasY = Number.isFinite(pose.y);
    if (hasX || hasY) {
        const x = hasX ? pose.x : target.x / UNIT_PIXELS;
        const y = hasY ? pose.y : target.y / UNIT_PIXELS;
        target.setXY(x * UNIT_PIXELS, y * UNIT_PIXELS);
    }
    if (Number.isFinite(pose.z)) state.z = pose.z;
    if (Number.isFinite(pose.rx)) state.rx = pose.rx;
    if (Number.isFinite(pose.ry)) state.ry = pose.ry;
    if (Number.isFinite(pose.rz)) state.rz = pose.rz;
    if (Number.isFinite(pose.scale)) state.scale3d = Math.max(0, pose.scale);
};

export const setAnimationKeyframe = (target, clipId, prop, time, value, easing) => {
    if (ANIMATION_PROPERTIES.indexOf(prop) === -1) return null;
    const list = ensureAnimationList(target);
    if (!list) return null;
    const index = list.findIndex(clip => clip && clip.id === clipId);
    if (index < 0) return null;
    const clip = normalizeAnimationClip(list[index], index);
    const t = Math.round(clamp(toNumber(time, 0), 0, clip.duration) * 1000) / 1000;
    const keys = clip.tracks[prop] ? clip.tracks[prop].slice() : [];
    const at = keys.findIndex(key => Math.abs(key.t - t) < 0.001);
    const autoEase = () => {
        if (easing && Object.prototype.hasOwnProperty.call(TWEEN_EASINGS, easing)) return easing;
        if (at >= 0 && keys[at]) return keys[at].easing;
        return 'linear';
    };
    const key = {t, v: toNumber(value, 0), easing: autoEase()};
    if (at >= 0) keys[at] = key;
    else keys.push(key);
    keys.sort((a, b) => a.t - b.t);
    clip.tracks[prop] = keys;
    list[index] = clip;
    if (target.fwAnim && target.fwAnim.clipId === clipId) target.fwAnim.clip = clip;
    return clip;
};

export const removeAnimationKeyframe = (target, clipId, prop, time) => {
    if (ANIMATION_PROPERTIES.indexOf(prop) === -1) return null;
    const list = ensureAnimationList(target);
    if (!list) return null;
    const index = list.findIndex(clip => clip && clip.id === clipId);
    if (index < 0) return null;
    const clip = normalizeAnimationClip(list[index], index);
    const t = clamp(toNumber(time, 0), 0, clip.duration);
    const keys = (clip.tracks[prop] || []).filter(key => Math.abs(key.t - t) >= 0.001);
    if (keys.length) clip.tracks[prop] = keys;
    else delete clip.tracks[prop];
    list[index] = clip;
    if (target.fwAnim && target.fwAnim.clipId === clipId) target.fwAnim.clip = clip;
    return clip;
};

/** 在任意时刻采样动画：返回该时间点被关键帧驱动的属性值（未驱动的属性不出现） */
export const sampleAnimationClip = (clip, time) => {
    if (!clip || !clip.tracks) return {};
    if (clip.skeletal) return {}; // 骨骼片段由 three-runtime 的 AnimationMixer 驱动
    const duration = Math.max(0.001, toNumber(clip.duration, DEFAULT_ANIMATION_DURATION));
    const t = clamp(toNumber(time, 0), 0, duration);
    const pose = {};
    ANIMATION_PROPERTIES.forEach(prop => {
        const keys = clip.tracks[prop];
        if (!Array.isArray(keys) || !keys.length) return;
        if (keys.length === 1 || t <= keys[0].t) {
            pose[prop] = keys[0].v;
            return;
        }
        const last = keys[keys.length - 1];
        if (t >= last.t) {
            pose[prop] = last.v;
            return;
        }
        for (let i = 0; i < keys.length - 1; i++) {
            const a = keys[i];
            const b = keys[i + 1];
            if (t < a.t || t > b.t) continue;
            const span = b.t - a.t;
            const raw = span > 1e-9 ? (t - a.t) / span : 1;
            const ease = TWEEN_EASINGS[a.easing] || TWEEN_EASINGS.linear;
            pose[prop] = a.v + (b.v - a.v) * ease(raw);
            break;
        }
    });
    return pose;
};

const resolveAnimationClip = (target, nameOrId) => {
    const list = getAnimations(target);
    if (!list.length) return null;
    const key = nameOrId == null ? '' : String(nameOrId).trim();
    if (!key) return list[0];
    const lower = key.toLowerCase();
    const direct = list.find(clip => clip.id === key || clip.name === key ||
        clip.name.toLowerCase() === lower);
    if (direct) return direct;
    if (/^\d+$/.test(key)) return list[clamp(toNumber(key, 1) - 1, 0, list.length - 1)];
    return null;
};

export const playAnimationClip = (vm, target, nameOrId) => {
    const clip = resolveAnimationClip(target, nameOrId);
    if (!clip) return false;
    target.fwTween = null;
    target.fwAnim = {
        clipId: clip.id,
        clipName: clip.name,
        time: 0,
        clip
    };
    notify(vm);
    return true;
};

export const stepAnimations = (vm, dt) => {
    if (!vm || !vm.runtime) return;
    const timeScale = clamp(toNumber(getEffectiveWorld(vm).timeScale, 1), 0, 20);
    if (timeScale <= 0) return;
    const scaled = Math.max(0, toNumber(dt, 0)) * timeScale;
    const targets = vm.runtime.targets || [];
    for (const target of targets) {
        const anim = target.fwAnim;
        if (!anim) continue;
        if (!is3DTarget(target)) {
            target.fwAnim = null;
            continue;
        }
        let clip = anim.clip;
        if (!clip) {
            const resolved = typeof anim.clipId === 'string' ?
                resolveAnimationClip(target, anim.clipId) : null;
            clip = resolved ? normalizeAnimationClip(resolved, 0) : null;
        }
        if (!clip) {
            target.fwAnim = null;
            continue;
        }
        const duration = Math.max(0.001, toNumber(clip.duration, DEFAULT_ANIMATION_DURATION));
        anim.time = toNumber(anim.time, 0) + scaled;
        let t;
        if (clip.loop) {
            t = anim.time % duration;
            if (t < 0) t += duration;
        } else if (anim.time >= duration) {
            t = duration;
        } else {
            t = anim.time;
        }
        applyAnimationPose(target, sampleAnimationClip(clip, t));
        if (!clip.loop && anim.time >= duration) target.fwAnim = null;
    }
};

/* ---- 粒子 ---- */

export const stepParticles = (vm, dt) => {
    const list = vm && vm.fwParticles;
    if (!list || !list.length) return;
    const world = getEffectiveWorld(vm);
    const gravity = toNumber(world.particleGravity, 6);
    const scaled = dt * clamp(toNumber(world.timeScale, 1), 0, 20);
    if (scaled <= 0) return;
    let write = 0;
    for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life -= scaled;
        if (p.life <= 0) continue;
        p.vy -= gravity * scaled;
        p.x += p.vx * scaled;
        p.y += p.vy * scaled;
        p.z += p.vz * scaled;
        list[write++] = p;
    }
    list.length = write;
};

const resolvePair = (vm, a, b) => {
    const pa = [a.target.x / UNIT_PIXELS, a.target.y / UNIT_PIXELS, a.state.z];
    const pb = [b.target.x / UNIT_PIXELS, b.target.y / UNIT_PIXELS, b.state.z];
    const overlap = [
        a.bounds.hx + b.bounds.hx - Math.abs(pa[0] - pb[0]),
        a.bounds.hy + b.bounds.hy - Math.abs(pa[1] - pb[1]),
        a.bounds.hz + b.bounds.hz - Math.abs(pa[2] - pb[2])
    ];
    if (overlap[0] <= 0 || overlap[1] <= 0 || overlap[2] <= 0) return;
    let axis = 0;
    if (overlap[1] < overlap[axis]) axis = 1;
    if (overlap[2] < overlap[axis]) axis = 2;
    const delta = pa[axis] - pb[axis];
    const sign = delta >= 0 ? 1 : -1;
    const push = overlap[axis] + 0.001;
    const shareA = a.state.physics && b.state.physics ? 0.5 : (a.state.physics ? 1 : 0);
    const shareB = a.state.physics && b.state.physics ? 0.5 : (b.state.physics ? 1 : 0);
    pa[axis] += sign * push * shareA;
    pb[axis] -= sign * push * shareB;
    const velA = [a.state.vx, a.state.vy, a.state.vz][axis];
    const velB = [b.state.vx, b.state.vy, b.state.vz][axis];
    const relative = (velA - velB) * sign;
    if (relative < 0) {
        const restitution = Math.max(a.state.bounce, b.state.bounce);
        const impulse = (-(1 + restitution) * relative) / (shareA + shareB || 1);
        if (a.state.physics) {
            const mass = Math.max(0.05, toNumber(a.state.mass, 1));
            a.state[['vx', 'vy', 'vz'][axis]] += (sign * impulse * shareA) / mass;
        }
        if (b.state.physics) {
            const mass = Math.max(0.05, toNumber(b.state.mass, 1));
            b.state[['vx', 'vy', 'vz'][axis]] -= (sign * impulse * shareB) / mass;
        }
    }
    if (a.state.physics) a.target.setXY(pa[0] * UNIT_PIXELS, pa[1] * UNIT_PIXELS);
    a.state.z = pa[2];
    if (b.state.physics) b.target.setXY(pb[0] * UNIT_PIXELS, pb[1] * UNIT_PIXELS);
    b.state.z = pb[2];
    if (vm.runtime) vm.runtime.requestRedraw();
};

export const saveModelToTarget = (vm, target, model) => {
    if (!is3DTarget(target)) return;
    const data = get3DData(target);
    const state = getState(target);
    const index = clamp(state.modelIndex, 0, data.models.length - 1);
    data.models[index] = model;
    bumpModel(model);
    notify(vm, {projectChanged: true});
};

export {toNumber, clamp, UNIT_PIXELS};
