import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {clamp, getWorld, makeIcon, patchWorld, toNumber} from '../_bridge.js';

const iconURI = makeIcon('#eab308', '☀');

export const LIGHT_PRESETS = {
    studio: {name: '工作室', ambient: 0.8, ambientColor: '#ffffff', sunIntensity: 2.0, sunColor: '#ffffff', sunDirection: [-0.5, 1, 0.8], lights: [
        {x: 3, y: 4, z: 3, color: '#ffffff', intensity: 1.2, distance: 14},
        {x: -3, y: 3, z: -2, color: '#dbeafe', intensity: 0.9, distance: 12}
    ]},
    neon: {name: '赛博霓虹', ambient: 0.35, ambientColor: '#7c3aed', sunIntensity: 0.8, sunColor: '#c084fc', sunDirection: [-0.3, 0.8, 0.5], lights: [
        {x: -4, y: 2, z: 2, color: '#ec4899', intensity: 2.4, distance: 12},
        {x: 4, y: 2, z: -2, color: '#06b6d4', intensity: 2.4, distance: 12}
    ]},
    candle: {name: '烛光', ambient: 0.18, ambientColor: '#f59e0b', sunIntensity: 0.25, sunColor: '#fb923c', sunDirection: [0, 1, 0], lights: [
        {x: 0, y: 1.5, z: 1, color: '#ff9d3b', intensity: 2.6, distance: 7}
    ]},
    daylight: {name: '日光', ambient: 0.9, ambientColor: '#ffffff', sunIntensity: 3.0, sunColor: '#fff6e0', sunDirection: [-0.45, 1, 0.65], lights: []},
    stage: {name: '舞台聚光', ambient: 0.25, ambientColor: '#cbd5e1', sunIntensity: 1.4, sunColor: '#ffffff', sunDirection: [0, 1, 0.3], lights: [
        {x: -3, y: 5, z: 2, color: '#f43f5e', intensity: 2.0, distance: 16},
        {x: 0, y: 5, z: 0, color: '#ffffff', intensity: 2.2, distance: 16},
        {x: 3, y: 5, z: 2, color: '#38bdf8', intensity: 2.0, distance: 16}
    ]}
};

const withLights = fn => {
    const world = getWorld();
    const lights = Array.isArray(world.lights) ? world.lights.map(item => ({...item})) : [];
    fn(lights);
    patchWorld({lights: lights.slice(0, 8)});
    return lights.length;
};

class Fw3DLightingExtension {
    getInfo () {
        return {
            id: 'fw3DLighting',
            name: '3D 灯光与阴影',
            color1: '#eab308',
            color2: '#ca8a04',
            color3: '#a16207',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                preset: {acceptReporters: true, items: Object.keys(LIGHT_PRESETS).map(k => ({text: LIGHT_PRESETS[k].name, value: k}))},
                onOff: {acceptReporters: true, items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]}
            },
            blocks: [
                {opcode: 'applyPreset', text: '3D 灯光预设 [PRESET]', blockType: BlockType.COMMAND,
                    arguments: {PRESET: {type: ArgumentType.STRING, menu: 'preset', defaultValue: 'studio'}}},
                {opcode: 'addPointLight', text: '3D 添加点光源 x:[X] y:[Y] z:[Z] 颜色 [COLOR] 强度 [INTENSITY]', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 3},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0},
                        COLOR: {type: ArgumentType.COLOR, defaultValue: '#ffffff'},
                        INTENSITY: {type: ArgumentType.NUMBER, defaultValue: 1.2}
                    }},
                {opcode: 'setLightPos', text: '3D 第 [INDEX] 光源位置 x:[X] y:[Y] z:[Z]', blockType: BlockType.COMMAND,
                    arguments: {
                        INDEX: {type: ArgumentType.NUMBER, defaultValue: 1},
                        X: {type: ArgumentType.NUMBER}, Y: {type: ArgumentType.NUMBER, defaultValue: 3}, Z: {type: ArgumentType.NUMBER}
                    }},
                {opcode: 'setLightColor', text: '3D 第 [INDEX] 光源颜色 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {INDEX: {type: ArgumentType.NUMBER, defaultValue: 1}, COLOR: {type: ArgumentType.COLOR, defaultValue: '#ffffff'}}},
                {opcode: 'setLightIntensity', text: '3D 第 [INDEX] 光源强度 [VALUE]', blockType: BlockType.COMMAND,
                    arguments: {INDEX: {type: ArgumentType.NUMBER, defaultValue: 1}, VALUE: {type: ArgumentType.NUMBER, defaultValue: 1.2}}},
                {opcode: 'removeLight', text: '3D 移除第 [INDEX] 个光源', blockType: BlockType.COMMAND,
                    arguments: {INDEX: {type: ArgumentType.NUMBER, defaultValue: 1}}},
                {opcode: 'clearLights', text: '3D 清空所有点光源', blockType: BlockType.COMMAND},
                {opcode: 'lightCount', text: '3D 点光源数量', blockType: BlockType.REPORTER},
                '---',
                {opcode: 'setShadows', text: '3D 阴影 [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}},
                {opcode: 'setShadowQuality', text: '3D 阴影质量 [LEVEL]（0–2）', blockType: BlockType.COMMAND,
                    arguments: {LEVEL: {type: ArgumentType.NUMBER, defaultValue: 1}}},
                {opcode: 'setGroundVisible', text: '3D 地面网格 [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'on'}}}
            ]
        };
    }
    applyPreset (args) {
        const p = LIGHT_PRESETS[args.PRESET] || LIGHT_PRESETS.studio;
        patchWorld({
            ambient: p.ambient,
            ambientColor: p.ambientColor,
            sunIntensity: p.sunIntensity,
            sunColor: p.sunColor,
            sunDirection: [...p.sunDirection],
            lights: p.lights.map(item => ({...item}))
        });
        return p.name;
    }
    addPointLight (args) {
        return withLights(lights => lights.push({
            x: toNumber(args.X), y: toNumber(args.Y, 3), z: toNumber(args.Z),
            color: String(args.COLOR || '#ffffff'),
            intensity: clamp(toNumber(args.INTENSITY, 1.2), 0, 10),
            distance: 14
        }));
    }
    setLightPos (args) {
        const i = clamp(Math.round(toNumber(args.INDEX, 1)) - 1, 0, 7);
        return withLights(lights => {
            if (lights[i]) {
                lights[i].x = toNumber(args.X);
                lights[i].y = toNumber(args.Y, 3);
                lights[i].z = toNumber(args.Z);
            }
        });
    }
    setLightColor (args) {
        const i = clamp(Math.round(toNumber(args.INDEX, 1)) - 1, 0, 7);
        return withLights(lights => {
            if (lights[i]) lights[i].color = String(args.COLOR || '#ffffff');
        });
    }
    setLightIntensity (args) {
        const i = clamp(Math.round(toNumber(args.INDEX, 1)) - 1, 0, 7);
        return withLights(lights => {
            if (lights[i]) lights[i].intensity = clamp(toNumber(args.VALUE, 1.2), 0, 10);
        });
    }
    removeLight (args) {
        const i = clamp(Math.round(toNumber(args.INDEX, 1)) - 1, 0, 7);
        return withLights(lights => {
            if (i < lights.length) lights.splice(i, 1);
        });
    }
    clearLights () { patchWorld({lights: []}); }
    lightCount () { return (getWorld().lights || []).length; }
    setShadows (args) { patchWorld({showShadow: String(args.STATE) === 'on'}); }
    setShadowQuality (args) { patchWorld({shadowQuality: clamp(Math.round(toNumber(args.LEVEL, 1)), 0, 2)}); }
    setGroundVisible (args) { patchWorld({groundVisible: String(args.STATE) === 'on'}); }
}

export default Fw3DLightingExtension;
