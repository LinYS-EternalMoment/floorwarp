import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {
    clamp,
    engineApi,
    findTarget,
    getVm,
    makeIcon,
    getState,
    mixHex,
    toNumber,
    uid
} from '../_bridge.js';

const iconURI = makeIcon('#14b8a6', '▶');

export const EASINGS = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'elastic', 'bounce'];

export const ease = (name, t) => {
    const k = clamp(toNumber(t), 0, 1);
    switch (name) {
    case 'easeIn': return k * k * k;
    case 'easeOut': return 1 - Math.pow(1 - k, 3);
    case 'easeInOut': return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    case 'elastic': return k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    case 'bounce': {
        const n = 7.5625;
        const d = 2.75;
        let x = k;
        if (x < 1 / d) return n * x * x;
        if (x < 2 / d) { x -= 1.5 / d; return n * x * x + 0.75; }
        if (x < 2.5 / d) { x -= 2.25 / d; return n * x * x + 0.9375; }
        x -= 2.625 / d;
        return n * x * x + 0.984375;
    }
    default: return k;
    }
};

export const applyTweenValue = (vm, tween, k) => {
    const target = tween.target;
    const from = tween.from;
    const to = tween.to;
    const values = from.map((v, i) => v + (to[i] - v) * k);
    if (tween.orbit) {
        const angle = k * toNumber(tween.turns, 1) * Math.PI * 2;
        const c = tween.center || [0, 0, 0];
        engineApi.setPosition(vm, target,
            c[0] + Math.cos(angle) * tween.radius,
            c[1],
            c[2] + Math.sin(angle) * tween.radius
        );
    } else if (tween.kind === 'position') engineApi.setPosition(vm, target, values[0], values[1], values[2]);
    else if (tween.kind === 'rotation') engineApi.setRotation(vm, target, values[0], values[1], values[2]);
    else if (tween.kind === 'scale') engineApi.setScale3D(vm, target, clamp(values[0], 2, 1000));
    else if (tween.kind === 'color') engineApi.setColor(vm, target, mixHex(from[0], to[0], k));
};

/** 步进所有补间，返回剩余补间数（纯函数，便于单测） */
export const stepTweens = (vm, dt) => {
    const list = vm && vm.fw3DTweens;
    if (!list || !list.length) return 0;
    const step = clamp(toNumber(dt, 1 / 60), 0, 1);
    let write = 0;
    for (let i = 0; i < list.length; i++) {
        const tw = list[i];
        tw.elapsed = (tw.elapsed || 0) + step;
        const duration = Math.max(0.01, toNumber(tw.duration, 1));
        const raw = clamp(tw.elapsed / duration, 0, 1);
        const k = ease(tw.easing, raw);
        applyTweenValue(vm, tw, k);
        if (raw < 1) {
            list[write++] = tw;
        } else if (tw.loop) {
            tw.elapsed = 0;
            list[write++] = tw;
        }
    }
    list.length = write;
    return write;
};

const ensureScheduler = vm => {
    if (!vm || !vm.runtime || vm._fw3DTweenHooked) return;
    const original = vm.runtime._step;
    if (typeof original !== 'function') return;
    vm.runtime._step = function (...args) {
        stepTweens(vm, 1 / 60);
        return original.apply(this, args);
    };
    vm._fw3DTweenHooked = true;
};

const addTween = (vm, tween) => {
    if (!vm || !vm.runtime) return '';
    ensureScheduler(vm);
    if (!Array.isArray(vm.fw3DTweens)) vm.fw3DTweens = [];
    const entry = {
        id: uid('tween'),
        elapsed: 0,
        easing: 'easeInOut',
        loop: false,
        ...tween
    };
    vm.fw3DTweens.push(entry);
    return entry.id;
};

const cancelTarget = (vm, targetId) => {
    if (!vm || !Array.isArray(vm.fw3DTweens)) return 0;
    const before = vm.fw3DTweens.length;
    vm.fw3DTweens = vm.fw3DTweens.filter(tw => !targetId || tw.target.id !== targetId);
    return before - vm.fw3DTweens.length;
};

class Fw3DAnimationExtension {
    getInfo () {
        return {
            id: 'fw3DAnimation',
            name: '3D 动画与补间',
            color1: '#14b8a6',
            color2: '#0d9488',
            color3: '#0f766e',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                easing: {acceptReporters: true, items: EASINGS.map(name => ({text: name, value: name}))},
                onOff: {acceptReporters: true, items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]}
            },
            blocks: [
                {opcode: 'tweenPosition', text: '3D 补间移动角色 [TARGET] 到 x:[X] y:[Y] z:[Z] 用时 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {
                        TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        X: {type: ArgumentType.NUMBER}, Y: {type: ArgumentType.NUMBER}, Z: {type: ArgumentType.NUMBER},
                        DUR: {type: ArgumentType.NUMBER, defaultValue: 1}
                    }},
                {opcode: 'tweenRotation', text: '3D 补间旋转角色 [TARGET] 到 x:[X] y:[Y] z:[Z] 用时 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {
                        TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        X: {type: ArgumentType.NUMBER}, Y: {type: ArgumentType.NUMBER, defaultValue: 360}, Z: {type: ArgumentType.NUMBER},
                        DUR: {type: ArgumentType.NUMBER, defaultValue: 1}
                    }},
                {opcode: 'tweenScale', text: '3D 补间缩放角色 [TARGET] 到 [SCALE]% 用时 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        SCALE: {type: ArgumentType.NUMBER, defaultValue: 200}, DUR: {type: ArgumentType.NUMBER, defaultValue: 1}}},
                {opcode: 'tweenColor', text: '3D 补间变色角色 [TARGET] 到 [COLOR] 用时 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        COLOR: {type: ArgumentType.COLOR, defaultValue: '#ff0000'}, DUR: {type: ArgumentType.NUMBER, defaultValue: 1}}},
                {opcode: 'setEasing', text: '3D 补间缓动设为 [EASING]', blockType: BlockType.COMMAND,
                    arguments: {EASING: {type: ArgumentType.STRING, menu: 'easing', defaultValue: 'easeInOut'}}},
                {opcode: 'orbit', text: '3D 让角色 [TARGET] 绕 x:[X] y:[Y] z:[Z] 公转 半径 [RADIUS] 圈数 [TURNS] 用时 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {
                        TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        X: {type: ArgumentType.NUMBER}, Y: {type: ArgumentType.NUMBER}, Z: {type: ArgumentType.NUMBER},
                        RADIUS: {type: ArgumentType.NUMBER, defaultValue: 3},
                        TURNS: {type: ArgumentType.NUMBER, defaultValue: 1},
                        DUR: {type: ArgumentType.NUMBER, defaultValue: 3}
                    }},
                {opcode: 'stopTargetAnimations', text: '3D 停止角色 [TARGET] 的补间动画', blockType: BlockType.COMMAND,
                    arguments: {TARGET: {type: ArgumentType.STRING, defaultValue: ''}}},
                {opcode: 'stopAllAnimations', text: '3D 停止全部补间动画', blockType: BlockType.COMMAND},
                {opcode: 'animationCount', text: '3D 进行中的补间动画数', blockType: BlockType.REPORTER}
            ]
        };
    }
    tweenPosition (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm);
        if (!target) return '';
        const pos = engineApi.getPosition(target) || {x: 0, y: 0, z: 0};
        return addTween(vm, {
            target, kind: 'position', easing: vm.fw3DEasing || 'easeInOut',
            duration: clamp(toNumber(args.DUR, 1), 0.05, 60),
            from: [pos.x, pos.y, pos.z],
            to: [toNumber(args.X), toNumber(args.Y), toNumber(args.Z)]
        });
    }
    tweenRotation (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm);
        if (!target) return '';
        const rot = engineApi.getRotation(target) || {rx: 0, ry: 0, rz: 0};
        return addTween(vm, {
            target, kind: 'rotation', easing: vm.fw3DEasing || 'easeInOut',
            duration: clamp(toNumber(args.DUR, 1), 0.05, 60),
            from: [rot.rx, rot.ry, rot.rz],
            to: [toNumber(args.X), toNumber(args.Y), toNumber(args.Z)]
        });
    }
    tweenScale (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm);
        if (!target) return '';
        return addTween(vm, {
            target, kind: 'scale', easing: vm.fw3DEasing || 'easeInOut',
            duration: clamp(toNumber(args.DUR, 1), 0.05, 60),
            from: [toNumber(target.size, 100)],
            to: [clamp(toNumber(args.SCALE, 200), 2, 1000)]
        });
    }
    tweenColor (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm);
        if (!target) return '';
        const state = getState(target);
        const model = target.sprite.fw3d && target.sprite.fw3d.models &&
            target.sprite.fw3d.models[state ? state.modelIndex : 0];
        const obj = model && model.objects && model.objects[0];
        return addTween(vm, {
            target, kind: 'color', easing: vm.fw3DEasing || 'easeInOut',
            duration: clamp(toNumber(args.DUR, 1), 0.05, 60),
            from: [(state && state.colorOverride) || (obj && obj.color) || '#ffffff'],
            to: [String(args.COLOR || '#ff0000')]
        });
    }
    setEasing (args) {
        const vm = getVm();
        if (vm) vm.fw3DEasing = EASINGS.indexOf(args.EASING) >= 0 ? args.EASING : 'linear';
    }
    orbit (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm);
        if (!target) return '';
        return addTween(vm, {
            target, kind: 'position', easing: 'linear', loop: true,
            duration: clamp(toNumber(args.DUR, 3), 0.1, 120),
            center: [toNumber(args.X), toNumber(args.Y), toNumber(args.Z)],
            radius: clamp(toNumber(args.RADIUS, 3), 0, 30),
            turns: clamp(toNumber(args.TURNS, 1), -20, 20),
            orbit: true
        });
    }
    stopTargetAnimations (args) {
        const target = findTarget(args.TARGET, getVm());
        return cancelTarget(getVm(), target && target.id);
    }
    stopAllAnimations () { return cancelTarget(getVm(), null); }
    animationCount () {
        const vm = getVm();
        return vm && Array.isArray(vm.fw3DTweens) ? vm.fw3DTweens.length : 0;
    }
}

export default Fw3DAnimationExtension;
