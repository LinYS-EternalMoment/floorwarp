import FwMath from './math/index.js';
import FwColor from './color/index.js';
import FwText from './text/index.js';
import FwTime from './time/index.js';
import FwRandom from './random/index.js';
import FwGeo from './geo/index.js';
import FwList from './list/index.js';
import PmJson from './pmjson/index.js';
import PmArray from './pmarray/index.js';
import PmNum from './pmnum/index.js';
import PmInt from './pmint/index.js';
import PmVector from './pmvector/index.js';
import PmXml from './pmxml/index.js';
import PmColor from './pmcolor/index.js';
import PmStruct from './pmstruct/index.js';
import PmTimer from './pmtimer/index.js';
import PmTween from './pmtween/index.js';
import PmOps from './pmops/index.js';
import PmColors from './pmcolors/index.js';
import PmTempVars from './pmtempvars/index.js';
import PmEvents from './pmevents/index.js';
import PmTailgate from './pmtailgate/index.js';
import PmClones from './pmclones/index.js';
import PmProto from './pmproto/index.js';
import PmLms from './pmlms/index.js';
import JwReflex from './jwreflex/index.js';
import PmMotion from './pmmotion/index.js';
import PmTempVars2 from './pmtempvars2/index.js';
import {ensureRuntimeCompat, normalizeExtensionInfo} from './_pmcompat.js';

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

// 从 PenguinMod 移植的扩展，沿用它们原本的扩展 id，便于互相引用
const PORTED = [
    ['jgJSON', PmJson],
    ['jwArray', PmArray],
    ['jwNum', PmNum],
    ['jwInt', PmInt],
    ['jwVector', PmVector],
    ['jwXML', PmXml],
    ['jwColor', PmColor],
    ['jwStructs', PmStruct],
    ['jgTimers', PmTimer],
    ['jgTween', PmTween],
    ['pmOperatorsExpansion', PmOps],
    ['pmColors', PmColors],
    ['pmTempVars', PmTempVars],
    ['pmEventsExpansion', PmEvents],
    ['jgTailgating', PmTailgate],
    ['jgClones', PmClones],
    ['jwProto', PmProto],
    ['lmsutilsblocks', PmLms],
    ['jwReflex', JwReflex],
    ['pmMotionExpansion', PmMotion],
    ['lmsTempVars2', PmTempVars2]
];

/**
 * 移植扩展靠全局 vm 取运行时，实例化前把这台 VM 挂上去，多开页面时也不会串。
 * @param {Function} ExtensionClass
 * @param {object} vm
 */
const withCompatVm = (ExtensionClass, vm) => class CompatExtension {
    constructor (...args) {
        globalThis.__fwVm = vm;
        const instance = new ExtensionClass(...args);
        if (instance && typeof instance.getInfo === 'function') {
            const raw = instance.getInfo.bind(instance);
            instance.getInfo = () => normalizeExtensionInfo(raw());
        }
        return instance;
    }
};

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
    ensureRuntimeCompat(vm.runtime);
    for (const [id, extensionClass] of PORTED) {
        vm.extensionManager.addBuiltinExtension(id, withCompatVm(extensionClass, vm));
    }
};
