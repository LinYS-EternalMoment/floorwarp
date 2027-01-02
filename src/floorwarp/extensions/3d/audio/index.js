import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {clamp, getWorld, makeIcon, toNumber} from '../_bridge.js';

const iconURI = makeIcon('#f59e0b', '♪');

const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
const PRESETS = {
    coin: {freq: 988, end: 1319, duration: 0.16, wave: 'sine', volume: 0.35},
    jump: {freq: 280, end: 620, duration: 0.18, wave: 'triangle', volume: 0.4},
    laser: {freq: 1200, end: 180, duration: 0.22, wave: 'sawtooth', volume: 0.3},
    explosion: {freq: 140, end: 38, duration: 0.5, wave: 'square', volume: 0.45},
    powerup: {freq: 440, end: 880, duration: 0.35, wave: 'triangle', volume: 0.4},
    hit: {freq: 210, end: 90, duration: 0.12, wave: 'square', volume: 0.35},
    click: {freq: 660, end: 660, duration: 0.05, wave: 'sine', volume: 0.25}
};

const contexts = new WeakMap();

export const getAudioState = vm => {
    if (!vm) return null;
    if (!vm.fwAudio) vm.fwAudio = {
        listener: [0, 0, 8],
        master: 0.8,
        active: []
    };
    return vm.fwAudio;
};

const ensureContext = vm => {
    if (typeof window === 'undefined' || !window.AudioContext && !window.webkitAudioContext) return null;
    let ctx = contexts.get(vm);
    if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        ctx = new Ctor();
        contexts.set(vm, ctx);
    }
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume().catch(() => {});
    return ctx;
};

export const listenerPosition = vm => {
    const state = getAudioState(vm);
    if (!state) return [0, 0, 8];
    const world = getWorld(vm);
    const pos = world.cameraFree ? world.cameraPos : null;
    if (world.cameraFollowListener !== false && pos && pos.length === 3) {
        return [toNumber(pos[0]), toNumber(pos[1], 2), toNumber(pos[2], 8)];
    }
    return state.listener;
};

export const distanceToListener = (vm, x, y, z) => {
    const ear = listenerPosition(vm);
    return Math.hypot(toNumber(x) - ear[0], toNumber(y) - ear[1], toNumber(z) - ear[2]);
};

export const playTone3D = (vm, options = {}) => {
    const state = getAudioState(vm);
    if (!state) return 0;
    const ctx = ensureContext(vm);
    const x = toNumber(options.x, 0);
    const y = toNumber(options.y, 0);
    const z = toNumber(options.z, 0);
    const freq = clamp(toNumber(options.freq, 440), 20, 8000);
    const endFreq = clamp(toNumber(options.endFreq, freq), 20, 8000);
    const duration = clamp(toNumber(options.duration, 0.25), 0.02, 8);
    const volume = clamp(toNumber(options.volume, 0.4), 0, 2) * clamp(state.master, 0, 2);
    const dist = distanceToListener(vm, x, y, z);
    const attenuation = 1 / (1 + dist * 0.12);
    const ear = listenerPosition(vm);
    const pan = clamp((x - ear[0]) / 8, -1, 1);
    if (ctx) {
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = WAVES.indexOf(options.wave) >= 0 ? options.wave : 'sine';
            osc.frequency.setValueAtTime(freq, now);
            if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
            gain.gain.setValueAtTime(Math.max(0.0001, volume * attenuation), now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            let tail = gain;
            if (typeof ctx.createStereoPanner === 'function') {
                const stereo = ctx.createStereoPanner();
                stereo.pan.value = pan;
                gain.connect(stereo);
                tail = stereo;
            }
            osc.connect(gain);
            tail.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
            state.active.push(osc);
            osc.onended = () => {
                state.active = state.active.filter(item => item !== osc);
            };
        } catch (e) {
            // 音频被浏览器策略拦截时静默降级
        }
    }
    return Math.round(attenuation * 100) / 100;
};

export const stopAllAudio = vm => {
    const state = getAudioState(vm);
    if (!state) return;
    state.active.forEach(osc => {
        try {
            osc.stop();
        } catch (e) {
            // ignore
        }
    });
    state.active = [];
};

class FwSpatialAudioExtension {
    getInfo () {
        return {
            id: 'fwSpatialAudio',
            name: '3D 空间音效',
            color1: '#f59e0b',
            color2: '#d97706',
            color3: '#b45309',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                wave: {acceptReporters: true, items: WAVES.map(w => ({text: w, value: w}))},
                preset: {acceptReporters: true, items: Object.keys(PRESETS).map(k => ({text: k, value: k}))},
                onOff: {acceptReporters: true, items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]}
            },
            blocks: [
                {opcode: 'playToneAt', text: '3D 在 x:[X] y:[Y] z:[Z] 播放音色 [WAVE] 频率 [FREQ] 时长 [DUR] 秒', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0},
                        WAVE: {type: ArgumentType.STRING, menu: 'wave', defaultValue: 'sine'},
                        FREQ: {type: ArgumentType.NUMBER, defaultValue: 440},
                        DUR: {type: ArgumentType.NUMBER, defaultValue: 0.3}
                    }},
                {opcode: 'playPreset', text: '3D 播放音效 [PRESET] 于 x:[X] y:[Y] z:[Z]', blockType: BlockType.COMMAND,
                    arguments: {
                        PRESET: {type: ArgumentType.STRING, menu: 'preset', defaultValue: 'coin'},
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0}
                    }},
                {opcode: 'setListener', text: '3D 听觉位置设为 x:[X] y:[Y] z:[Z]', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 8}
                    }},
                {opcode: 'followCamera', text: '3D 听觉跟随摄像机 [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}},
                {opcode: 'setMasterVolume', text: '3D 音量设为 [VALUE]', blockType: BlockType.COMMAND,
                    arguments: {VALUE: {type: ArgumentType.NUMBER, defaultValue: 0.8}}},
                {opcode: 'stopAll', text: '3D 停止所有音效', blockType: BlockType.COMMAND},
                {opcode: 'getDistance', text: '3D 与听觉的距离 x:[X] y:[Y] z:[Z]', blockType: BlockType.REPORTER,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0}
                    }}
            ]
        };
    }
    playToneAt (args) {
        return playTone3D(globalThis.__fwVm, {
            x: args.X, y: args.Y, z: args.Z,
            wave: args.WAVE, freq: args.FREQ, duration: args.DUR
        });
    }
    playPreset (args) {
        const vm = this.vm || globalThis.__fwVm;
        const preset = PRESETS[args.PRESET] || PRESETS.coin;
        return playTone3D(vm, {
            x: args.X, y: args.Y, z: args.Z,
            wave: preset.wave, freq: preset.freq, endFreq: preset.end,
            duration: preset.duration, volume: preset.volume
        });
    }
    setListener (args) {
        const vm = this.vm || globalThis.__fwVm;
        const state = getAudioState(vm);
        if (state) state.listener = [toNumber(args.X), toNumber(args.Y), toNumber(args.Z, 8)];
    }
    followCamera (args) {
        const vm = this.vm || globalThis.__fwVm;
        const world = getWorld(vm);
        world.cameraFollowListener = String(args.STATE) === 'on';
    }
    setMasterVolume (args) {
        const vm = this.vm || globalThis.__fwVm;
        const state = getAudioState(vm);
        if (state) state.master = clamp(toNumber(args.VALUE, 0.8), 0, 2);
    }
    stopAll () { stopAllAudio(this.vm || globalThis.__fwVm); }
    getDistance (args) { return Math.round(distanceToListener(this.vm || globalThis.__fwVm, args.X, args.Y, args.Z) * 100) / 100; }
}

export {PRESETS};
export default FwSpatialAudioExtension;
