/**
 * 声明式 3D 扩展工厂。
 * 每个规格给出 id/名称/分组/图标/积木表，工厂生成符合 scratch-vm 扩展协议的真实类。
 * 所有积木最终调用 helpers / 引擎 API，不做占位空壳。
 */
import {BlockType, getVm, makeIcon, onOffMenu} from './helpers.js';

export const createExtension = spec => {
    if (!spec || !spec.id || !Array.isArray(spec.blocks)) {
        throw new Error('Invalid 3D extension spec');
    }
    // 兼容两种菜单写法：menu('x', ...) 返回 {x:{...}}，
    // 若被再包一层 {x: menu('x', ...)} 会变成双层嵌套导致积木区崩溃，这里统一规范化
    const normMenus = {};
    for (const [menuKey, menuVal] of Object.entries(spec.menus || {})) {
        const nested = menuVal && typeof menuVal === 'object' && !Array.isArray(menuVal.items)
            && menuVal[menuKey] && typeof menuVal[menuKey] === 'object' && Array.isArray(menuVal[menuKey].items);
        normMenus[menuKey] = nested ? menuVal[menuKey] : menuVal;
    }
    const menus = Object.assign({}, onOffMenu, normMenus);
    const iconURI = makeIcon(spec.color || '#855cd6', spec.glyph || '3D');

    class Generated3DExtension {
        constructor (runtime) {
            this.runtime = runtime;
            this._fwPackState = {};
        }

        getInfo () {
            return {
                id: spec.id,
                name: spec.name,
                color1: spec.color || '#855cd6',
                color2: spec.color2 || spec.color || '#6d28d9',
                color3: spec.color3 || '#4c1d95',
                menuIconURI: iconURI,
                blockIconURI: iconURI,
                menus,
                blocks: spec.blocks.map(item => {
                    const out = {
                        opcode: item.opcode,
                        text: item.text,
                        blockType: item.type || BlockType.COMMAND
                    };
                    if (item.args && Object.keys(item.args).length) out.arguments = item.args;
                    return out;
                })
            };
        }
    }

    spec.blocks.forEach(item => {
        Generated3DExtension.prototype[item.opcode] = function (args = {}) {
            const vm = getVm() || (this.runtime && globalThis.__fwVm);
            const target = vm && vm.editingTarget ? vm.editingTarget : null;
            try {
                const value = item.fn({vm, runtime: this.runtime, target, ext: this, state: this._fwPackState}, args);
                if (value === undefined) return '';
                if (typeof value === 'boolean') return value;
                if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
                return String(value);
            } catch (e) {
                return item.type === BlockType.BOOLEAN ? false : (item.type === BlockType.REPORTER ? 0 : undefined);
            }
        };
    });

    return Generated3DExtension;
};

export default createExtension;
