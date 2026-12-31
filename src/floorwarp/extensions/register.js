import FwMath from './math/index.js';
import FwColor from './color/index.js';
import FwText from './text/index.js';
import FwTime from './time/index.js';
import FwRandom from './random/index.js';
import FwGeo from './geo/index.js';
import FwList from './list/index.js';

// 本地内置扩展清单：id 与扩展中心列表、积木分类 id 保持一致
const BUILTINS = [
    ['fwmath', FwMath],
    ['fwcolor', FwColor],
    ['fwtext', FwText],
    ['fwtime', FwTime],
    ['fwrandom', FwRandom],
    ['fwgeo', FwGeo],
    ['fwlist', FwList]
];

/**
 * 把 FloorWarp 自带的扩展注册进 VM 单例。
 * 用官方提供的 addBuiltinExtension，无需改动 node_modules 内的默认扩展表。
 * @param {import('scratch-vm').default} vm
 */
export const registerBuiltinExtensions = vm => {
    if (!vm || !vm.extensionManager || typeof vm.extensionManager.addBuiltinExtension !== 'function') {
        return;
    }
    for (const [id, extensionClass] of BUILTINS) {
        vm.extensionManager.addBuiltinExtension(id, extensionClass);
    }
};
