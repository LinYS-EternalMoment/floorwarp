import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {clamp, makeIcon, toNumber} from '../_bridge.js';

const iconURI = makeIcon('#06b6d4', '∑');

export const vec3Dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vec3Cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
];
export const vec3Distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(toNumber(t), 0, 1));
export const smoothstep = (edge0, edge1, x) => {
    const t = clamp((toNumber(x) - toNumber(edge0)) / (toNumber(edge1) - toNumber(edge0) || 1), 0, 1);
    return t * t * (3 - 2 * t);
};
export const rotateY = (x, z, degrees) => {
    const rad = (toNumber(degrees) * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [x * c + z * s, -x * s + z * c];
};

/** 射线（原点 o、单位方向 d）与球体相交，返回正面距离，未命中返回 -1 */
export const raySphere = (o, d, center, radius) => {
    const oc = [o[0] - center[0], o[1] - center[1], o[2] - center[2]];
    const b = vec3Dot(oc, d);
    const c = vec3Dot(oc, oc) - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc);
    return t >= 0 ? t : -1;
};

/** 射线与轴对齐盒相交（slab），返回进入距离，未命中返回 -1 */
export const rayAABB = (o, d, min, max) => {
    let tmin = -Infinity;
    let tmax = Infinity;
    for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) {
            if (o[i] < min[i] || o[i] > max[i]) return -1;
        } else {
            let t1 = (min[i] - o[i]) / d[i];
            let t2 = (max[i] - o[i]) / d[i];
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return -1;
        }
    }
    return tmin >= 0 ? tmin : (tmax >= 0 ? 0 : -1);
};

/** 3D 网格 A* 寻路：阻挡点格式 "x,z; x,z"，返回 "x,z|x,z|..." */
export const findPath3D = (start, goal, blockedText, maxNodes = 600) => {
    const key = (x, z) => `${Math.round(x)},${Math.round(z)}`;
    const parse = text => new Set(String(text || '').split(/[;|\s]+/).map(s => s.trim()).filter(Boolean));
    const blocked = parse(blockedText);
    const s = [Math.round(toNumber(start[0])), Math.round(toNumber(start[1]))];
    const g = [Math.round(toNumber(goal[0])), Math.round(toNumber(goal[1]))];
    const sk = key(s[0], s[1]);
    const gk = key(g[0], g[1]);
    if (sk === gk) return sk;
    if (blocked.has(gk)) return '';
    const heuristic = (x, z) => Math.hypot(x - g[0], z - g[1]);
    const open = [{x: s[0], z: s[1], g: 0, f: heuristic(s[0], s[1]), parent: null}];
    const best = new Map([[sk, 0]]);
    const closed = new Set();
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let visited = 0;
    while (open.length && visited < maxNodes) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        const ck = key(cur.x, cur.z);
        if (closed.has(ck)) continue;
        closed.add(ck);
        visited += 1;
        if (ck === gk) {
            const path = [];
            let node = cur;
            while (node) {
                path.push(key(node.x, node.z));
                node = node.parent;
            }
            return path.reverse().join('|');
        }
        for (const [dx, dz] of dirs) {
            const nx = cur.x + dx;
            const nz = cur.z + dz;
            const nk = key(nx, nz);
            if (closed.has(nk) || blocked.has(nk)) continue;
            const ng = cur.g + (dx && dz ? 1.414 : 1);
            if (best.has(nk) && best.get(nk) <= ng) continue;
            best.set(nk, ng);
            open.push({x: nx, z: nz, g: ng, f: ng + heuristic(nx, nz), parent: cur});
        }
    }
    return '';
};

const num = (v, fallback = 0) => toNumber(v, fallback);
const numArg = (args, key, fallback = 0) => num(args[key], fallback);

class Fw3DMathExtension {
    getInfo () {
        return {
            id: 'fw3DMath',
            name: '3D 数学与寻路',
            color1: '#06b6d4',
            color2: '#0891b2',
            color3: '#0e7490',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            blocks: [
                {opcode: 'dot', text: '3D 点积 a:[AX],[AY],[AZ] · b:[BX],[BY],[BZ]', blockType: BlockType.REPORTER,
                    arguments: {AX: {type: ArgumentType.NUMBER}, AY: {type: ArgumentType.NUMBER}, AZ: {type: ArgumentType.NUMBER},
                        BX: {type: ArgumentType.NUMBER}, BY: {type: ArgumentType.NUMBER}, BZ: {type: ArgumentType.NUMBER}}},
                {opcode: 'crossX', text: '3D 叉积 a×b 的 X 分量', blockType: BlockType.REPORTER,
                    arguments: {AX: {type: ArgumentType.NUMBER}, AY: {type: ArgumentType.NUMBER}, AZ: {type: ArgumentType.NUMBER},
                        BX: {type: ArgumentType.NUMBER}, BY: {type: ArgumentType.NUMBER}, BZ: {type: ArgumentType.NUMBER}}},
                {opcode: 'crossY', text: '3D 叉积 a×b 的 Y 分量', blockType: BlockType.REPORTER,
                    arguments: {AX: {type: ArgumentType.NUMBER}, AY: {type: ArgumentType.NUMBER}, AZ: {type: ArgumentType.NUMBER},
                        BX: {type: ArgumentType.NUMBER}, BY: {type: ArgumentType.NUMBER}, BZ: {type: ArgumentType.NUMBER}}},
                {opcode: 'crossZ', text: '3D 叉积 a×b 的 Z 分量', blockType: BlockType.REPORTER,
                    arguments: {AX: {type: ArgumentType.NUMBER}, AY: {type: ArgumentType.NUMBER}, AZ: {type: ArgumentType.NUMBER},
                        BX: {type: ArgumentType.NUMBER}, BY: {type: ArgumentType.NUMBER}, BZ: {type: ArgumentType.NUMBER}}},
                {opcode: 'distance', text: '3D 两点距离 ([AX],[AY],[AZ]) 到 ([BX],[BY],[BZ])', blockType: BlockType.REPORTER,
                    arguments: {AX: {type: ArgumentType.NUMBER}, AY: {type: ArgumentType.NUMBER}, AZ: {type: ArgumentType.NUMBER},
                        BX: {type: ArgumentType.NUMBER}, BY: {type: ArgumentType.NUMBER}, BZ: {type: ArgumentType.NUMBER}}},
                {opcode: 'lerp', text: '3D 插值 t:[T] 从 [A] 到 [B]', blockType: BlockType.REPORTER,
                    arguments: {A: {type: ArgumentType.NUMBER}, B: {type: ArgumentType.NUMBER}, T: {type: ArgumentType.NUMBER, defaultValue: 0.5}}},
                {opcode: 'smoothstep', text: '3D 平滑曲线 [EDGE0] → [EDGE1] 在 [X]', blockType: BlockType.REPORTER,
                    arguments: {EDGE0: {type: ArgumentType.NUMBER, defaultValue: 0}, EDGE1: {type: ArgumentType.NUMBER, defaultValue: 1}, X: {type: ArgumentType.NUMBER, defaultValue: 0.5}}},
                {opcode: 'rotateY', text: '3D 绕 Y 轴旋转 [DEGREES]° 后的 X 坐标 [X],[Z]', blockType: BlockType.REPORTER,
                    arguments: {X: {type: ArgumentType.NUMBER}, Z: {type: ArgumentType.NUMBER}, DEGREES: {type: ArgumentType.NUMBER, defaultValue: 90}}},
                '---',
                {opcode: 'raySphere', text: '3D 射线球相交 原点 [OX],[OY],[OZ] 方向 [DX],[DY],[DZ] 球心 [CX],[CY],[CZ] 半径 [R]', blockType: BlockType.REPORTER,
                    arguments: {OX: {type: ArgumentType.NUMBER}, OY: {type: ArgumentType.NUMBER}, OZ: {type: ArgumentType.NUMBER},
                        DX: {type: ArgumentType.NUMBER, defaultValue: 1}, DY: {type: ArgumentType.NUMBER}, DZ: {type: ArgumentType.NUMBER},
                        CX: {type: ArgumentType.NUMBER}, CY: {type: ArgumentType.NUMBER}, CZ: {type: ArgumentType.NUMBER},
                        R: {type: ArgumentType.NUMBER, defaultValue: 1}}},
                {opcode: 'findPath', text: '3D A* 寻路 从 [SX],[SZ] 到 [GX],[GZ] 障碍 [BLOCKED]', blockType: BlockType.REPORTER,
                    arguments: {SX: {type: ArgumentType.NUMBER}, SZ: {type: ArgumentType.NUMBER},
                        GX: {type: ArgumentType.NUMBER, defaultValue: 5}, GZ: {type: ArgumentType.NUMBER, defaultValue: 5},
                        BLOCKED: {type: ArgumentType.STRING, defaultValue: '2,0; 2,1; 2,2'}}}
            ]
        };
    }
    dot (a) { return vec3Dot([numArg(a, 'AX'), numArg(a, 'AY'), numArg(a, 'AZ')], [numArg(a, 'BX'), numArg(a, 'BY'), numArg(a, 'BZ')]); }
    crossX (a) { return vec3Cross([numArg(a, 'AX'), numArg(a, 'AY'), numArg(a, 'AZ')], [numArg(a, 'BX'), numArg(a, 'BY'), numArg(a, 'BZ')])[0]; }
    crossY (a) { return vec3Cross([numArg(a, 'AX'), numArg(a, 'AY'), numArg(a, 'AZ')], [numArg(a, 'BX'), numArg(a, 'BY'), numArg(a, 'BZ')])[1]; }
    crossZ (a) { return vec3Cross([numArg(a, 'AX'), numArg(a, 'AY'), numArg(a, 'AZ')], [numArg(a, 'BX'), numArg(a, 'BY'), numArg(a, 'BZ')])[2]; }
    distance (a) { return Math.round(vec3Distance([numArg(a, 'AX'), numArg(a, 'AY'), numArg(a, 'AZ')], [numArg(a, 'BX'), numArg(a, 'BY'), numArg(a, 'BZ')]) * 1000) / 1000; }
    lerp (a) { return lerp3([numArg(a, 'A')], [numArg(a, 'B')], numArg(a, 'T', 0.5))[0]; }
    smoothstep (a) { return Math.round(smoothstep(numArg(a, 'EDGE0'), numArg(a, 'EDGE1'), numArg(a, 'X')) * 1000) / 1000; }
    rotateY (a) { return Math.round(rotateY(numArg(a, 'X'), numArg(a, 'Z'), numArg(a, 'DEGREES', 90))[0] * 1000) / 1000; }
    raySphere (a) {
        const o = [numArg(a, 'OX'), numArg(a, 'OY'), numArg(a, 'OZ')];
        const d = [numArg(a, 'DX', 1), numArg(a, 'DY'), numArg(a, 'DZ')];
        const len = Math.hypot(...d) || 1;
        return Math.round(raySphere(o, d.map(v => v / len), [numArg(a, 'CX'), numArg(a, 'CY'), numArg(a, 'CZ')], Math.max(0, numArg(a, 'R', 1))) * 1000) / 1000;
    }
    findPath (a) {
        return findPath3D([numArg(a, 'SX'), numArg(a, 'SZ')], [numArg(a, 'GX', 5), numArg(a, 'GZ', 5)], a.BLOCKED);
    }
}

export default Fw3DMathExtension;
