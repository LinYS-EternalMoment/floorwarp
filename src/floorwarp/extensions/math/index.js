import {toNumber, toText, clamp, iconURI} from '../_util.js';

// 积木类型与参数类型（与 scratch-vm 内部枚举值保持一致，这里不依赖包内导出）
const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const NUMBER = 'number';
const ANGLE = 'angle';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#ff9f2f"/>' +
    '<path d="M12 13h6M22 13h6M12 20h16M12 27h6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="28" cy="27" r="2.4" fill="#fff"/></svg>';

const gcd = (a, b) => {
    let x = Math.abs(Math.floor(a));
    let y = Math.abs(Math.floor(b));
    while (y) {
        const t = x % y;
        x = y;
        y = t;
    }
    return x;
};

const isPrime = n => {
    const v = Math.floor(toNumber(n));
    if (v < 2) return false;
    if (v === 2) return true;
    if (v % 2 === 0) return false;
    for (let i = 3; i * i <= v; i += 2) {
        if (v % i === 0) return false;
    }
    return true;
};

/**
 * 数学扩展：参考 PenguinMod / DinosaurMod 的运算符扩展，
 * 补齐常用的数值、三角、数论与取整积木。
 */
export default class FwMathBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    abs (args) {
        return Math.abs(toNumber(args.A));
    }

    sqrt (args) {
        return Math.sqrt(Math.max(0, toNumber(args.A)));
    }

    square (args) {
        const a = toNumber(args.A);
        return a * a;
    }

    power (args) {
        return Math.pow(toNumber(args.A), toNumber(args.B));
    }

    round (args) {
        return Math.round(toNumber(args.A));
    }

    floor (args) {
        return Math.floor(toNumber(args.A));
    }

    ceil (args) {
        return Math.ceil(toNumber(args.A));
    }

    trunc (args) {
        return Math.trunc(toNumber(args.A));
    }

    mod (args) {
        const b = toNumber(args.B, 1);
        if (b === 0) return 0;
        return toNumber(args.A) % b;
    }

    min (args) {
        return Math.min(toNumber(args.A), toNumber(args.B));
    }

    max (args) {
        return Math.max(toNumber(args.A), toNumber(args.B));
    }

    clamp (args) {
        return clamp(toNumber(args.A), toNumber(args.LO, 0), toNumber(args.HI, 100));
    }

    sin (args) {
        return Math.sin(toNumber(args.ANGLE) * Math.PI / 180);
    }

    cos (args) {
        return Math.cos(toNumber(args.ANGLE) * Math.PI / 180);
    }

    tan (args) {
        return Math.tan(toNumber(args.ANGLE) * Math.PI / 180);
    }

    asin (args) {
        return Math.asin(clamp(toNumber(args.A), -1, 1)) * 180 / Math.PI;
    }

    acos (args) {
        return Math.acos(clamp(toNumber(args.A), -1, 1)) * 180 / Math.PI;
    }

    angleToRad (args) {
        return toNumber(args.ANGLE) * Math.PI / 180;
    }

    radToAngle (args) {
        return toNumber(args.RAD) * 180 / Math.PI;
    }

    log (args) {
        return Math.log(Math.max(1e-9, toNumber(args.A)));
    }

    exp (args) {
        return Math.exp(toNumber(args.A));
    }

    gcd (args) {
        return gcd(toNumber(args.A), toNumber(args.B));
    }

    lcm (args) {
        const a = Math.abs(Math.floor(toNumber(args.A)));
        const b = Math.abs(Math.floor(toNumber(args.B)));
        if (a === 0 || b === 0) return 0;
        return a * b / gcd(a, b);
    }

    isEven (args) {
        return Math.floor(toNumber(args.A)) % 2 === 0;
    }

    isPrime (args) {
        return isPrime(args.A);
    }

    digitSum (args) {
        const text = toText(args.A);
        const neg = text.trim().startsWith('-');
        const digits = text.replace(/[^0-9]/g, '');
        const sum = digits.split('').reduce((acc, d) => acc + Number(d), 0);
        return neg && sum !== 0 ? -sum : sum;
    }

    randomInt (args) {
        const lo = Math.floor(toNumber(args.LO));
        const hi = Math.ceil(toNumber(args.HI, lo));
        const min = Math.min(lo, hi);
        const max = Math.max(lo, hi);
        return Math.floor(min + Math.random() * (max - min + 1));
    }

    randomFloat (args) {
        const lo = toNumber(args.LO);
        const hi = toNumber(args.HI, lo);
        return lo + Math.random() * (hi - lo);
    }

    getInfo () {
        return {
            id: 'fwmath',
            name: '数学扩展',
            color1: '#ff9f2f',
            color2: '#e68a1c',
            color3: '#c77516',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'abs',
                    text: '绝对值 [A]',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: -5}}
                },
                {
                    opcode: 'sqrt',
                    text: '平方根 [A]',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 16}}
                },
                {
                    opcode: 'square',
                    text: '[A] 的平方',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 3}}
                },
                {
                    opcode: 'power',
                    text: '[A] 的 [B] 次幂',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 2},
                        B: {type: NUMBER, defaultValue: 3}
                    }
                },
                {
                    opcode: 'mod',
                    text: '[A] 除以 [B] 的余数',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 10},
                        B: {type: NUMBER, defaultValue: 3}
                    }
                },
                '---',
                {
                    opcode: 'round',
                    text: '[A] 四舍五入',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 3.6}}
                },
                {
                    opcode: 'floor',
                    text: '[A] 向下取整',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 3.6}}
                },
                {
                    opcode: 'ceil',
                    text: '[A] 向上取整',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 3.2}}
                },
                {
                    opcode: 'trunc',
                    text: '[A] 取整数部分',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: -3.9}}
                },
                {
                    opcode: 'min',
                    text: '[A] 与 [B] 的较小值',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 3},
                        B: {type: NUMBER, defaultValue: 8}
                    }
                },
                {
                    opcode: 'max',
                    text: '[A] 与 [B] 的较大值',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 3},
                        B: {type: NUMBER, defaultValue: 8}
                    }
                },
                {
                    opcode: 'clamp',
                    text: '把 [A] 限制在 [LO] 到 [HI] 之间',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 120},
                        LO: {type: NUMBER, defaultValue: 0},
                        HI: {type: NUMBER, defaultValue: 100}
                    }
                },
                '---',
                {
                    opcode: 'sin',
                    text: 'sin([ANGLE]°)',
                    blockType: REPORTER,
                    arguments: {ANGLE: {type: ANGLE, defaultValue: 30}}
                },
                {
                    opcode: 'cos',
                    text: 'cos([ANGLE]°)',
                    blockType: REPORTER,
                    arguments: {ANGLE: {type: ANGLE, defaultValue: 30}}
                },
                {
                    opcode: 'tan',
                    text: 'tan([ANGLE]°)',
                    blockType: REPORTER,
                    arguments: {ANGLE: {type: ANGLE, defaultValue: 45}}
                },
                {
                    opcode: 'asin',
                    text: '反三角函数 [A]（角度）',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 0.5}}
                },
                {
                    opcode: 'angleToRad',
                    text: '角度 [ANGLE] 转弧度',
                    blockType: REPORTER,
                    arguments: {ANGLE: {type: ANGLE, defaultValue: 90}}
                },
                {
                    opcode: 'radToAngle',
                    text: '弧度 [RAD] 转角度',
                    blockType: REPORTER,
                    arguments: {RAD: {type: NUMBER, defaultValue: 1.57}}
                },
                {
                    opcode: 'log',
                    text: '自然对数 ln([A])',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 10}}
                },
                {
                    opcode: 'exp',
                    text: 'e 的 [A] 次幂',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 1}}
                },
                '---',
                {
                    opcode: 'gcd',
                    text: '[A] 与 [B] 的最大公约数',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 12},
                        B: {type: NUMBER, defaultValue: 18}
                    }
                },
                {
                    opcode: 'lcm',
                    text: '[A] 与 [B] 的最小公倍数',
                    blockType: REPORTER,
                    arguments: {
                        A: {type: NUMBER, defaultValue: 4},
                        B: {type: NUMBER, defaultValue: 6}
                    }
                },
                {
                    opcode: 'digitSum',
                    text: '[A] 各位数字之和',
                    blockType: REPORTER,
                    arguments: {A: {type: NUMBER, defaultValue: 123}}
                },
                {
                    opcode: 'isEven',
                    text: '[A] 是偶数吗',
                    blockType: BOOLEAN,
                    arguments: {A: {type: NUMBER, defaultValue: 4}}
                },
                {
                    opcode: 'isPrime',
                    text: '[A] 是质数吗',
                    blockType: BOOLEAN,
                    arguments: {A: {type: NUMBER, defaultValue: 7}}
                },
                '---',
                {
                    opcode: 'randomInt',
                    text: '随机整数 [LO] 到 [HI]',
                    blockType: REPORTER,
                    arguments: {
                        LO: {type: NUMBER, defaultValue: 1},
                        HI: {type: NUMBER, defaultValue: 10}
                    }
                },
                {
                    opcode: 'randomFloat',
                    text: '随机小数 [LO] 到 [HI]',
                    blockType: REPORTER,
                    arguments: {
                        LO: {type: NUMBER, defaultValue: 0},
                        HI: {type: NUMBER, defaultValue: 1}
                    }
                }
            ]
        };
    }
}
