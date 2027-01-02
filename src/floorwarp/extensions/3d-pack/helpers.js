/**
 * 3D 扩展包共用工具层：所有函数都落到真实引擎 API / 世界设置 / 粒子系统 / Web Audio。
 * 不造空壳积木，每个扩展的积木都有实际副作用或真实返回值。
 */
import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {
    callApi, clamp, editingTarget, engineApi, findTarget, get3DTargets,
    getRuntimeOverrides, getVm, makeIcon, patchOverrides, patchWorld, toNumber, create3DSprite
} from '../3d/_bridge.js';

export {BlockType, ArgumentType, clamp, create3DSprite, editingTarget, engineApi, findTarget, get3DTargets, getVm, makeIcon, patchOverrides, patchWorld, toNumber};

/** 读取运行态覆盖项（cameraFree、cameraPos、skyTop 等） */
export const overrideGet = key => {
    const vm = getVm();
    if (!vm || !vm.runtime) return undefined;
    const ov = getRuntimeOverrides(vm);
    return ov ? ov[key] : undefined;
};

export const onOffMenu = {
    onOff: {acceptReporters: true, items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]}
};

export const isOn = value => String(value || '').toLowerCase() !== 'off' && value !== false && value !== 0;

/** 只用 target 的读取型 API */
const TARGET_GETTERS = new Set([
    'getPosition', 'getRotation', 'getScale3D', 'getModelName', 'getModelCount',
    'getColor', 'getOpacity', 'isPhysics', 'getVelocity', 'getDistanceTo', 'getSpeed',
    'getFriction', 'getBounce', 'getGravity', 'getSize3D', 'isSolid', 'getRoughness',
    'getMetalness', 'getFacing', 'getFacingAxis', 'isFalling', 'getGroundHeight',
    'getAirDrag', 'getMass', 'getVisible3D', 'getEmissive', 'getWireframe',
    'getFlatShading', 'getLabel3D', 'isTweening', 'getTweenEasing', 'getTweenLoop',
    'isAnimating', 'getAnimationTime', 'getAnimationName', 'getVelocityY3D',
    'getLayer3D', 'getCollisionMask3D', 'getTexture', 'getMaterialMode', 'getPartCount',
    'isMouseCaptured3D', 'mouseDeltaX3D', 'mouseDeltaY3D', 'gamepadConnected3D',
    'gamepadAxis3D', 'gamepadButton3D'
]);

/** (vm, target, ...) 形式的角色操作 API */
const TARGET_METHODS = new Set([
    'setPosition', 'changePosition', 'setRotation', 'changeRotation', 'setScale3D',
    'setModel', 'nextModel', 'setColor', 'setOpacity', 'setPhysics', 'setGravity',
    'setVelocity', 'changeVelocity', 'setBounce', 'setGround', 'setSolid',
    'moveAxis3D', 'moveForward3D', 'jump3D', 'lookAt3D', 'pointInDirection3D',
    'getDistanceToTarget', 'setVelocityAxis', 'changeVelocityAxis', 'stopMotion3D',
    'setFriction', 'setRoughness', 'setMetalness', 'resetMaterial', 'setRotationAxis',
    'changeRotationAxis', 'changeOpacity', 'snapToGround', 'addPart', 'removePart',
    'setPositionAxis', 'changePositionAxis', 'turn3D', 'moveToSprite', 'lookAtSprite',
    'setAirDrag', 'setMass', 'touchingAny3D', 'getNearest3D', 'setVisible3D',
    'cloneModel3D', 'deleteModel3D', 'setEmissive', 'clearEmissive', 'setWireframe',
    'setFlatShading', 'setLabel3D', 'clearLabel3D', 'tweenPositionTo', 'tweenScaleTo',
    'tweenRotationTo', 'stopTween', 'playAnimation', 'stopAnimation', 'raycastDown',
    'raycastToSprite', 'raycast3D', 'raycastName3D', 'isOverlapping3D',
    'moveWithCollide3D', 'isOnFloor3D', 'setVelocityY3D', 'captureMouse3D',
    'releaseMouse3D', 'setLayer3D', 'setCollisionMask3D', 'burstParticles',
    'setTexture', 'clearTexture', 'setMaterialMode', 'getScreenPosition'
]);

const isTargetObj = value => Boolean(value && typeof value === 'object' &&
    (value.sprite || value.blocks || value.isStage));

/**
 * 调引擎 API：自动区分世界级 / 角色级 / 读取级，target 缺省时取当前编辑目标。
 * 因此 api('setColor', '#fff')、api('setColor', target, '#fff')、api('getPosition') 都可用。
 */
export const api = (method, ...args) => {
    const vm = getVm();
    const fn = engineApi[method];
    if (!vm || typeof fn !== 'function') return undefined;
    if (TARGET_GETTERS.has(method) || TARGET_METHODS.has(method)) {
        const explicit = isTargetObj(args[0]);
        const target = explicit ? args[0] : editingTarget(vm);
        const rest = explicit ? args.slice(1) : args;
        if (!target) return undefined;
        return TARGET_GETTERS.has(method) ? fn.call(engineApi, target, ...rest) :
            fn.call(engineApi, vm, target, ...rest);
    }
    return fn.call(engineApi, vm, ...args);
};

export const apiTarget = (method, target, ...args) => {
    const vm = getVm();
    if (!vm || typeof engineApi[method] !== 'function') return undefined;
    return engineApi[method](vm, target || editingTarget(vm), ...args);
};

/** 直接改运行态世界覆盖项（skyTop/fog/ambient/cameraAngle/groundY/...），与引擎 api 写入同源 */
export const worldPatch = patch => patchOverrides(patch);

/** 读当前世界覆盖/有效值 */
export const worldGet = key => {
    const vm = getVm();
    if (!vm || !vm.runtime) return undefined;
    const effective = callApi('getEffectiveWorld') || callApi('getWorld');
    const overrides = vm.runtime._fwWorldOverrides || {};
    return Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] :
        (effective ? effective[key] : undefined);
};

/** 给当前项目挂一个持久（仅运行态重入）的扩展状态表 */
export const extState = ext => {
    if (!ext._fwPackState) ext._fwPackState = {};
    return ext._fwPackState;
};

/** 创建 3D 角色并应用位置/缩放/颜色/物理 */
export const spawn3D = async (name, shape, x, y, z, color, scale, options = {}) => {
    const vm = getVm();
    if (!vm) return null;
    const label = String(name || shape || '3D 物体');
    const target = await create3DSprite(vm, {shape: shape || 'cube', name: label});
    if (!target) return null;
    api('setPosition', target, x, y, z);
    if (scale != null && Number(scale) > 0) api('setScale3D', target, toNumber(scale, 1) * 100);
    if (color) api('setColor', target, color);
    if (options.opacity != null) api('setOpacity', target, options.opacity);
    if (options.metalness != null) api('setMetalness', target, options.metalness);
    if (options.roughness != null) api('setRoughness', target, options.roughness);
    if (options.emissive) api('setEmissive', target, options.emissive);
    if (options.wireframe) api('setWireframe', target, isOn(options.wireframe) ? 'on' : 'off');
    if (options.physics) {
        api('setPhysics', target, 'on');
        if (options.bounce != null) api('setBounce', target, options.bounce);
        if (options.mass != null) api('setMass', target, options.mass);
        if (options.gravity != null) api('setGravity', target, options.gravity);
    }
    vm.emitTargetsUpdate && vm.emitTargetsUpdate();
    return target;
};

/** 在指定世界坐标发射粒子（复用引擎粒子池与 fx 扩展的算法） */
export const burst = (x, y, z, count, color, speed, life) => {
    const vm = getVm();
    if (!vm) return 0;
    if (!Array.isArray(vm.fwParticles)) vm.fwParticles = [];
    const n = Math.min(clamp(Math.round(toNumber(count, 24)), 1, 120), Math.max(0, 2000 - vm.fwParticles.length));
    const spd = clamp(toNumber(speed, 3), 0, 30);
    const sec = clamp(toNumber(life, 1.2), 0.1, 10);
    for (let i = 0; i < n; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        vm.fwParticles.push({
            x: toNumber(x), y: toNumber(y), z: toNumber(z),
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.abs(Math.cos(phi)) * spd,
            vz: Math.sin(phi) * Math.sin(theta) * spd,
            color: String(color || '#ffd166'),
            size: 0.06 + Math.random() * 0.07,
            life: sec, maxLife: sec
        });
    }
    return n;
};

/** Web Audio 合成单音，用于空间音效/提示类扩展 */
export const tone = (freq, duration, wave = 'sine', gain = 0.12) => {
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return false;
    try {
        if (!tone._ctx) tone._ctx = new Ctx();
        const ctx = tone._ctx;
        if (ctx.state === 'suspended') ctx.resume && ctx.resume();
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = ['sine', 'square', 'sawtooth', 'triangle'].includes(wave) ? wave : 'sine';
        osc.frequency.value = clamp(toNumber(freq, 440), 20, 8000);
        const sec = clamp(toNumber(duration, 0.25), 0.02, 5);
        amp.gain.setValueAtTime(clamp(toNumber(gain, 0.12), 0, 1), ctx.currentTime);
        amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + sec);
        osc.connect(amp);
        amp.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + sec);
        return true;
    } catch (e) {
        return false;
    }
};

/** 给所有 3D 角色批量执行操作 */
export const forEach3D = fn => {
    const targets = get3DTargets();
    targets.forEach((target, index) => {
        try {
            fn(target, index);
        } catch (e) {
            // 单个角色失败不影响其它角色
        }
    });
    return targets.length;
};

export const pickTarget = name => findTarget(name) || editingTarget();

export const parseColor = hex => {
    const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim());
    if (!m) return [255, 255, 255];
    const raw = m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1];
    return [0, 2, 4].map(i => parseInt(raw.slice(i, i + 2), 16));
};

export const toHex = (r, g, b) => '#' + [r, g, b]
    .map(v => clamp(Math.round(toNumber(v)), 0, 255).toString(16).padStart(2, '0'))
    .join('');

export const mixColor = (a, b, k) => {
    const ca = parseColor(a);
    const cb = parseColor(b);
    const t = clamp(toNumber(k), 0, 1);
    return toHex(ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t);
};

export const menu = (key, items) => ({
    [key]: {acceptReporters: true, items: items.map(([text, value]) => ({text, value}))}
});

export const block = (opcode, text, type, args = {}, fn) => ({
    opcode, text, type, args, fn
});

export const cmd = (opcode, text, args, fn) => block(opcode, text, BlockType.COMMAND, args, fn);
export const rep = (opcode, text, args, fn) => block(opcode, text, BlockType.REPORTER, args, fn);
export const bool = (opcode, text, args, fn) => block(opcode, text, BlockType.BOOLEAN, args, fn);

export const N = (defaultValue = 0) => ({type: ArgumentType.NUMBER, defaultValue});
export const S = (defaultValue = '', menuKey) => ({type: ArgumentType.STRING, defaultValue, ...(menuKey ? {menu: menuKey} : {})});
export const C = (defaultValue = '#ffffff') => ({type: ArgumentType.COLOR, defaultValue});
export const B = (defaultValue = false) => ({type: ArgumentType.BOOLEAN, defaultValue});

/** 规格语法糖：带默认分组与主题色 */
export const defineExt = (id, name, desc, glyph, color, blocks, extra = {}) => ({
    id, name, desc, glyph, color, blocks,
    group: extra.group || '3D 形状',
    color2: extra.color2 || color,
    color3: extra.color3 || '#4c1d95',
    menus: extra.menus || {}
});
