import {toNumber, toText, clamp, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const NUMBER = 'number';
const STRING = 'string';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#0fbd8c"/>' +
    '<path d="M11 14h18M11 20h13M11 26h16" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';

const b64Encode = text => {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    bytes.forEach(b => {
        binary += String.fromCharCode(b);
    });
    return btoa(binary);
};

const b64Decode = encoded => {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
};

/**
 * 文本与编码扩展：参考 PenguinMod 的文本/编码积木，
 * 提供反转、统计、字符码、Base64 与 URL 编解码等纯本地处理。
 */
export default class FwTextBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    reverse (args) {
        return toText(args.TEXT).split('').reverse().join('');
    }

    charCount (args) {
        return toText(args.TEXT).length;
    }

    wordCount (args) {
        const trimmed = toText(args.TEXT).trim();
        return trimmed ? trimmed.split(/\s+/).length : 0;
    }

    charCode (args) {
        const text = toText(args.TEXT);
        return text.length ? text.charCodeAt(0) : 0;
    }

    fromCharCode (args) {
        return String.fromCharCode(clamp(toNumber(args.CODE), 0, 65535));
    }

    b64Encode (args) {
        try {
            return b64Encode(toText(args.TEXT));
        } catch (e) {
            return '';
        }
    }

    b64Decode (args) {
        try {
            return b64Decode(toText(args.TEXT));
        } catch (e) {
            return '';
        }
    }

    urlEncode (args) {
        return encodeURIComponent(toText(args.TEXT));
    }

    urlDecode (args) {
        try {
            return decodeURIComponent(toText(args.TEXT));
        } catch (e) {
            return toText(args.TEXT);
        }
    }

    removeDupChars (args) {
        const seen = new Set();
        return toText(args.TEXT).split('').filter(c => {
            if (seen.has(c)) return false;
            seen.add(c);
            return true;
        }).join('');
    }

    upperFirst (args) {
        const text = toText(args.TEXT);
        return text ? text[0].toUpperCase() + text.slice(1) : '';
    }

    stripWhitespace (args) {
        return toText(args.TEXT).replace(/\s+/g, '');
    }

    countOccurrences (args) {
        const text = toText(args.TEXT);
        const sub = toText(args.SUB);
        if (!sub) return 0;
        let count = 0;
        let idx = text.indexOf(sub);
        while (idx !== -1) {
            count += 1;
            idx = text.indexOf(sub, idx + sub.length);
        }
        return count;
    }

    padLeft (args) {
        const text = toText(args.TEXT);
        const len = Math.max(0, Math.floor(toNumber(args.LEN, text.length)));
        const pad = toText(args.PAD || ' ');
        if (text.length >= len) return text;
        const fill = pad.repeat(Math.ceil((len - text.length) / Math.max(1, pad.length)));
        return fill.slice(0, len - text.length) + text;
    }

    isDigits (args) {
        return /^\d+$/.test(toText(args.TEXT));
    }

    getInfo () {
        return {
            id: 'fwtext',
            name: '文本与编码',
            color1: '#0fbd8c',
            color2: '#0da87d',
            color3: '#0b8a66',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'reverse',
                    text: '反转 [TEXT]',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'abcde'}}
                },
                {
                    opcode: 'charCount',
                    text: '[TEXT] 的字符数',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'FloorWarp'}}
                },
                {
                    opcode: 'wordCount',
                    text: '[TEXT] 的词数',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'hello world'}}
                },
                {
                    opcode: 'countOccurrences',
                    text: '[TEXT] 中 [SUB] 出现次数',
                    blockType: REPORTER,
                    arguments: {
                        TEXT: {type: STRING, defaultValue: 'ababab'},
                        SUB: {type: STRING, defaultValue: 'ab'}
                    }
                },
                {
                    opcode: 'charCode',
                    text: '[TEXT] 首字符的字符码',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'A'}}
                },
                {
                    opcode: 'fromCharCode',
                    text: '字符码 [CODE] 对应的字符',
                    blockType: REPORTER,
                    arguments: {CODE: {type: NUMBER, defaultValue: 65}}
                },
                '---',
                {
                    opcode: 'b64Encode',
                    text: 'Base64 编码 [TEXT]',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'hello'}}
                },
                {
                    opcode: 'b64Decode',
                    text: 'Base64 解码 [TEXT]',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'aGVsbG8='}}
                },
                {
                    opcode: 'urlEncode',
                    text: 'URL 编码 [TEXT]',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: '你好 FloorWarp'}}
                },
                {
                    opcode: 'urlDecode',
                    text: 'URL 解码 [TEXT]',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: '%E4%BD%A0%E5%A5%BD'}}
                },
                '---',
                {
                    opcode: 'removeDupChars',
                    text: '去掉 [TEXT] 重复字符',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'aabbcc'}}
                },
                {
                    opcode: 'upperFirst',
                    text: '[TEXT] 首字母大写',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'floorwarp'}}
                },
                {
                    opcode: 'stripWhitespace',
                    text: '删除 [TEXT] 所有空白',
                    blockType: REPORTER,
                    arguments: {TEXT: {type: STRING, defaultValue: 'a b c'}}
                },
                {
                    opcode: 'padLeft',
                    text: '[TEXT] 左侧补齐到 [LEN] 位（用 [PAD]）',
                    blockType: REPORTER,
                    arguments: {
                        TEXT: {type: STRING, defaultValue: '7'},
                        LEN: {type: NUMBER, defaultValue: 3},
                        PAD: {type: STRING, defaultValue: '0'}
                    }
                },
                {
                    opcode: 'isDigits',
                    text: '[TEXT] 全是数字吗',
                    blockType: BOOLEAN,
                    arguments: {TEXT: {type: STRING, defaultValue: '12345'}}
                }
            ]
        };
    }
}
