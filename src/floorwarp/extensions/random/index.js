import {toNumber, toText, clamp, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const NUMBER = 'number';
const STRING = 'string';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#669900"/>' +
    '<circle cx="15" cy="15" r="3" fill="#fff"/><circle cx="25" cy="15" r="3" fill="#fff" opacity=".7"/>' +
    '<circle cx="15" cy="25" r="3" fill="#fff" opacity=".7"/><circle cx="25" cy="25" r="3" fill="#fff"/></svg>';

const makeUuid = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

/**
 * 随机与概率扩展：参考 PenguinMod 的随机工具积木，
 * 提供概率判定、随机取项、洗牌与随机标识。
 */
export default class FwRandomBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    randomBoolean () {
        return Math.random() < 0.5;
    }

    chance (args) {
        const percent = clamp(toNumber(args.PERCENT, 50), 0, 100);
        return Math.random() * 100 < percent;
    }

    randomFromText (args) {
        const sep = toText(args.SEP || ',');
        const items = toText(args.TEXT).split(sep).map(s => s.trim()).filter(s => s !== '');
        if (!items.length) return '';
        return items[Math.floor(Math.random() * items.length)];
    }

    shuffleText (args) {
        const sep = toText(args.SEP || ',');
        const items = toText(args.TEXT).split(sep);
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        return items.join(sep);
    }

    uuid () {
        return makeUuid();
    }

    randomSign () {
        return Math.random() < 0.5 ? -1 : 1;
    }

    getInfo () {
        return {
            id: 'fwrandom',
            name: '随机与概率',
            color1: '#669900',
            color2: '#578800',
            color3: '#477000',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'randomBoolean',
                    text: '随机真或假',
                    blockType: BOOLEAN
                },
                {
                    opcode: 'chance',
                    text: '有 [PERCENT]% 的概率成立',
                    blockType: BOOLEAN,
                    arguments: {PERCENT: {type: NUMBER, defaultValue: 50}}
                },
                {
                    opcode: 'randomFromText',
                    text: '从 [TEXT]（用 [SEP] 分隔）随机取一项',
                    blockType: REPORTER,
                    arguments: {
                        TEXT: {type: STRING, defaultValue: '苹果,香蕉,橘子'},
                        SEP: {type: STRING, defaultValue: ','}
                    }
                },
                {
                    opcode: 'shuffleText',
                    text: '打乱 [TEXT]（用 [SEP] 分隔）的顺序',
                    blockType: REPORTER,
                    arguments: {
                        TEXT: {type: STRING, defaultValue: '1,2,3,4,5'},
                        SEP: {type: STRING, defaultValue: ','}
                    }
                },
                {
                    opcode: 'randomSign',
                    text: '随机正负号（-1 或 1）',
                    blockType: REPORTER
                },
                {
                    opcode: 'uuid',
                    text: '生成随机标识 UUID',
                    blockType: REPORTER
                }
            ]
        };
    }
}
