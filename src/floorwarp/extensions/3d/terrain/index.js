import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {
    clamp,
    createModel,
    createObject,
    getVm,
    makeIcon,
    patchWorld,
    saveModelToTarget,
    toNumber
} from '../_bridge.js';

const iconURI = makeIcon('#22c55e', '⛰');

const MODES = {
    flat: '平地',
    hills: '丘陵',
    mountain: '高山',
    valley: '山谷',
    ridge: '山脊',
    island: '岛屿'
};

const hash2 = (x, z, seed) => {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};

const smoothNoise = (x, z, seed) => {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const xf = x - xi;
    const zf = z - zi;
    const u = xf * xf * (3 - 2 * xf);
    const v = zf * zf * (3 - 2 * zf);
    const a = hash2(xi, zi, seed);
    const b = hash2(xi + 1, zi, seed);
    const c = hash2(xi, zi + 1, seed);
    const d = hash2(xi + 1, zi + 1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};

const fbm = (x, z, seed, octaves = 4) => {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += smoothNoise(x * freq, z * freq, seed + i * 31) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2;
    }
    return norm ? sum / norm : 0;
};

/** 生成高度图，纯函数，便于单测 */
export const generateHeightMap = (options = {}) => {
    const size = clamp(Math.round(toNumber(options.size, 16)), 4, 48);
    const cellSize = clamp(toNumber(options.cellSize, 0.6), 0.1, 4);
    const height = clamp(toNumber(options.height, 2.5), 0, 12);
    const mode = String(options.mode || 'hills');
    const seed = Math.round(toNumber(options.seed, 7));
    const freq = clamp(toNumber(options.frequency, 0.18), 0.02, 1);
    const heights = [];
    const half = size / 2;
    for (let z = 0; z <= size; z++) {
        for (let x = 0; x <= size; x++) {
            const nx = (x - half) * freq;
            const nz = (z - half) * freq;
            const n = fbm(nx, nz, seed, 4);
            const dx = (x - half) / half;
            const dz = (z - half) / half;
            const radial = Math.sqrt(dx * dx + dz * dz);
            let h = n;
            if (mode === 'flat') h = 0;
            else if (mode === 'mountain') h = Math.pow(n, 1.6) * 1.5;
            else if (mode === 'valley') h = radial * 0.9 + n * 0.3;
            else if (mode === 'ridge') h = 1 - Math.abs(n * 2 - 1);
            else if (mode === 'island') h = Math.max(0, (1 - radial) * 1.3) * (0.5 + n);
            heights.push(h * height);
        }
    }
    return {size, cellSize, height, mode, seed, frequencies: freq, heights};
};

export const sampleHeight = (map, x, z) => {
    if (!map || !Array.isArray(map.heights)) return 0;
    const n = map.size + 1;
    const gx = toNumber(x, 0) / map.cellSize + map.size / 2;
    const gz = toNumber(z, 0) / map.cellSize + map.size / 2;
    const x0 = clamp(Math.floor(gx), 0, n - 1);
    const z0 = clamp(Math.floor(gz), 0, n - 1);
    const x1 = clamp(x0 + 1, 0, n - 1);
    const z1 = clamp(z0 + 1, 0, n - 1);
    const tx = clamp(gx - x0, 0, 1);
    const tz = clamp(gz - z0, 0, 1);
    const h00 = map.heights[z0 * n + x0];
    const h10 = map.heights[z0 * n + x1];
    const h01 = map.heights[z1 * n + x0];
    const h11 = map.heights[z1 * n + x1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
};

/** 把高度图转成 3D 模型对象 */
export const buildTerrainObject = (map, color = '#4ade80') => {
    const n = map.size + 1;
    const vertices = [];
    const faces = [];
    for (let z = 0; z < n; z++) {
        for (let x = 0; x < n; x++) {
            const wx = (x - map.size / 2) * map.cellSize;
            const wz = (z - map.size / 2) * map.cellSize;
            vertices.push([wx, map.heights[z * n + x], wz]);
        }
    }
    const idx = (x, z) => z * n + x;
    for (let z = 0; z < map.size; z++) {
        for (let x = 0; x < map.size; x++) {
            faces.push([idx(x, z), idx(x, z + 1), idx(x + 1, z + 1), idx(x + 1, z)]);
        }
    }
    const obj = createObject('cube', {name: '程序化地形', color});
    obj.vertices = vertices;
    obj.faces = faces;
    obj.smooth = true;
    return obj;
};

const storeMap = (vm, map, target) => {
    vm.fwTerrain = map;
    if (target) {
        const model = createModel('cube', '地形');
        model.objects = [buildTerrainObject(map, vm.fwTerrainColor || '#4ade80')];
        saveModelToTarget(vm, target, model);
    }
    patchWorld({groundY: -0.35, groundVisible: false}, vm);
    return map.size;
};

const sculptAt = (vm, x, z, delta, radius) => {
    const map = vm && vm.fwTerrain;
    if (!map) return 0;
    const n = map.size + 1;
    const r = clamp(toNumber(radius, 2), 0.2, 20);
    const d = clamp(toNumber(delta, 0.5), -5, 5);
    let touched = 0;
    for (let gz = 0; gz < n; gz++) {
        for (let gx = 0; gx < n; gx++) {
            const wx = (gx - map.size / 2) * map.cellSize;
            const wz = (gz - map.size / 2) * map.cellSize;
            const dist = Math.hypot(wx - toNumber(x), wz - toNumber(z));
            if (dist > r) continue;
            const falloff = 1 - dist / r;
            map.heights[gz * n + gx] += d * falloff * falloff;
            touched += 1;
        }
    }
    if (touched && vm.fwTerrainTarget) {
        const model = createModel('cube', '地形');
        model.objects = [buildTerrainObject(map, vm.fwTerrainColor || '#4ade80')];
        saveModelToTarget(vm, vm.fwTerrainTarget, model);
    }
    return touched;
};

class FwTerrainExtension {
    getInfo () {
        return {
            id: 'fwTerrain',
            name: '3D 地形生成器',
            color1: '#22c55e',
            color2: '#16a34a',
            color3: '#15803d',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                mode: {
                    acceptReporters: true,
                    items: Object.keys(MODES).map(key => ({text: MODES[key], value: key}))
                },
                onOff: {
                    acceptReporters: true,
                    items: [{text: '开', value: 'on'}, {text: '关', value: 'off'}]
                }
            },
            blocks: [
                {opcode: 'generate', text: '3D 生成地形 [MODE] 网格 [SIZE] 高度 [HEIGHT] 种子 [SEED]', blockType: BlockType.COMMAND,
                    arguments: {
                        MODE: {type: ArgumentType.STRING, menu: 'mode', defaultValue: 'hills'},
                        SIZE: {type: ArgumentType.NUMBER, defaultValue: 16},
                        HEIGHT: {type: ArgumentType.NUMBER, defaultValue: 2.5},
                        SEED: {type: ArgumentType.NUMBER, defaultValue: 7}
                    }},
                {opcode: 'setTerrainColor', text: '3D 地形颜色设为 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {COLOR: {type: ArgumentType.COLOR, defaultValue: '#4ade80'}}},
                {opcode: 'sculpt', text: '3D 地形笔刷 x:[X] z:[Z] 高度变化 [DELTA] 半径 [RADIUS]', blockType: BlockType.COMMAND,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0},
                        DELTA: {type: ArgumentType.NUMBER, defaultValue: 0.5},
                        RADIUS: {type: ArgumentType.NUMBER, defaultValue: 2}
                    }},
                {opcode: 'flatten', text: '3D 夷平地形', blockType: BlockType.COMMAND},
                {opcode: 'getHeightAt', text: '3D 地形高度 x:[X] z:[Z]', blockType: BlockType.REPORTER,
                    arguments: {
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0}
                    }},
                {opcode: 'hasTerrain', text: '3D 已有地形？', blockType: BlockType.BOOLEAN},
                {opcode: 'setGroundY', text: '3D 地面高度设为 [Y]', blockType: BlockType.COMMAND,
                    arguments: {Y: {type: ArgumentType.NUMBER, defaultValue: -1}}},
                {opcode: 'setGroundVisible', text: '3D 地面网格 [STATE]', blockType: BlockType.COMMAND,
                    arguments: {STATE: {type: ArgumentType.STRING, menu: 'onOff', defaultValue: 'off'}}}
            ]
        };
    }
    generate (args) {
        const vm = getVm();
        if (!vm || !vm.runtime) return 0;
        const map = generateHeightMap({
            mode: args.MODE,
            size: args.SIZE,
            height: args.HEIGHT,
            seed: args.SEED
        });
        const target = (vm.editingTarget && vm.editingTarget.sprite && vm.editingTarget.sprite.fw3d) ? vm.editingTarget : null;
        vm.fwTerrainTarget = target;
        return storeMap(vm, map, target);
    }
    setTerrainColor (args) {
        const vm = getVm();
        if (!vm) return;
        vm.fwTerrainColor = String(args.COLOR || '#4ade80');
        if (vm.fwTerrain && vm.fwTerrainTarget) {
            const model = createModel('cube', '地形');
            model.objects = [buildTerrainObject(vm.fwTerrain, vm.fwTerrainColor)];
            saveModelToTarget(vm, vm.fwTerrainTarget, model);
        }
    }
    sculpt (args) { return sculptAt(getVm(), args.X, args.Z, args.DELTA, args.RADIUS); }
    flatten () {
        const vm = getVm();
        if (!vm || !vm.fwTerrain) return;
        vm.fwTerrain.heights.fill(0);
        if (vm.fwTerrainTarget) {
            const model = createModel('cube', '地形');
            model.objects = [buildTerrainObject(vm.fwTerrain, vm.fwTerrainColor || '#4ade80')];
            saveModelToTarget(vm, vm.fwTerrainTarget, model);
        }
    }
    getHeightAt (args) { return Math.round(sampleHeight(getVm() && getVm().fwTerrain, args.X, args.Z) * 1000) / 1000; }
    hasTerrain () { return Boolean(getVm() && getVm().fwTerrain); }
    setGroundY (args) { patchWorld({groundY: toNumber(args.Y, -1)}); }
    setGroundVisible (args) { patchWorld({groundVisible: String(args.STATE) === 'on'}); }
}

export default FwTerrainExtension;
