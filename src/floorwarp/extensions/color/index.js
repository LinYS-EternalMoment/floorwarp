import {toNumber, clamp, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const NUMBER = 'number';
const COLOR = 'color';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#c976ff"/>' +
    '<circle cx="15" cy="16" r="5" fill="#fff" opacity=".9"/>' +
    '<circle cx="25" cy="24" r="5" fill="#fff" opacity=".6"/></svg>';

const clamp255 = v => clamp(Math.round(v), 0, 255);

// 把任意颜色输入解析成 {r,g,b}，解析失败退回白色
const parseColor = value => {
    let text = String(value == null ? '' : value).trim();
    if (!text) return {r: 255, g: 255, b: 255};

    if (text.startsWith('rgb')) {
        const nums = text.match(/\d+/g);
        if (nums && nums.length >= 3) {
            return {r: clamp255(nums[0]), g: clamp255(nums[1]), b: clamp255(nums[2])};
        }
        return {r: 255, g: 255, b: 255};
    }

    text = text.replace('#', '');
    if (/^[0-9a-fA-F]{3}$/.test(text)) {
        text = text.split('').map(c => c + c).join('');
    }
    if (/^[0-9a-fA-F]{6}$/.test(text)) {
        return {
            r: parseInt(text.slice(0, 2), 16),
            g: parseInt(text.slice(2, 4), 16),
            b: parseInt(text.slice(4, 6), 16)
        };
    }
    return {r: 255, g: 255, b: 255};
};

const toHex = n => clamp255(n).toString(16).padStart(2, '0');

const rgbToHex = (r, g, b) => `#${toHex(r)}${toHex(g)}${toHex(b)}`;

const rgbToHsl = ({r, g, b}) => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        default: h = (r - g) / d + 4;
        }
        h /= 6;
    }
    return {h: h * 360, s: s * 100, l: l * 100};
};

const hslToRgb = (h, s, l) => {
    h = ((h % 360) + 360) % 360 / 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    if (s === 0) {
        const v = clamp255(l * 255);
        return {r: v, g: v, b: v};
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = t => {
        t = ((t % 1) + 1) % 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    return {
        r: clamp255(hue2rgb(h + 1 / 3) * 255),
        g: clamp255(hue2rgb(h) * 255),
        b: clamp255(hue2rgb(h - 1 / 3) * 255)
    };
};

/**
 * 颜色工具扩展：参考 PenguinMod 的颜色积木，提供取分量、混色、调明暗、
 * 色相偏移与灰度等纯本地颜色运算。
 */
export default class FwColorBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    rgbToHex (args) {
        return rgbToHex(toNumber(args.R), toNumber(args.G), toNumber(args.B));
    }

    redOf (args) {
        return parseColor(args.COLOR).r;
    }

    greenOf (args) {
        return parseColor(args.COLOR).g;
    }

    blueOf (args) {
        return parseColor(args.COLOR).b;
    }

    mix (args) {
        const a = parseColor(args.A);
        const b = parseColor(args.B);
        const ratio = clamp(toNumber(args.RATIO, 50), 0, 100) / 100;
        return rgbToHex(
            a.r + (b.r - a.r) * ratio,
            a.g + (b.g - a.g) * ratio,
            a.b + (b.b - a.b) * ratio
        );
    }

    lighten (args) {
        const {h, s, l} = rgbToHsl(parseColor(args.COLOR));
        const rgb = hslToRgb(h, s, l + toNumber(args.AMOUNT, 20));
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    darken (args) {
        const {h, s, l} = rgbToHsl(parseColor(args.COLOR));
        const rgb = hslToRgb(h, s, l - toNumber(args.AMOUNT, 20));
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    grayscale (args) {
        const {r, g, b} = parseColor(args.COLOR);
        const v = clamp255(0.299 * r + 0.587 * g + 0.114 * b);
        return rgbToHex(v, v, v);
    }

    hueShift (args) {
        const {h, s, l} = rgbToHsl(parseColor(args.COLOR));
        const rgb = hslToRgb(h + toNumber(args.DEGREES), s, l);
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    randomColor () {
        return rgbToHex(
            Math.random() * 255,
            Math.random() * 255,
            Math.random() * 255
        );
    }

    brightness (args) {
        const {r, g, b} = parseColor(args.COLOR);
        return Math.round((0.299 * r + 0.587 * g + 0.114 * b) / 255 * 100);
    }

    complementary (args) {
        const {h, s, l} = rgbToHsl(parseColor(args.COLOR));
        const rgb = hslToRgb(h + 180, s, l);
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    hslToHex (args) {
        const rgb = hslToRgb(toNumber(args.H), toNumber(args.S, 100), toNumber(args.L, 50));
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    colorsEqual (args) {
        const a = parseColor(args.A);
        const b = parseColor(args.B);
        return a.r === b.r && a.g === b.g && a.b === b.b;
    }

    getInfo () {
        return {
            id: 'fwcolor',
            name: '颜色工具',
            color1: '#c976ff',
            color2: '#b05ce6',
            color3: '#9347c4',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'rgbToHex',
                    text: 'R:[R] G:[G] B:[B] 合成颜色',
                    blockType: REPORTER,
                    arguments: {
                        R: {type: NUMBER, defaultValue: 255},
                        G: {type: NUMBER, defaultValue: 128},
                        B: {type: NUMBER, defaultValue: 0}
                    }
                },
                {
                    opcode: 'redOf',
                    text: '[COLOR] 的红色分量',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                {
                    opcode: 'greenOf',
                    text: '[COLOR] 的绿色分量',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                {
                    opcode: 'blueOf',
                    text: '[COLOR] 的蓝色分量',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                {
                    opcode: 'hslToHex',
                    text: '色相:[H] 饱和:[S] 明度:[L] 颜色',
                    blockType: REPORTER,
                    arguments: {
                        H: {type: NUMBER, defaultValue: 200},
                        S: {type: NUMBER, defaultValue: 80},
                        L: {type: NUMBER, defaultValue: 55}
                    }
                },
                '---',
                {
                    opcode: 'mix',
                    text: '把 [A] 与 [B] 按 [RATIO]% 混合',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: COLOR, defaultValue: '#ff0000'},
                        B: {type: COLOR, defaultValue: '#0000ff'},
                        RATIO: {type: NUMBER, defaultValue: 50}
                    }
                },
                {
                    opcode: 'lighten',
                    text: '调亮 [COLOR]  [AMOUNT]%',
                    blockType: REPORTER,
                    arguments: {
                        COLOR: {type: COLOR, defaultValue: '#7a4de0'},
                        AMOUNT: {type: NUMBER, defaultValue: 20}
                    }
                },
                {
                    opcode: 'darken',
                    text: '调暗 [COLOR]  [AMOUNT]%',
                    blockType: REPORTER,
                    arguments: {
                        COLOR: {type: COLOR, defaultValue: '#7a4de0'},
                        AMOUNT: {type: NUMBER, defaultValue: 20}
                    }
                },
                {
                    opcode: 'grayscale',
                    text: '[COLOR] 转灰度',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                {
                    opcode: 'hueShift',
                    text: '[COLOR] 色相旋转 [DEGREES]°',
                    blockType: REPORTER,
                    arguments: {
                        COLOR: {type: COLOR, defaultValue: '#ff8000'},
                        DEGREES: {type: NUMBER, defaultValue: 60}
                    }
                },
                {
                    opcode: 'complementary',
                    text: '[COLOR] 的互补色',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                '---',
                {
                    opcode: 'brightness',
                    text: '[COLOR] 的亮度（0-100）',
                    blockType: REPORTER,
                    arguments: {COLOR: {type: COLOR, defaultValue: '#ff8000'}}
                },
                {
                    opcode: 'randomColor',
                    text: '随机颜色',
                    blockType: REPORTER
                },
                {
                    opcode: 'colorsEqual',
                    text: '[A] 与 [B] 颜色相同吗',
                    blockType: BOOLEAN,
                    arguments: {
                        A: {type: COLOR, defaultValue: '#ff0000'},
                        B: {type: COLOR, defaultValue: '#ff0000'}
                    }
                }
            ]
        };
    }
}
