import {test} from 'node:test';
import assert from 'node:assert/strict';

import FwMath from '../src/floorwarp/extensions/math/index.js';
import FwColor from '../src/floorwarp/extensions/color/index.js';
import FwText from '../src/floorwarp/extensions/text/index.js';
import FwTime from '../src/floorwarp/extensions/time/index.js';
import FwRandom from '../src/floorwarp/extensions/random/index.js';
import {registerBuiltinExtensions} from '../src/floorwarp/extensions/register.js';

const EXTENSIONS = [
    ['fwmath', FwMath],
    ['fwcolor', FwColor],
    ['fwtext', FwText],
    ['fwtime', FwTime],
    ['fwrandom', FwRandom]
];

test('每个扩展的 getInfo 结构合法', () => {
    for (const [id, Class] of EXTENSIONS) {
        const ext = new Class(undefined);
        const info = ext.getInfo();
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

test('registerBuiltinExtensions 可安全挂载到伪 VM', () => {
    const calls = [];
    const fakeVm = {
        extensionManager: {
            addBuiltinExtension (id, cls) {
                calls.push([id, cls]);
            }
        }
    };
    registerBuiltinExtensions(fakeVm);
    assert.equal(calls.length, EXTENSIONS.length);
    for (const [id, cls] of calls) {
        assert.ok(typeof cls === 'function', `${id} 注册的不是类`);
    }
    // 缺 extensionManager 时不应报错
    assert.doesNotThrow(() => registerBuiltinExtensions({}));
});
