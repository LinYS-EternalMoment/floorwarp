import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {
    clamp,
    editingTarget,
    engineApi,
    findTarget,
    getVm,
    makeIcon,
    patchOverrides,
    patchWorld,
    toNumber
} from '../_bridge.js';

const iconURI = makeIcon('#ec4899', '✦');

const PRESETS = {
    magic: {color: '#c084fc', count: 36, speed: 3.5, life: 1.2, bloom: true, shake: 0.12},
    explosion: {color: '#f97316', count: 60, speed: 7, life: 0.9, bloom: true, shake: 0.35},
    fireworks: {color: '#facc15', count: 80, speed: 6, life: 1.8, bloom: true, shake: 0.08},
    heal: {color: '#4ade80', count: 28, speed: 2.2, life: 1.5, bloom: true, shake: 0},
    portal: {color: '#38bdf8', count: 48, speed: 4.5, life: 1.4, bloom: true, shake: 0.18}
};

export const burstAtPosition = (vm, x, y, z, count, color, speed, life) => {
    if (!vm) return 0;
    if (!Array.isArray(vm.fwParticles)) vm.fwParticles = [];
    const n = clamp(Math.round(toNumber(count, 20)), 1, 120);
    const budget = Math.max(0, 2000 - vm.fwParticles.length);
    const total = Math.min(n, budget);
    const spd = clamp(toNumber(speed, 3), 0, 30);
    const lifeSec = clamp(toNumber(life, 1), 0.1, 10);
    for (let i = 0; i < total; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        vm.fwParticles.push({
            x: toNumber(x), y: toNumber(y), z: toNumber(z),
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.abs(Math.cos(phi)) * spd,
            vz: Math.sin(phi) * Math.sin(theta) * spd,
            color: String(color || '#ffd166'),
            size: 0.07 + Math.random() * 0.06,
            life: lifeSec,
            maxLife: lifeSec
        });
    }
    return total;
};

export const shakeCamera = (vm, intensity, duration) => {
    if (!vm || !vm.runtime) return;
    const amp = clamp(toNumber(intensity, 0.2), 0, 3);
    const ms = clamp(toNumber(duration, 0.35), 0.05, 5) * 1000;
    patchOverrides({cameraShake: {intensity: amp, duration: ms, until: Date.now() + ms}}, vm);
};

class Fw3DFXExtension {
    getInfo () {
        return {
            id: 'fw3DFX',
            name: '3D 粒子与特效',
            color1: '#ec4899',
            color2: '#db2777',
            color3: '#be185d',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                preset: {acceptReporters: true, items: Object.keys(PRESETS).map(k => ({text: k, value: k}))},
                onOff: {acceptReporters: true, items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]}
            },
            blocks: [
                {opcode: 'burstAt', text: '3D 在 x:[X] y:[Y] z:[Z] 爆发 [COUNT] 粒子 颜色 [COLOR] 速度 [SPEED]', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0},
                        COUNT: {type: ArgumentType.NUMBER, defaultValue: 24},
                        COLOR: {type: ArgumentType.COLOR, defaultValue: '#ffd166'},
                        SPEED: {type: ArgumentType.NUMBER, defaultValue: 3}
                    }},
                {opcode: 'burstOn', text: '3D 角色 [TARGET] 爆发 [COUNT] 粒子 颜色 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {
                        TARGET: {type: ArgumentType.STRING, defaultValue: ''},
                        COUNT: {type: ArgumentType.NUMBER, defaultValue: 24},
                        COLOR: {type: ArgumentType.COLOR, defaultValue: '#ffd166'}
                    }},
                {opcode: 'applyPreset', text: '3D 特效预设 [PRESET]', blockType: BlockType.COMMAND,
                    arguments: {PRESET: {type: ArgumentType.STRING, menu: 'preset', defaultValue: 'magic'}}},
                {opcode: 'clearParticles', text: '3D 清除所有粒子', blockType: BlockType.COMMAND},
                {opcode: 'particleCount', text: '3D 当前粒子数', blockType: BlockType.REPORTER},
                {opcode: 'setParticleGravity', text: '3D 粒子重力设为 [VALUE]', blockType: BlockType.COMMAND,
                    arguments: {VALUE: {type: ArgumentType.NUMBER, defaultValue: 6}}},
                '---',
                {opcode: 'cameraShake', text: '3D 摄像机震动 强度 [INTENSITY] 时长 [DURATION] 秒', blockType: BlockType.COMMAND,
                    arguments: {
                        INTENSITY: {type: ArgumentType.NUMBER, defaultValue: 0.2},
                        DURATION: {type: ArgumentType.NUMBER, defaultValue: 0.35}
                    }},
                {opcode: 'setBloom', text: '3D 泛光 Bloom [STATE] 强度 [STRENGTH]', blockType: BlockType.COMMAND,
                    arguments: {
                        STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'},
                        STRENGTH: {type: ArgumentType.NUMBER, defaultValue: 0.6}
                    }},
                {opcode: 'setSSAO', text: '3D 环境光遮蔽 SSAO [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}},
                {opcode: 'setFXAA', text: '3D 抗锯齿 FXAA [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}}
            ]
        };
    }
    burstAt (args) {
        return burstAtPosition(getVm(), args.X, args.Y, args.Z, args.COUNT, args.COLOR, args.SPEED, 1.2);
    }
    burstOn (args) {
        const vm = getVm();
        const target = findTarget(args.TARGET, vm) || editingTarget(vm);
        if (!target) return 0;
        return engineApi.burstParticles(vm, target, args.COUNT, args.COLOR, 3, 1.2);
    }
    applyPreset (args) {
        const vm = getVm();
        const preset = PRESETS[args.PRESET] || PRESETS.magic;
        const target = editingTarget(vm);
        if (target) engineApi.burstParticles(vm, target, preset.count, preset.color, preset.speed, preset.life);
        if (preset.shake) shakeCamera(vm, preset.shake, 0.35);
        engineApi.setPostSettings(vm, {postBloom: Boolean(preset.bloom)});
        return preset.color;
    }
    clearParticles () { engineApi.stopParticles(getVm()); }
    particleCount () {
        const vm = getVm();
        return vm && Array.isArray(vm.fwParticles) ? vm.fwParticles.length : 0;
    }
    setParticleGravity (args) { patchWorld({particleGravity: clamp(toNumber(args.VALUE, 6), 0, 30)}); }
    cameraShake (args) { shakeCamera(getVm(), args.INTENSITY, args.DURATION); }
    setBloom (args) {
        engineApi.setPostSettings(getVm(), {
            postBloom: String(args.STATE) === 'on',
            postBloomStrength: clamp(toNumber(args.STRENGTH, 0.6), 0, 3)
        });
    }
    setSSAO (args) { engineApi.setPostSettings(getVm(), {postSSAO: String(args.STATE) === 'on'}); }
    setFXAA (args) { engineApi.setPostSettings(getVm(), {postFXAA: String(args.STATE) === 'on'}); }
}

export {PRESETS};
export default Fw3DFXExtension;
