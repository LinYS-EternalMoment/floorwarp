import {test} from 'node:test';
import assert from 'node:assert/strict';

import FwMath from '../src/floorwarp/extensions/math/index.js';
import FwColor from '../src/floorwarp/extensions/color/index.js';
import FwText from '../src/floorwarp/extensions/text/index.js';
import FwTime from '../src/floorwarp/extensions/time/index.js';
import FwRandom from '../src/floorwarp/extensions/random/index.js';
import FwGeo from '../src/floorwarp/extensions/geo/index.js';
import FwList from '../src/floorwarp/extensions/list/index.js';
import {registerBuiltinExtensions} from '../src/floorwarp/extensions/register.js';
import {BlockType, ArgumentType, normalizeExtensionInfo} from '../src/floorwarp/extensions/_pmcompat.js';
import PM_JSON from '../src/floorwarp/extensions/pmjson/index.js';
import PM_ARRAY from '../src/floorwarp/extensions/pmarray/index.js';
import PM_NUM from '../src/floorwarp/extensions/pmnum/index.js';
import PM_INT from '../src/floorwarp/extensions/pmint/index.js';
import PM_VECTOR from '../src/floorwarp/extensions/pmvector/index.js';
import PM_XML from '../src/floorwarp/extensions/pmxml/index.js';
import PM_COLOR from '../src/floorwarp/extensions/pmcolor/index.js';
import PM_STRUCT from '../src/floorwarp/extensions/pmstruct/index.js';
import PM_TIMER from '../src/floorwarp/extensions/pmtimer/index.js';
import PM_TWEEN from '../src/floorwarp/extensions/pmtween/index.js';
import PM_OPS from '../src/floorwarp/extensions/pmops/index.js';
import PM_COLORS from '../src/floorwarp/extensions/pmcolors/index.js';
import PM_TEMPVARS from '../src/floorwarp/extensions/pmtempvars/index.js';
import PM_EVENTS from '../src/floorwarp/extensions/pmevents/index.js';
import PM_TAILGATE from '../src/floorwarp/extensions/pmtailgate/index.js';
import PM_CLONES from '../src/floorwarp/extensions/pmclones/index.js';
import PM_PROTO from '../src/floorwarp/extensions/pmproto/index.js';
import PM_LMS from '../src/floorwarp/extensions/pmlms/index.js';
import JW_REFLEX from '../src/floorwarp/extensions/jwreflex/index.js';
import PM_MOTION from '../src/floorwarp/extensions/pmmotion/index.js';
import LMA_TEMPVARS2 from '../src/floorwarp/extensions/pmtempvars2/index.js';
import JG_PRISM from '../src/floorwarp/extensions/jg_prism/index.js';
import JG_JAVASCRIPT from '../src/floorwarp/extensions/jg_javascript/index.js';
import JG_FILES from '../src/floorwarp/extensions/jg_files/index.js';
import JW_XML from '../src/floorwarp/extensions/jw_xml/index.js';
import JW_UNITE from '../src/floorwarp/extensions/jw_unite/index.js';

const EXTENSIONS = [
    ['fwmath', FwMath],
    ['fwcolor', FwColor],
    ['fwtext', FwText],
    ['fwtime', FwTime],
    ['fwrandom', FwRandom],
    ['fwgeo', FwGeo],
    ['fwlist', FwList]
];

const fakePmRuntime = () => ({
    on: () => {},
    getTargetForStage: () => ({isStage: true, variables: {}}),
    getEditingTarget: () => ({variables: {}}),
    getTargets: () => [],
    ioDevices: {mouse: {getScratchX: () => 0, getScratchY: () => 0}, keyboard: {}},
    threads: [],
    registerSerializer: () => {},
    registerCompiledExtensionBlocks: () => {},
    requestRedraw: () => {},
    startHats: () => {},
    serializers: {}
});

// 从 PenguinMod 移植的扩展，id 沿用原扩展
const PORTED = [
    ['jgJSON', PM_JSON],
    ['jwArray', PM_ARRAY],
    ['jwNum', PM_NUM],
    ['jwInt', PM_INT],
    ['jwVector', PM_VECTOR],
    ['jwXML', PM_XML],
    ['jwColor', PM_COLOR],
    ['jwStructs', PM_STRUCT],
    ['jgTimers', PM_TIMER],
    ['jgTween', PM_TWEEN],
    ['pmOperatorsExpansion', PM_OPS],
    ['pmColors', PM_COLORS],
    ['pmTempVars', PM_TEMPVARS],
    ['pmEventsExpansion', PM_EVENTS],
    ['jgTailgating', PM_TAILGATE],
    ['jgClones', PM_CLONES],
    ['jwProto', PM_PROTO],
    ['lmsutilsblocks', PM_LMS],
    ['jwReflex', JW_REFLEX],
    ['pmMotionExpansion', PM_MOTION],
    ['lmsTempVars2', LMA_TEMPVARS2],
    ['jgPrism', JG_PRISM],
    ['jgJavascript', JG_JAVASCRIPT],
    ['jgFiles', JG_FILES],
    ['jwXml', JW_XML],
    ['jwUnite', JW_UNITE]
];

test('每个扩展的 getInfo 结构合法', () => {
    for (const [id, Class] of EXTENSIONS) {
        const ext = new Class(undefined);
        const info = normalizeExtensionInfo(ext.getInfo());
        assert.equal(info.id, id);
        assert.ok(info.name, `${id} 缺少名称`);
        assert.ok(info.color1, `${id} 缺少主色`);
        assert.ok(Array.isArray(info.blocks) && info.blocks.length > 0, `${id} 缺少积木`);
        for (const block of info.blocks) {
            if (block === '---') continue;
            assert.ok(block.opcode, `${id} 存在缺少 opcode 的积木`);
            assert.ok(block.blockType, `${id}/${block.opcode} 缺少 blockType`);
        }
    }
});

test('数学扩展核心数值运算正确', () => {
    const ext = new FwMath(undefined);
    assert.equal(ext.abs({A: -5}), 5);
    assert.equal(ext.sqrt({A: 16}), 4);
    assert.equal(ext.power({A: 2, B: 3}), 8);
    assert.equal(ext.min({A: 3, B: 8}), 3);
    assert.equal(ext.max({A: 3, B: 8}), 8);
    assert.equal(ext.clamp({A: 120, LO: 0, HI: 100}), 100);
    assert.equal(ext.gcd({A: 12, B: 18}), 6);
    assert.equal(ext.lcm({A: 4, B: 6}), 12);
    assert.equal(ext.isEven({A: 4}), true);
    assert.equal(ext.isPrime({A: 7}), true);
});

test('颜色扩展分量读取与混色正确', () => {
    const ext = new FwColor(undefined);
    assert.equal(ext.rgbToHex({R: 255, G: 0, B: 0}), '#ff0000');
    assert.equal(ext.redOf({COLOR: '#ff8000'}), 255);
    assert.equal(ext.greenOf({COLOR: '#ff8000'}), 128);
    assert.equal(ext.blueOf({COLOR: '#ff8000'}), 0);
    assert.equal(ext.colorsEqual({A: '#ff0000', B: 'rgb(255,0,0)'}), true);
    const mixed = ext.mix({A: '#ff0000', B: '#0000ff', RATIO: 50});
    assert.equal(mixed, '#800080');
});

test('文本扩展反转、统计与编解码正确', () => {
    const ext = new FwText(undefined);
    assert.equal(ext.reverse({TEXT: 'abcde'}), 'edcba');
    assert.equal(ext.charCount({TEXT: 'FloorWarp'}), 9);
    assert.equal(ext.wordCount({TEXT: 'hello world'}), 2);
    assert.equal(ext.countOccurrences({TEXT: 'ababab', SUB: 'ab'}), 3);
    const encoded = ext.b64Encode({TEXT: 'hello'});
    assert.equal(encoded, 'aGVsbG8=');
    assert.equal(ext.b64Decode({TEXT: encoded}), 'hello');
    assert.equal(ext.upperFirst({TEXT: 'floorwarp'}), 'Floorwarp');
});

test('时间扩展未启动的秒表返回 0', () => {
    const ext = new FwTime(undefined);
    assert.equal(ext.getTimer({NAME: '默认'}), 0);
    ext.startTimer({NAME: '测试'});
    ext.resetTimer({NAME: '测试'});
    assert.equal(ext.getTimer({NAME: '测试'}), 0);
    assert.ok(typeof ext.nowYear() === 'number');
});

test('随机扩展概率与取项在合法范围', () => {
    const ext = new FwRandom(undefined);
    assert.equal(ext.chance({PERCENT: 0}), false);
    assert.equal(ext.chance({PERCENT: 100}), true);
    const picked = ext.randomFromText({TEXT: '苹果,香蕉,橘子', SEP: ','});
    assert.ok(['苹果', '香蕉', '橘子'].includes(picked));
    assert.ok(/^[0-9a-f-]+$/.test(ext.uuid()));
});

test('几何扩展距离、中点、旋转与插值正确', () => {
    const ext = new FwGeo(undefined);
    assert.equal(ext.distance({X1: 0, Y1: 0, X2: 3, Y2: 4}), 5);
    assert.equal(ext.midX({X1: 0, X2: 100}), 50);
    assert.equal(ext.midY({Y1: 0, Y2: 80}), 40);
    assert.ok(Math.abs(ext.rotateX({X: 100, Y: 0, ANGLE: 90})) < 1e-9);
    assert.ok(Math.abs(ext.rotateY({X: 100, Y: 0, ANGLE: 90}) - 100) < 1e-9);
    assert.equal(ext.lerp({A: 0, B: 100, T: 0.5}), 50);
    assert.equal(ext.distanceToOrigin({X: 3, Y: 4}), 5);
    assert.equal(ext.pointInRect({PX: 10, PY: 10, RX: 0, RY: 0, RW: 50, RH: 50}), true);
    assert.equal(ext.pointInRect({PX: 60, PY: 10, RX: 0, RY: 0, RW: 50, RH: 50}), false);
});

const makeListTarget = entries => {
    const list = {name: '列表', type: 'list', value: entries.slice(), _monitorUpToDate: true};
    return {
        list,
        lookupVariableByNameAndType (name, type) {
            return type === 'list' && name === '列表' ? list : null;
        }
    };
};

test('列表工具箱可读写伪列表', () => {
    const ext = new FwList(undefined);
    const target = makeListTarget([1, 2, 3]);
    const util = {target};
    assert.equal(ext.length({NAME: '列表'}, util), 3);
    assert.equal(ext.item({NAME: '列表', INDEX: 2}, util), '2');
    assert.equal(ext.contains({NAME: '列表', ITEM: 2}, util), true);
    assert.equal(ext.indexOf({NAME: '列表', ITEM: 3}, util), 3);
    assert.equal(ext.countItem({NAME: '列表', ITEM: 2}, util), 1);
    assert.equal(ext.join({NAME: '列表', SEP: ','}, util), '1,2,3');
    assert.equal(ext.sum({NAME: '列表'}, util), 6);
    assert.equal(ext.average({NAME: '列表'}, util), 2);
    assert.equal(ext.max({NAME: '列表'}, util), 3);
    assert.equal(ext.min({NAME: '列表'}, util), 1);

    ext.add({NAME: '列表', ITEM: 4}, util);
    assert.equal(ext.length({NAME: '列表'}, util), 4);
    ext.insert({NAME: '列表', ITEM: 0, INDEX: 1}, util);
    assert.deepEqual(target.list.value, [0, 1, 2, 3, 4]);
    ext.replace({NAME: '列表', INDEX: 1, ITEM: 9}, util);
    assert.equal(target.list.value[0], 9);
    ext.delete({NAME: '列表', INDEX: 5}, util);
    assert.equal(ext.length({NAME: '列表'}, util), 4);

    const dup = makeListTarget([2, 2, 1, 3, 3]);
    const dupUtil = {target: dup};
    ext.removeDup({NAME: '列表'}, dupUtil);
    assert.deepEqual(dup.list.value, [2, 1, 3]);
    ext.sortDesc({NAME: '列表'}, dupUtil);
    assert.deepEqual(dup.list.value, [3, 2, 1]);
    ext.reverse({NAME: '列表'}, dupUtil);
    assert.deepEqual(dup.list.value, [1, 2, 3]);

    // 找不到列表时安全降级
    const empty = {lookupVariableByNameAndType: () => null};
    const emptyUtil = {target: empty};
    assert.equal(ext.length({NAME: '缺失'}, emptyUtil), 0);
    assert.equal(ext.item({NAME: '缺失', INDEX: 1}, emptyUtil), '');
    assert.equal(ext.contains({NAME: '缺失', ITEM: 1}, emptyUtil), false);
});
test('registerBuiltinExtensions 可安全挂载到伪 VM', () => {
    const calls = [];
    const fakeVm = {
        extensionManager: {
            addBuiltinExtension (id, cls) {
                calls.push([id, cls]);
            }
        },
        runtime: {}
    };
    registerBuiltinExtensions(fakeVm);
    assert.ok(calls.length >= EXTENSIONS.length + PORTED.length);
    assert.equal(new Set(calls.map(([id]) => id)).size, calls.length, '内置扩展 ID 不能重复');
    for (const id of ['jgPrism', 'jgJavascript', 'jgFiles', 'jwXml', 'jwUnite']) {
        assert.ok(calls.some(([registeredId]) => registeredId === id), `${id} 没有注册`);
    }
    for (const [id, cls] of calls) {
        assert.ok(typeof cls === 'function', `${id} 注册的不是类`);
    }
    assert.ok(fakeVm.runtime.serializers, '运行时没被补上序列化接口');
    // 缺 extensionManager 时不应报错
    assert.doesNotThrow(() => registerBuiltinExtensions({}));
});

test('移植的 PenguinMod 扩展都能实例化并给出合法积木', () => {
    const fakeRuntime = fakePmRuntime();
    // 移植扩展通过 globalThis.__fwVm 拿运行时，这里给个假的
    globalThis.__fwVm = {runtime: fakeRuntime};
    for (const [id, Class] of PORTED) {
        const ext = new Class(fakeRuntime);
        assert.ok(ext, `${id} 实例化失败`);
        const info = normalizeExtensionInfo(ext.getInfo());
        assert.equal(info.id, id);
        assert.ok(info.name, `${id} 缺少名称`);
        const opcodes = info.blocks.map(b => (typeof b === 'string' ? b : b.opcode));
        assert.ok(opcodes.length > 0, `${id} 没有积木`);
        const real = info.blocks.filter(b => typeof b !== 'string' && b.blockType !== 'label');
        assert.equal(new Set(real.map(b => b.opcode)).size, real.length, `${id} 存在重复 opcode`);
        for (const block of real) {
            assert.ok(block.blockType, `${id}/${block.opcode} 缺少 blockType`);
        }
    }
});

test('移植扩展的积木形状与参数类型都在兼容层里有定义', () => {
    const blockTypes = new Set(Object.values(BlockType));
    const argTypes = new Set(Object.values(ArgumentType));
    const fakeRuntime = fakePmRuntime();
    globalThis.__fwVm = {runtime: fakeRuntime};
    for (const [id, Class] of PORTED) {
        const info = normalizeExtensionInfo(new Class(fakeRuntime).getInfo());
        for (const block of info.blocks) {
            if (typeof block === 'string') continue;
            assert.ok(blockTypes.has(block.blockType), `${id}/${block.opcode} 的 blockType 未定义`);
            for (const arg of Object.values(block.arguments || {})) {
                const type = arg && arg.type;
                if (!type) continue;
                assert.ok(argTypes.has(type), `${id}/${block.opcode} 的参数类型 ${type} 未定义`);
            }
        }
    }
});

test('1.1.7 Prism 编码、压缩与数字往返正确', () => {
    const ext = new JG_PRISM(fakePmRuntime());
    const text = 'FloorWarp-117';
    assert.equal(ext.base64Decode({TEXT: ext.base64Encode({TEXT: text})}), text);
    const encoded = ext.NumericalEncode({DATA: text});
    assert.equal(ext.NumericalDecode({ENCODED: encoded}), text);
    const source = JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]);
    const packed = ext.lib_deflate_deflateArray({ARRAY: source});
    assert.equal(ext.lib_deflate_inflateArray({ARRAY: packed}), source);
    assert.equal(ext.dataUriFromArrayBuffer({BUFFER: '[65,66,67]'}), 'data:application/octet-stream;base64,QUJD');
});

test('1.1.7 Unite 条件与类型积木真实执行', () => {
    const ext = new JW_UNITE(fakePmRuntime());
    assert.equal(ext.trueBoolean(), true);
    assert.equal(ext.falseBoolean(), false);
    assert.equal(ext.thing_is_number({TEXT1: '12.5'}), true);
    assert.equal(ext.thing_is_text({TEXT1: 'FloorWarp'}), true);
    assert.equal(ext.if_return_else_return({boolean: true, TEXT1: 'yes', TEXT2: 'no'}), 'yes');
});
