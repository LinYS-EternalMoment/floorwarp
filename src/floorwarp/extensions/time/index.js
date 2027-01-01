import {toText, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const COMMAND = 'command';
const STRING = 'string';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#169eec"/>' +
    '<circle cx="20" cy="20" r="9" fill="none" stroke="#fff" stroke-width="3"/>' +
    '<path d="M20 15v5l3 3" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/**
 * 时间与计时扩展：参考 PenguinMod 的多定时器积木，
 * 提供当前日期时间读取与多个独立秒表。
 */
export default class FwTimeBlocks {
    constructor (runtime) {
        this.runtime = runtime;
        this.timers = {};
    }

    nowYear () {
        return new Date().getFullYear();
    }

    nowMonth () {
        return new Date().getMonth() + 1;
    }

    nowDay () {
        return new Date().getDate();
    }

    nowWeekday () {
        return WEEKDAYS[new Date().getDay()];
    }

    nowHour () {
        return new Date().getHours();
    }

    nowMinute () {
        return new Date().getMinutes();
    }

    nowSecond () {
        return new Date().getSeconds();
    }

    nowMillis () {
        return new Date().getMilliseconds();
    }

    timestamp () {
        return Date.now();
    }

    startTimer (args) {
        const name = toText(args.NAME) || '默认';
        this.timers[name] = Date.now();
    }

    getTimer (args) {
        const name = toText(args.NAME) || '默认';
        const started = this.timers[name];
        if (typeof started === 'undefined') return 0;
        return (Date.now() - started) / 1000;
    }

    resetTimer (args) {
        const name = toText(args.NAME) || '默认';
        delete this.timers[name];
    }

    getInfo () {
        return {
            id: 'fwtime',
            name: '时间与计时',
            color1: '#169eec',
            color2: '#1389cf',
            color3: '#1073ad',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'nowYear',
                    text: '当前年份',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowMonth',
                    text: '当前月份',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowDay',
                    text: '当前日期（几号）',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowWeekday',
                    text: '今天星期几',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowHour',
                    text: '当前小时',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowMinute',
                    text: '当前分钟',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowSecond',
                    text: '当前秒',
                    blockType: REPORTER
                },
                {
                    opcode: 'nowMillis',
                    text: '当前毫秒',
                    blockType: REPORTER
                },
                {
                    opcode: 'timestamp',
                    text: '当前时间戳（毫秒）',
                    blockType: REPORTER
                },
                '---',
                {
                    opcode: 'startTimer',
                    text: '开始秒表 [NAME]',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '默认'}}
                },
                {
                    opcode: 'getTimer',
                    text: '秒表 [NAME] 已走（秒）',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '默认'}}
                },
                {
                    opcode: 'resetTimer',
                    text: '重置秒表 [NAME]',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '默认'}}
                }
            ]
        };
    }
}
