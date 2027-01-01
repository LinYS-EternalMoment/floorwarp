import {toNumber, toText, clamp, iconURI} from '../_util.js';

const REPORTER = 'reporter';
const BOOLEAN = 'Boolean';
const COMMAND = 'command';
const NUMBER = 'number';
const STRING = 'string';

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="4" y="6" width="32" height="28" rx="6" fill="#4cbf99"/>' +
    '<rect x="11" y="12" width="18" height="4" rx="2" fill="#fff"/><rect x="11" y="19" width="18" height="4" rx="2" fill="#fff" opacity=".8"/>' +
    '<rect x="11" y="26" width="12" height="4" rx="2" fill="#fff" opacity=".6"/></svg>';

/**
 * 列表工具箱：参考 PenguinMod 的列表扩展积木，
 * 直接读写项目里的真实列表（按列表名查找，先当前角色后舞台全局）。
 */
export default class FwListBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    _findList (name, util) {
        const nameStr = toText(name);
        if (!nameStr) return null;
        const candidates = [];
        if (util && util.target) candidates.push(util.target);
        if (this.runtime) {
            if (typeof this.runtime.getEditingTarget === 'function') {
                const editing = this.runtime.getEditingTarget();
                if (editing) candidates.push(editing);
            }
            if (typeof this.runtime.getTargetForStage === 'function') {
                const stage = this.runtime.getTargetForStage();
                if (stage) candidates.push(stage);
            }
        }
        for (const target of candidates) {
            if (!target || typeof target.lookupVariableByNameAndType !== 'function') continue;
            const list = target.lookupVariableByNameAndType(nameStr, 'list');
            if (list) return list;
        }
        return null;
    }

    _asArray (list) {
        return Array.isArray(list.value) ? list.value : (list.value = []);
    }

    _markDirty (list) {
        list._monitorUpToDate = false;
    }

    _index (args, len) {
        // 1-based 索引，越界返回 -1
        const idx = Math.floor(toNumber(args.INDEX, 0));
        if (idx < 1 || idx > len) return -1;
        return idx - 1;
    }

    length (args, util) {
        const list = this._findList(args.NAME, util);
        return list ? this._asArray(list).length : 0;
    }

    item (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return '';
        const arr = this._asArray(list);
        const idx = this._index(args, arr.length);
        return idx === -1 ? '' : String(arr[idx]);
    }

    contains (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return false;
        const item = toText(args.ITEM);
        return this._asArray(list).some(v => toText(v) === item);
    }

    indexOf (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        const item = toText(args.ITEM);
        const idx = this._asArray(list).findIndex(v => toText(v) === item);
        return idx === -1 ? 0 : idx + 1;
    }

    countItem (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        const item = toText(args.ITEM);
        return this._asArray(list).filter(v => toText(v) === item).length;
    }

    join (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return '';
        return this._asArray(list).map(toText).join(toText(args.SEP));
    }

    sum (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        return this._asArray(list).reduce((acc, v) => acc + toNumber(v), 0);
    }

    average (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        const arr = this._asArray(list);
        if (!arr.length) return 0;
        return arr.reduce((acc, v) => acc + toNumber(v), 0) / arr.length;
    }

    max (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        const arr = this._asArray(list).map(toNumber);
        return arr.length ? Math.max(...arr) : 0;
    }

    min (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return 0;
        const arr = this._asArray(list).map(toNumber);
        return arr.length ? Math.min(...arr) : 0;
    }

    randomItem (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return '';
        const arr = this._asArray(list);
        return arr.length ? toText(arr[Math.floor(Math.random() * arr.length)]) : '';
    }

    add (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        this._asArray(list).push(args.ITEM);
        this._markDirty(list);
    }

    insert (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        const arr = this._asArray(list);
        const idx = Math.floor(toNumber(args.INDEX, arr.length + 1));
        const at = clamp(idx, 1, arr.length + 1) - 1;
        arr.splice(at, 0, args.ITEM);
        this._markDirty(list);
    }

    replace (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        const arr = this._asArray(list);
        const idx = this._index(args, arr.length);
        if (idx === -1) return;
        arr[idx] = args.ITEM;
        this._markDirty(list);
    }

    delete (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        const arr = this._asArray(list);
        const idx = this._index(args, arr.length);
        if (idx === -1) return;
        arr.splice(idx, 1);
        this._markDirty(list);
    }

    clear (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        this._asArray(list).length = 0;
        this._markDirty(list);
    }

    reverse (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        this._asArray(list).reverse();
        this._markDirty(list);
    }

    shuffle (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        const arr = this._asArray(list);
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        this._markDirty(list);
    }

    removeDup (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        const seen = new Set();
        const arr = this._asArray(list);
        const next = arr.filter(v => {
            const key = toText(v);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
        list.value = next;
        this._markDirty(list);
    }

    sortAsc (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        this._asArray(list).sort((a, b) => toNumber(a) - toNumber(b));
        this._markDirty(list);
    }

    sortDesc (args, util) {
        const list = this._findList(args.NAME, util);
        if (!list) return;
        this._asArray(list).sort((a, b) => toNumber(b) - toNumber(a));
        this._markDirty(list);
    }

    getInfo () {
        return {
            id: 'fwlist',
            name: '列表工具箱',
            color1: '#4cbf99',
            color2: '#3da885',
            color3: '#328a6d',
            menuIconURI: iconURI(iconSvg),
            blockIconURI: iconURI(iconSvg),
            blocks: [
                {
                    opcode: 'length',
                    text: '列表 [NAME] 的项数',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'item',
                    text: '列表 [NAME] 第 [INDEX] 项',
                    blockType: REPORTER,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        INDEX: {type: NUMBER, defaultValue: 1}
                    }
                },
                {
                    opcode: 'contains',
                    text: '列表 [NAME] 包含 [ITEM] 吗',
                    blockType: BOOLEAN,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '苹果'}
                    }
                },
                {
                    opcode: 'indexOf',
                    text: '[ITEM] 在列表 [NAME] 中的位置',
                    blockType: REPORTER,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '苹果'}
                    }
                },
                {
                    opcode: 'countItem',
                    text: '[ITEM] 在列表 [NAME] 出现次数',
                    blockType: REPORTER,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '苹果'}
                    }
                },
                {
                    opcode: 'join',
                    text: '列表 [NAME] 用 [SEP] 连成文本',
                    blockType: REPORTER,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        SEP: {type: STRING, defaultValue: ','}
                    }
                },
                '---',
                {
                    opcode: 'sum',
                    text: '列表 [NAME] 数值之和',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'average',
                    text: '列表 [NAME] 数值平均值',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'max',
                    text: '列表 [NAME] 最大值',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'min',
                    text: '列表 [NAME] 最小值',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'randomItem',
                    text: '列表 [NAME] 随机取一项',
                    blockType: REPORTER,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                '---',
                {
                    opcode: 'add',
                    text: '列表 [NAME] 末尾加入 [ITEM]',
                    blockType: COMMAND,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '新项'}
                    }
                },
                {
                    opcode: 'insert',
                    text: '列表 [NAME] 第 [INDEX] 项前插入 [ITEM]',
                    blockType: COMMAND,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '新项'},
                        INDEX: {type: NUMBER, defaultValue: 1}
                    }
                },
                {
                    opcode: 'replace',
                    text: '列表 [NAME] 第 [INDEX] 项替换为 [ITEM]',
                    blockType: COMMAND,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        ITEM: {type: STRING, defaultValue: '新项'},
                        INDEX: {type: NUMBER, defaultValue: 1}
                    }
                },
                {
                    opcode: 'delete',
                    text: '删除列表 [NAME] 第 [INDEX] 项',
                    blockType: COMMAND,
                    arguments: {
                        NAME: {type: STRING, defaultValue: '列表'},
                        INDEX: {type: NUMBER, defaultValue: 1}
                    }
                },
                {
                    opcode: 'clear',
                    text: '清空列表 [NAME]',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                '---',
                {
                    opcode: 'reverse',
                    text: '反转列表 [NAME]',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'shuffle',
                    text: '打乱列表 [NAME]',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'removeDup',
                    text: '列表 [NAME] 去除重复项',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'sortAsc',
                    text: '列表 [NAME] 按数值从小到大排序',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                },
                {
                    opcode: 'sortDesc',
                    text: '列表 [NAME] 按数值从大到小排序',
                    blockType: COMMAND,
                    arguments: {NAME: {type: STRING, defaultValue: '列表'}}
                }
            ]
        };
    }
}
