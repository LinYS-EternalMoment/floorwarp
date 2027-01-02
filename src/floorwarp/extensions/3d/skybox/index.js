import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {clamp, getWorld, makeIcon, mixHex, patchOverrides, patchWorld, toNumber} from '../_bridge.js';

const iconURI = makeIcon('#38bdf8', '☁');

const PRESETS = {
    clear: {name: '晴空', top: '#4aa8ff', bottom: '#dff0ff', fogColor: '#cfe6ff', ambient: '#ffffff', sun: '#fff6e0', sunIntensity: 2.3, density: 0.02, fog: false},
    sunset: {name: '黄昏', top: '#3b2b7a', bottom: '#ff9a5a', fogColor: '#ffb98a', ambient: '#ffd9b3', sun: '#ff8a4c', sunIntensity: 1.9, density: 0.035, fog: true},
    night: {name: '夜空', top: '#080d24', bottom: '#24345e', fogColor: '#1c2948', ambient: '#8fa8d8', sun: '#9fc0ff', sunIntensity: 0.75, density: 0.04, fog: true},
    cyber: {name: '赛博霓虹', top: '#16082e', bottom: '#7b2ff7', fogColor: '#5b21b6', ambient: '#c084fc', sun: '#f0abfc', sunIntensity: 1.6, density: 0.05, fog: true},
    mist: {name: '晨雾', top: '#9fb6cc', bottom: '#e8eef5', fogColor: '#dce6f2', ambient: '#ffffff', sun: '#fff8ec', sunIntensity: 1.4, density: 0.075, fog: true},
    space: {name: '深空', top: '#02040d', bottom: '#0b1430', fogColor: '#080d1f', ambient: '#6b7fb8', sun: '#dbeafe', sunIntensity: 0.9, density: 0.012, fog: false}
};

const applyPreset = key => {
    const preset = PRESETS[key] || PRESETS.clear;
    patchWorld({
        skyTop: preset.top,
        skyBottom: preset.bottom,
        fogColor: preset.fogColor,
        fogDensity: preset.density,
        fog: preset.fog,
        ambientColor: preset.ambient,
        sunColor: preset.sun,
        sunIntensity: preset.sunIntensity
    });
    return preset.name;
};

/** 根据 0–24 小时计算昼夜天空、太阳角度和色温 */
const applyTimeOfDay = hour => {
    const h = ((toNumber(hour, 12) % 24) + 24) % 24;
    const day = clamp(Math.sin(((h - 6) / 12) * Math.PI), 0, 1);
    const dawn = clamp(1 - Math.abs(h - 6) / 2.5, 0, 1);
    const dusk = clamp(1 - Math.abs(h - 18) / 2.5, 0, 1);
    const top = mixHex('#080d24', '#3b82f6', day);
    const bottom = mixHex(mixHex('#1b2548', '#cfeaff', day), '#ff9a5a', Math.max(dawn, dusk));
    const sunColor = mixHex('#9fc0ff', '#fff6e0', day);
    const angle = ((h - 6) / 12) * Math.PI;
    const dir = [Math.cos(angle) * 0.85, Math.max(-0.25, Math.sin(angle)), 0.55];
    patchWorld({
        skyTop: top,
        skyBottom: bottom,
        fogColor: bottom,
        fog: Math.max(dawn, dusk) > 0.4,
        sunColor,
        sunIntensity: 0.3 + day * 2.2,
        ambientColor: mixHex('#6f82b5', '#ffffff', day),
        ambient: 0.28 + day * 0.45,
        sunDirection: dir
    });
    return Math.round(h * 10) / 10;
};

class FwSkyboxExtension {
    getInfo () {
        return {
            id: 'fwSkybox',
            name: '3D 天空盒与大气',
            color1: '#38bdf8',
            color2: '#0ea5e9',
            color3: '#0284c7',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                preset: {
                    acceptReporters: true,
                    items: Object.keys(PRESETS).map(key => ({text: PRESETS[key].name, value: key}))
                },
                onOff: {
                    acceptReporters: true,
                    items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]
                }
            },
            blocks: [
                {opcode: 'applyPreset', text: '3D 天空预设 [PRESET]', blockType: BlockType.COMMAND,
                    arguments: {PRESET: {type: ArgumentType.STRING, menu: 'preset', defaultValue: 'clear'}}},
                {opcode: 'setGradient', text: '3D 天空渐变 顶部 [TOP] 底部 [BOTTOM]', blockType: BlockType.COMMAND,
                    arguments: {TOP: {type: ArgumentType.COLOR, defaultValue: '#4aa8ff'}, BOTTOM: {type: ArgumentType.COLOR, defaultValue: '#dff0ff'}}},
                {opcode: 'clearSky', text: '3D 清除天空渐变', blockType: BlockType.COMMAND},
                {opcode: 'setTimeOfDay', text: '3D 时间设为 [HOUR] 点（自动昼夜）', blockType: BlockType.COMMAND,
                    arguments: {HOUR: {type: ArgumentType.NUMBER, defaultValue: 12}}},
                '---',
                {opcode: 'setBackgroundColor', text: '3D 背景色设为 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {COLOR: {type: ArgumentType.COLOR, defaultValue: '#101827'}}},
                {opcode: 'setFog', text: '3D 大气雾 [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}},
                {opcode: 'setFogColor', text: '3D 雾颜色设为 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {COLOR: {type: ArgumentType.COLOR, defaultValue: '#cfe6ff'}}},
                {opcode: 'setFogDensity', text: '3D 雾浓度设为 [DENSITY]', blockType: BlockType.COMMAND,
                    arguments: {DENSITY: {type: ArgumentType.NUMBER, defaultValue: 0.04}}},
                {opcode: 'getFogDensity', text: '3D 雾浓度', blockType: BlockType.REPORTER},
                '---',
                {opcode: 'setAmbientIntensity', text: '3D 环境光强度设为 [VALUE]', blockType: BlockType.COMMAND,
                    arguments: {VALUE: {type: ArgumentType.NUMBER, defaultValue: 0.65}}},
                {opcode: 'setAmbientColor', text: '3D 环境光颜色设为 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {COLOR: {type: ArgumentType.COLOR, defaultValue: '#ffffff'}}},
                {opcode: 'setSunIntensity', text: '3D 太阳光强度设为 [VALUE]', blockType: BlockType.COMMAND,
                    arguments: {VALUE: {type: ArgumentType.NUMBER, defaultValue: 2.3}}},
                {opcode: 'setSunColor', text: '3D 太阳光颜色设为 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {COLOR: {type: ArgumentType.COLOR, defaultValue: '#fff6e0'}}},
                {opcode: 'setSunDirection', text: '3D 太阳方向 x:[X] y:[Y] z:[Z]', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: -0.45},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 1},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0.65}
                    }},
                {opcode: 'getSkyTop', text: '3D 天空顶部颜色', blockType: BlockType.REPORTER},
                {opcode: 'getSkyBottom', text: '3D 天空底部颜色', blockType: BlockType.REPORTER}
            ]
        };
    }
    applyPreset (args) { return applyPreset(args.PRESET); }
    setGradient (args) { patchWorld({skyTop: String(args.TOP || '#4aa8ff'), skyBottom: String(args.BOTTOM || '#dff0ff')}); }
    clearSky () { patchWorld({skyTop: null, skyBottom: null}); }
    setTimeOfDay (args) { return applyTimeOfDay(args.HOUR); }
    setBackgroundColor (args) { patchWorld({backgroundColor: args.COLOR ? String(args.COLOR) : null}); }
    setFog (args) { patchWorld({fog: String(args.STATE) === 'on'}); }
    setFogColor (args) { patchWorld({fogColor: String(args.COLOR || '#cfe6ff')}); }
    setFogDensity (args) { patchWorld({fogDensity: clamp(toNumber(args.DENSITY, 0.04), 0, 0.4)}); }
    getFogDensity () { return toNumber(getWorld().fogDensity, 0.04); }
    setAmbientIntensity (args) { patchOverrides({ambient: clamp(toNumber(args.VALUE, 0.65), 0, 5)}); }
    setAmbientColor (args) { patchOverrides({ambientColor: String(args.COLOR || '#ffffff')}); }
    setSunIntensity (args) { patchOverrides({sunIntensity: clamp(toNumber(args.VALUE, 2.3), 0, 10)}); }
    setSunColor (args) { patchOverrides({sunColor: String(args.COLOR || '#ffffff')}); }
    setSunDirection (args) {
        const x = toNumber(args.X, -0.45);
        const y = toNumber(args.Y, 1);
        const z = toNumber(args.Z, 0.65);
        const len = Math.sqrt(x * x + y * y + z * z) || 1;
        patchOverrides({sunDirection: [x / len, y / len, z / len]});
    }
    getSkyTop () { return getWorld().skyTop || ''; }
    getSkyBottom () { return getWorld().skyBottom || ''; }
}

export {PRESETS, applyPreset, applyTimeOfDay};
export default FwSkyboxExtension;
