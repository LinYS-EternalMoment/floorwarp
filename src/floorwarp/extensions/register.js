import FwMath from './math/index.js';
import FwColor from './color/index.js';
import FwText from './text/index.js';
import FwTime from './time/index.js';
import FwRandom from './random/index.js';
import FwGeo from './geo/index.js';
import FwList from './list/index.js';
import FwFileTree from './filetree/index.js';
import FwPath from './path/index.js';
import FwSys from './sys/index.js';
import FwTerm from './term/index.js';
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
import JwDate from './jwdate/index.js';
import JgStorage from './jgstorage/index.js';
import JgEasySave from './jgeasysave/index.js';
import GsaColors from './gsacolor/index.js';
import JwEncrypt from './jwencrypt/index.js';
import JgShaders from './jgshaders/index.js';
import ShovelColorPicker from './colorpicker/index.js';
import JgScripts from './jgscripts/index.js';
import SharkPrint from './sharkprint/index.js';
import FwSkybox from './3d/skybox/index.js';
import FwTerrain from './3d/terrain/index.js';
import FwSpatialAudio from './3d/audio/index.js';
import Fw3DTemplates from './3d/templates/index.js';
import Fw3DFX from './3d/fx/index.js';
import Fw3DMath from './3d/math/index.js';
import Fw3DLighting from './3d/lighting/index.js';
import Fw3DAnimation from './3d/animation/index.js';
import JgPrism from './jg_prism/index.js';
import JgJavascript from './jg_javascript/index.js';
import JgFiles from './jg_files/index.js';
import JwXml from './jw_xml/index.js';
import JwUnite from './jw_unite/index.js';
import {ensureRuntimeCompat, normalizeExtensionInfo} from './_pmcompat.js';
import {registerPackExtensions} from './3d-pack/index.js';

// 本地内置扩展清单：id 与扩展中心列表、积木分类 id 保持一致
const BUILTINS = [
    ['fwmath', FwMath],
    ['fwcolor', FwColor],
    ['fwtext', FwText],
    ['fwtime', FwTime],
    ['fwrandom', FwRandom],
    ['fwgeo', FwGeo],
    ['fwlist', FwList],
    ['fwfiletree', FwFileTree],
    ['fwpath', FwPath],
    ['fwsys', FwSys],
    ['fwterm', FwTerm],
    ['fwSkybox', FwSkybox],
    ['fwTerrain', FwTerrain],
    ['fwSpatialAudio', FwSpatialAudio],
    ['fw3DTemplates', Fw3DTemplates],
    ['fw3DFX', Fw3DFX],
    ['fw3DMath', Fw3DMath],
    ['fw3DLighting', Fw3DLighting],
    ['fw3DAnimation', Fw3DAnimation]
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
    ['lmsTempVars2', PmTempVars2],
    ['jwDate', JwDate],
    ['jgStorage', JgStorage],
    ['jgEasySave', JgEasySave],
    ['gsaColors', GsaColors],
    ['jwEncrypt', JwEncrypt],
    ['jgShaders', JgShaders],
    ['shovelColorPicker', ShovelColorPicker],
    ['jgScripts', JgScripts],
    ['sharkpoolPrinting', SharkPrint],
    ['jgPrism', JgPrism],
    ['jgJavascript', JgJavascript],
    ['jgFiles', JgFiles],
    ['jwXml', JwXml],
    ['jwUnite', JwUnite]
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
    globalThis.__fwVm = vm;
    registerPackExtensions(vm);
    for (const [id, extensionClass] of BUILTINS) {
        vm.extensionManager.addBuiltinExtension(id, extensionClass);
    }
    ensureRuntimeCompat(vm.runtime);
    for (const [id, extensionClass] of PORTED) {
        vm.extensionManager.addBuiltinExtension(id, withCompatVm(extensionClass, vm));
    }
};
