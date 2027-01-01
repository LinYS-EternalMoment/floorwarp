import {toNumber, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const NUMBER = 'number';
const ANGLE = 'angle';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#5c79ff"/>' +
    '<path d="M10 28L20 12l10 16z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';

/**
 * 2D 几何工具扩展：参考 PenguinMod 的几何/坐标积木，
 * 提供两点距离、中点、斜率、点旋转、插值与矩形判断等纯本地运算。
 */
export default class FwGeoBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    distance (args) {
        const dx = toNumber(args.X2) - toNumber(args.X1);
        const dy = toNumber(args.Y2) - toNumber(args.Y1);
        return Math.sqrt(dx * dx + dy * dy);
    }

    angleBetween (args) {
        const dx = toNumber(args.X2) - toNumber(args.X1);
        const dy = toNumber(args.Y2) - toNumber(args.Y1);
        return Math.atan2(dy, dx) * 180 / Math.PI;
    }

    midX (args) {
        return (toNumber(args.X1) + toNumber(args.X2)) / 2;
    }

    midY (args) {
        return (toNumber(args.Y1) + toNumber(args.Y2)) / 2;
    }

    slope (args) {
        const dx = toNumber(args.X2) - toNumber(args.X1);
        if (dx === 0) return Infinity;
        return (toNumber(args.Y2) - toNumber(args.Y1)) / dx;
    }

    rotateX (args) {
        const x = toNumber(args.X);
        const y = toNumber(args.Y);
        const rad = toNumber(args.ANGLE) * Math.PI / 180;
        return x * Math.cos(rad) - y * Math.sin(rad);
    }

    rotateY (args) {
        const x = toNumber(args.X);
        const y = toNumber(args.Y);
        const rad = toNumber(args.ANGLE) * Math.PI / 180;
        return x * Math.sin(rad) + y * Math.cos(rad);
    }

    lerp (args) {
        const a = toNumber(args.A);
        const b = toNumber(args.B);
        const t = Math.min(1, Math.max(0, toNumber(args.T, 0)));
        return a + (b - a) * t;
    }

    distanceToOrigin (args) {
        return Math.sqrt(toNumber(args.X) ** 2 + toNumber(args.Y) ** 2);
    }

    pointInRect (args) {
        const px = toNumber(args.PX);
        const py = toNumber(args.PY);
        const rx = toNumber(args.RX);
        const ry = toNumber(args.RY);
        const rw = toNumber(args.RW);
        const rh = toNumber(args.RH);
        const left = Math.min(rx, rx + rw);
        const right = Math.max(rx, rx + rw);
        const top = Math.min(ry, ry + rh);
        const bottom = Math.max(ry, ry + rh);
        return px >= left && px <= right && py >= top && py <= bottom;
    }

    getInfo () {
        return {
            id: 'fwgeo',
            name: '2D 几何工具',
            color1: '#5c79ff',
            color2: '#4966e6',
            color3: '#3c54c4',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'distance',
                    text: '点 (X1:[X1], Y1:[Y1]) 到 (X2:[X2], Y2:[Y2]) 距离',
                    blockType: REPORTER,
                    arguments: {
                        X1: {type: NUMBER, defaultValue: 0},
                        Y1: {type: NUMBER, defaultValue: 0},
                        X2: {type: NUMBER, defaultValue: 100},
                        Y2: {type: NUMBER, defaultValue: 0}
                    }
                },
                {
                    opcode: 'angleBetween',
                    text: '点1 到 点2 的方向角（度）',
                    blockType: REPORTER,
                    arguments: {
                        X1: {type: NUMBER, defaultValue: 0},
                        Y1: {type: NUMBER, defaultValue: 0},
                        X2: {type: NUMBER, defaultValue: 100},
                        Y2: {type: NUMBER, defaultValue: 50}
                    }
                },
                {
                    opcode: 'midX',
                    text: '两点中点的 X',
                    blockType: REPORTER,
                    arguments: {
                        X1: {type: NUMBER, defaultValue: 0},
                        X2: {type: NUMBER, defaultValue: 100}
                    }
                },
                {
                    opcode: 'midY',
                    text: '两点中点的 Y',
                    blockType: REPORTER,
                    arguments: {
                        Y1: {type: NUMBER, defaultValue: 0},
                        Y2: {type: NUMBER, defaultValue: 80}
                    }
                },
                {
                    opcode: 'slope',
                    text: '两点连线的斜率',
                    blockType: REPORTER,
                    arguments: {
                        X1: {type: NUMBER, defaultValue: 0},
                        Y1: {type: NUMBER, defaultValue: 0},
                        X2: {type: NUMBER, defaultValue: 100},
                        Y2: {type: NUMBER, defaultValue: 50}
                    }
                },
                '---',
                {
                    opcode: 'rotateX',
                    text: '点 (X:[X], Y:[Y]) 绕原点转 [ANGLE]° 后的 X',
                    blockType: REPORTER,
                    arguments: {
                        X: {type: NUMBER, defaultValue: 100},
                        Y: {type: NUMBER, defaultValue: 0},
                        ANGLE: {type: ANGLE, defaultValue: 90}
                    }
                },
                {
                    opcode: 'rotateY',
                    text: '点 (X:[X], Y:[Y]) 绕原点转 [ANGLE]° 后的 Y',
                    blockType: REPORTER,
                    arguments: {
                        X: {type: NUMBER, defaultValue: 100},
                        Y: {type: NUMBER, defaultValue: 0},
                        ANGLE: {type: ANGLE, defaultValue: 90}
                    }
                },
                {
                    opcode: 'lerp',
                    text: 'A:[A] 到 B:[B] 按 T:[T] 插值',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 0},
                        B: {type: NUMBER, defaultValue: 100},
                        T: {type: NUMBER, defaultValue: 0.5}
                    }
                },
                {
                    opcode: 'distanceToOrigin',
                    text: '点 (X:[X], Y:[Y]) 到原点距离',
                    blockType: REPORTER,
                    arguments: {
                        X: {type: NUMBER, defaultValue: 3},
                        Y: {type: NUMBER, defaultValue: 4}
                    }
                },
                '---',
                {
                    opcode: 'pointInRect',
                    text: '点 (PX:[PX], PY:[PY]) 在矩形内吗',
                    blockType: BOOLEAN,
                    arguments: {
                        PX: {type: NUMBER, defaultValue: 10},
                        PY: {type: NUMBER, defaultValue: 10},
                        RX: {type: NUMBER, defaultValue: 0},
                        RY: {type: NUMBER, defaultValue: 0},
                        RW: {type: NUMBER, defaultValue: 50},
                        RH: {type: NUMBER, defaultValue: 50}
                    }
                }
            ]
        };
    }
}
