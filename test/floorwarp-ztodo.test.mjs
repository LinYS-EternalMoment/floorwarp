import {test} from 'node:test';
import assert from 'node:assert/strict';

import {parseDofloor} from '../src/floorwarp/sonar/dofloor.js';
import {ZTODO_LANGUAGES, generateZtodo} from '../src/floorwarp/ztodo/compilers.js';

const sample = `当绿旗被点击
说 (你好，FloorWarp)
将 [分数] 设为 (0)
重复执行 (5) 次 {
  移动 (10) 步
  如果 ((变量 [分数]) > (3)) 那么 {
    右转 (15) 度
  } 否则 {
    左转 (15) 度
  }
}
将 [分数] 增加 (1)
将 (10) 加入 [我的列表]

当按下 [space] 键
广播 [游戏结束]
`;

const tree = parseDofloor(sample);
const project = [{id: 't1', name: '角色1', isStage: false, code: sample, gfl: 'hat when_flag_clicked\ndo say "你好，FloorWarp"', tree}];

test('Ztodo 支持 7 种目标语言', () => {
    const ids = ZTODO_LANGUAGES.map(l => l.id);
    assert.deepEqual(ids, ['dofloor', 'gfl', 'gdscript', 'pygame', 'unreal', 'javascript', 'lua']);
});

test('每种语言都能生成非空代码', () => {
    ZTODO_LANGUAGES.forEach(lang => {
        const code = generateZtodo(lang.id, project);
        assert.ok(code && code.trim().length > 30, `${lang.id} 输出为空`);
    });
});

test('dofloor / GFL 原样导出积木文本', () => {
    assert.ok(generateZtodo('dofloor', project).includes('当绿旗被点击'));
    assert.ok(generateZtodo('gfl', project).includes('when_flag_clicked'));
});

test('JavaScript 导出是完整 HTML 页面', () => {
    const html = generateZtodo('javascript', project);
    assert.ok(html.startsWith('<!DOCTYPE html>'));
    assert.ok(html.includes('<canvas'));
    assert.ok(html.includes('class Sprite1 extends FwSprite'));
    assert.ok(html.includes('onKey_1'));
});

test('Lua 导出包含 LÖVE 回调与协程调度', () => {
    const lua = generateZtodo('lua', project);
    assert.ok(lua.includes('function love.load()'));
    assert.ok(lua.includes('coroutine.yield'));
    assert.ok(lua.includes('Sprite1'));
});
