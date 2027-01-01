/**
 * Ztodo 的 Lua（LÖVE 2D）编译器：生成 main.lua，用 LÖVE 打开即可运行。
 * 脚本用协程运行，wait / say-for-secs 会让出执行权，由 FwApp:update 统一唤醒。
 */
import {SPECS} from '../sonar/dofloor.js';

const SPEC_BY_OP = {};
SPECS.forEach(s => {
    SPEC_BY_OP[s.op] = s;
});

const NUM_TYPES = ['num', 'whole', 'integer', 'positive', 'angle'];
const isNumType = type => NUM_TYPES.indexOf(type) !== -1;
const isNumeric = text => {
    const t = String(text).trim();
    return t !== '' && Number.isFinite(Number(t));
};
const numOr = (text, fallback) => (isNumeric(text) ? String(Number(text)) : String(fallback));
const luaString = s => JSON.stringify(String(s));
const unq = v => String(v).replace(/^"|"$/g, '');

const fieldOf = (node, name) => {
    const spec = SPEC_BY_OP[node.op] || {};
    if (node.fields && node.fields[name] !== undefined) return node.fields[name];
    return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};

const LUA_RUNTIME = `local SCREEN_W, SCREEN_H = 480, 360

local function fwCmp(a, b)
    local sa, sb = tostring(a or 0), tostring(b or 0)
    local fa, fb = tonumber(sa), tonumber(sb)
    if fa and fb then
        if fa > fb then return 1 elseif fa < fb then return -1 else return 0 end
    end
    if sa > sb then return 1 elseif sa < sb then return -1 end
    return 0
end

local FwSprite = {}
FwSprite.__index = FwSprite

function FwSprite.new(app, name)
    local self = setmetatable({}, FwSprite)
    self.app = app
    self.name = name
    self.x = 0
    self.y = 0
    self.direction = 90
    self.size = 100
    self.visible = true
    self.vars = {}
    self.lists = {}
    self.answer = ""
    self.costume = ""
    self.volume = 100
    self.color = {0.3, 0.6, 1}
    self._timer = love.timer.getTime()
    self._keys = {}
    self._msgs = {}
    return self
end

function FwSprite:moveSteps(steps)
    self.x = self.x + steps * math.cos(math.rad(self.direction))
    self.y = self.y + steps * math.sin(math.rad(self.direction))
end

function FwSprite:turnRight(deg)
    self.direction = ((self.direction - deg + 180) % 360 + 360) % 360 - 180
end

function FwSprite:turnLeft(deg)
    self.direction = ((self.direction + deg + 180) % 360 + 360) % 360 - 180
end

function FwSprite:goTo(x, y)
    self.x = tonumber(x) or 0
    self.y = tonumber(y) or 0
end

function FwSprite:glideTo(secs, x, y)
    self:waitSecs(secs)
    self:goTo(x, y)
end

function FwSprite:pointInDirection(deg)
    self.direction = ((tonumber(deg) or 0) + 180) % 360 - 180
end

function FwSprite:ifOnEdgeBounce()
    if self.x > 240 then self.x = 240; self.direction = 180 - self.direction
    elseif self.x < -240 then self.x = -240; self.direction = 180 - self.direction end
    if self.y > 180 then self.y = 180; self.direction = -self.direction
    elseif self.y < -180 then self.y = -180; self.direction = -self.direction end
end

function FwSprite:say(msg)
    print("[" .. tostring(self.name) .. "] " .. tostring(msg))
end

function FwSprite:sayForSecs(msg, secs)
    self:say(msg)
    self:waitSecs(secs)
end

function FwSprite:timer()
    return love.timer.getTime() - self._timer
end

function FwSprite:resetTimer()
    self._timer = love.timer.getTime()
end

function FwSprite:waitSecs(secs)
    coroutine.yield(math.max(tonumber(secs) or 0, 0))
end

function FwSprite:keyPressed(code)
    return self.app.keys[string.lower(tostring(code))] == true
end

function FwSprite:mouseDown()
    return self.app.mouseDown
end

function FwSprite:mouseX()
    return self.app.mouseX - SCREEN_W / 2
end

function FwSprite:mouseY()
    return SCREEN_H / 2 - self.app.mouseY
end

function FwSprite:ask(question)
    print("[询问] " .. tostring(question))
    return ""
end

function FwSprite:timePart(part)
    local t = os.date("*t")
    local map = {
        YEAR = t.year, MONTH = t.month, DATE = t.day,
        DAYOFWEEK = t.wday - 1, HOUR = t.hour, MINUTE = t.min, SECOND = t.sec
    }
    return map[string.upper(tostring(part))] or 0
end

function FwSprite:broadcast(msg)
    self.app:broadcast(msg)
end

local FwApp = {}
FwApp.__index = FwApp

function FwApp.new()
    local self = setmetatable({}, FwApp)
    self.sprites = {}
    self.threads = {}
    self.keys = {}
    self.mouseX = 0
    self.mouseY = 0
    self.mouseDown = false
    return self
end

function FwApp:add(sprite)
    table.insert(self.sprites, sprite)
end

function FwApp:spawn(fn)
    table.insert(self.threads, {co = coroutine.create(fn), wake = 0})
end

function FwApp:startAll()
    for _, s in ipairs(self.sprites) do
        if s.onFlag then
            self:spawn(function() s:onFlag() end)
        end
    end
end

function FwApp:broadcast(msg)
    for _, s in ipairs(self.sprites) do
        local fn = s._msgs[msg]
        if fn then self:spawn(function() fn(s) end) end
    end
end

function FwApp:keyPressed(key)
    local k = string.lower(tostring(key))
    self.keys[k] = true
    for _, s in ipairs(self.sprites) do
        local fn = s._keys[k]
        if fn then self:spawn(function() fn(s) end) end
    end
end

function FwApp:keyReleased(key)
    self.keys[string.lower(tostring(key))] = false
end

function FwApp:update()
    local now = love.timer.getTime()
    local i = 1
    while i <= #self.threads do
        local t = self.threads[i]
        if now >= t.wake then
            if coroutine.status(t.co) == "dead" then
                table.remove(self.threads, i)
            else
                local ok, res = coroutine.resume(t.co)
                if not ok then
                    print("脚本出错: " .. tostring(res))
                    table.remove(self.threads, i)
                elseif coroutine.status(t.co) == "dead" then
                    table.remove(self.threads, i)
                else
                    t.wake = now + (tonumber(res) or 0)
                    i = i + 1
                end
            end
        else
            i = i + 1
        end
    end
end

function FwApp:draw()
    for _, s in ipairs(self.sprites) do
        if s.visible then
            local px = SCREEN_W / 2 + s.x
            local py = SCREEN_H / 2 - s.y
            local r = math.max(4, 20 * s.size / 100)
            love.graphics.setColor(s.color[1], s.color[2], s.color[3])
            love.graphics.circle("fill", px, py, r)
        end
    end
    love.graphics.setColor(1, 1, 1)
end`;

const luaExpr = (node, type) => {
    if (!node) return '0';
    if (node.kind === 'lit') {
        const t = String(node.text);
        if (isNumType(type)) return numOr(t, 0);
        if (isNumeric(t)) return String(Number(t));
        return luaString(t);
    }
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => luaExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_xposition': return 'self.x';
    case 'motion_yposition': return 'self.y';
    case 'motion_direction': return 'self.direction';
    case 'looks_size': return 'self.size';
    case 'sensing_mousex': return 'self:mouseX()';
    case 'sensing_mousey': return 'self:mouseY()';
    case 'sensing_mousedown': return 'self:mouseDown()';
    case 'sensing_timer': return 'self:timer()';
    case 'sensing_answer': return 'self.answer';
    case 'sensing_username': return '"player"';
    case 'sensing_dayssince2000': return '(os.time() - 946684800) / 86400';
    case 'sensing_current': return `self:timePart(${luaString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed': return `self:keyPressed(${luaString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add': return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract': return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply': return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide': return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod': return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round': return `math.floor(${arg('NUM')} + 0.5)`;
    case 'operator_random': return `(${arg('FROM')} + math.random() * (${arg('TO')} - ${arg('FROM')}))`;
    case 'operator_mathop': {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
            abs: `math.abs(${v})`,
            floor: `math.floor(${v})`,
            ceiling: `math.ceil(${v})`,
            sqrt: `math.sqrt(${v})`,
            sin: `math.sin(math.rad(${v}))`,
            cos: `math.cos(math.rad(${v}))`,
            tan: `math.tan(math.rad(${v}))`,
            asin: `math.deg(math.asin(${v}))`,
            acos: `math.deg(math.acos(${v}))`,
            atan: `math.deg(math.atan(${v}))`,
            ln: `math.log(${v})`,
            log: `math.log(${v}, 10)`,
            'e ^': `math.exp(${v})`,
            '10 ^': `(10 ^ (${v}))`
        };
        return map[op] || '0';
    }
    case 'operator_gt': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) == 0)`;
    case 'operator_and': return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or': return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not': return `(not (${arg('OPERAND')}))`;
    case 'operator_join': return `(tostring(${arg('STRING1')}) .. tostring(${arg('STRING2')}))`;
    case 'operator_letter_of': return `string.sub(tostring(${arg('STRING')}), ${arg('LETTER')}, ${arg('LETTER')})`;
    case 'operator_length': return `string.len(tostring(${arg('STRING')}))`;
    case 'operator_contains': return `(string.find(tostring(${arg('STRING1')}), tostring(${arg('STRING2')}), 1, true) ~= nil)`;
    case 'data_variable': return `(self.vars[${luaString(fld('VARIABLE'))}] or 0)`;
    case 'data_listcontents': return `table.concat(self.lists[${luaString(fld('LIST'))}] or {}, " ")`;
    case 'data_itemoflist': return `(self.lists[${luaString(fld('LIST'))}] or {})[${arg('INDEX')}]`;
    case 'data_lengthoflist': return `#(self.lists[${luaString(fld('LIST'))}] or {})`;
    default: return `0 -- 未支持的值积木 ${node.op}`;
    }
};

const luaBody = (nodes, indent) => {
    const out = [];
    (nodes || []).forEach(node => luaStmt(node, indent, out));
    if (!out.length) out.push(`${indent}-- 空`);
    return out;
};

const luaStmt = (node, ind, out) => {
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => luaExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_movesteps': out.push(`${ind}self:moveSteps(${arg('STEPS')})`); break;
    case 'motion_turnright': out.push(`${ind}self:turnRight(${arg('DEGREES')})`); break;
    case 'motion_turnleft': out.push(`${ind}self:turnLeft(${arg('DEGREES')})`); break;
    case 'motion_gotoxy': out.push(`${ind}self:goTo(${arg('X')}, ${arg('Y')})`); break;
    case 'motion_glidesecstoxy': out.push(`${ind}self:glideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`); break;
    case 'motion_changexby': out.push(`${ind}self:goTo(self.x + ${arg('DX')}, self.y)`); break;
    case 'motion_setx': out.push(`${ind}self:goTo(${arg('X')}, self.y)`); break;
    case 'motion_changeyby': out.push(`${ind}self:goTo(self.x, self.y + ${arg('DY')})`); break;
    case 'motion_sety': out.push(`${ind}self:goTo(self.x, ${arg('Y')})`); break;
    case 'motion_pointindirection': out.push(`${ind}self:pointInDirection(${arg('DIRECTION')})`); break;
    case 'motion_pointtowards': out.push(`${ind}-- 面向 ${unq(arg('TOWARDS'))}`); break;
    case 'motion_ifonedgebounce': out.push(`${ind}self:ifOnEdgeBounce()`); break;
    case 'motion_setrotationstyle': out.push(`${ind}-- 旋转方式：${fld('STYLE')}`); break;
    case 'looks_say': out.push(`${ind}self:say(${arg('MESSAGE')})`); break;
    case 'looks_sayforsecs': out.push(`${ind}self:sayForSecs(${arg('MESSAGE')}, ${arg('SECS')})`); break;
    case 'looks_think': out.push(`${ind}self:say(${arg('MESSAGE')}) -- 思考`); break;
    case 'looks_thinkforsecs': out.push(`${ind}self:sayForSecs(${arg('MESSAGE')}, ${arg('SECS')}) -- 思考`); break;
    case 'looks_show': out.push(`${ind}self.visible = true`); break;
    case 'looks_hide': out.push(`${ind}self.visible = false`); break;
    case 'looks_switchcostumeto': out.push(`${ind}self.costume = tostring(${arg('COSTUME')})`); break;
    case 'looks_nextcostume': out.push(`${ind}-- 下一个造型`); break;
    case 'looks_switchbackdropto': out.push(`${ind}-- 换成背景 ${unq(arg('BACKDROP'))}`); break;
    case 'looks_nextbackdrop': out.push(`${ind}-- 下一个背景`); break;
    case 'looks_changesizeby': out.push(`${ind}self.size = self.size + ${arg('CHANGE')}`); break;
    case 'looks_setsizeto': out.push(`${ind}self.size = ${arg('SIZE')}`); break;
    case 'looks_changeeffectby': out.push(`${ind}-- 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`); break;
    case 'looks_seteffectto': out.push(`${ind}-- 特效 ${fld('EFFECT')} = ${arg('VALUE')}`); break;
    case 'looks_cleargraphiceffects': out.push(`${ind}-- 清除图形特效`); break;
    case 'looks_gotofrontback': out.push(`${ind}-- 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`); break;
    case 'looks_goforwardbackwardlayers': out.push(`${ind}-- 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`); break;
    case 'sound_play': out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}")`); break;
    case 'sound_playuntildone': out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}"); self:waitSecs(0.5)`); break;
    case 'sound_stopallsounds': out.push(`${ind}-- 停止所有声音`); break;
    case 'sound_changevolumeby': out.push(`${ind}self.volume = math.max(0, math.min(100, self.volume + ${arg('VOLUME')}))`); break;
    case 'sound_setvolumeto': out.push(`${ind}self.volume = math.max(0, math.min(100, ${arg('VOLUME')}))`); break;
    case 'control_wait': out.push(`${ind}self:waitSecs(${arg('DURATION')})`); break;
    case 'control_wait_until':
        out.push(`${ind}while not (${luaExpr(node.inputs.CONDITION, 'bool')}) do`);
        out.push(`${ind}    self:waitSecs(0.01)`);
        out.push(`${ind}end`);
        break;
    case 'control_repeat':
        out.push(`${ind}for _i = 1, math.floor(${arg('TIMES')}) do`);
        out.push(...luaBody(node.sub, `${ind}    `));
        out.push(`${ind}end`);
        break;
    case 'control_forever':
        out.push(`${ind}while true do`);
        out.push(...luaBody(node.sub, `${ind}    `));
        out.push(`${ind}end`);
        break;
    case 'control_repeat_until':
        out.push(`${ind}while not (${luaExpr(node.inputs.CONDITION, 'bool')}) do`);
        out.push(...luaBody(node.sub, `${ind}    `));
        out.push(`${ind}end`);
        break;
    case 'control_if':
        out.push(`${ind}if ${luaExpr(node.inputs.CONDITION, 'bool')} then`);
        out.push(...luaBody(node.sub, `${ind}    `));
        if (node.hasElse) {
            out.push(`${ind}else`);
            out.push(...luaBody(node.sub2, `${ind}    `));
        }
        out.push(`${ind}end`);
        break;
    case 'control_stop':
        if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}do return end`);
        else out.push(`${ind}self.app.running = false`);
        break;
    case 'control_create_clone_of': out.push(`${ind}-- 克隆 ${unq(arg('CLONE_OPTION'))}`); break;
    case 'control_delete_this_clone': out.push(`${ind}self.visible = false`); break;
    case 'event_broadcast': out.push(`${ind}self:broadcast(${luaString(unq(arg('BROADCAST_INPUT')))})`); break;
    case 'event_broadcastandwait': out.push(`${ind}self:broadcast(${luaString(unq(arg('BROADCAST_INPUT')))}); self:waitSecs(0.1)`); break;
    case 'data_setvariableto': out.push(`${ind}self.vars[${luaString(fld('VARIABLE'))}] = ${arg('VALUE')}`); break;
    case 'data_changevariableby':
        out.push(`${ind}self.vars[${luaString(fld('VARIABLE'))}] = (tonumber(self.vars[${luaString(fld('VARIABLE'))}]) or 0) + ${arg('VALUE')}`); break;
    case 'data_showvariable':
    case 'data_hidevariable':
        out.push(`${ind}-- ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`); break;
    case 'data_addtolist':
        out.push(`${ind}if not self.lists[${luaString(fld('LIST'))}] then self.lists[${luaString(fld('LIST'))}] = {} end`);
        out.push(`${ind}table.insert(self.lists[${luaString(fld('LIST'))}], ${arg('ITEM')})`);
        break;
    case 'data_deleteoflist':
        out.push(`${ind}table.remove(self.lists[${luaString(fld('LIST'))}] or {}, ${arg('INDEX')})`); break;
    case 'data_deletealloflist':
        out.push(`${ind}self.lists[${luaString(fld('LIST'))}] = {}`); break;
    case 'data_insertatlist':
        out.push(`${ind}if not self.lists[${luaString(fld('LIST'))}] then self.lists[${luaString(fld('LIST'))}] = {} end`);
        out.push(`${ind}table.insert(self.lists[${luaString(fld('LIST'))}], ${arg('INDEX')}, ${arg('ITEM')})`);
        break;
    case 'data_replaceitemoflist':
        out.push(`${ind}(self.lists[${luaString(fld('LIST'))}] or {})[${arg('INDEX')}] = ${arg('ITEM')}`); break;
    case 'data_showlist':
    case 'data_hidelist':
        out.push(`${ind}-- ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`); break;
    case 'sensing_askandwait': out.push(`${ind}self.answer = self:ask(tostring(${arg('QUESTION')}))`); break;
    case 'sensing_resettimer': out.push(`${ind}self:resetTimer()`); break;
    case 'sensing_setdragmode': out.push(`${ind}-- 拖动模式：${fld('DRAG_MODE')}`); break;
    default:
        out.push(`${ind}-- 未支持的积木：${node.op}`);
    }
};

const luaScriptPart = (cls, tree, out) => {
    const keys = [];
    const msgs = [];
    tree.forEach(chain => chain.forEach(n => {
        if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
        if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
    }));
    out.push(`function ${cls}.new(app)`);
    out.push('    local self = FwSprite.new(app, ' + luaString(cls) + ')');
    out.push(`    setmetatable(self, ${cls})`);
    keys.forEach((k, i) => out.push(`    self._keys[${luaString(k.toLowerCase())}] = ${cls}.onKey_${i + 1}`));
    msgs.forEach((m, i) => out.push(`    self._msgs[${luaString(m)}] = ${cls}.onBroadcast_${i + 1}`));
    out.push('    return self');
    out.push('end');
    out.push('');
    const funcs = [];
    let cur = null;
    const stray = [];
    tree.forEach(chain => chain.forEach(node => {
        if (node.kind === 'hat') {
            cur = {hat: node, body: []};
            funcs.push(cur);
        } else if (cur) {
            cur.body.push(node);
        } else {
            stray.push(node);
        }
    }));
    let keyIdx = 0;
    let msgIdx = 0;
    funcs.forEach(f => {
        const op = f.hat.op;
        let fn = 'onEvent';
        let comment = '';
        if (op === 'event_whenflagclicked') {
            fn = 'onFlag';
            comment = '当绿旗被点击';
        } else if (op === 'event_whenkeypressed') {
            keyIdx++;
            fn = `onKey_${keyIdx}`;
            comment = `当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`;
        } else if (op === 'event_whenbroadcastreceived') {
            msgIdx++;
            fn = `onBroadcast_${msgIdx}`;
            comment = `当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`;
        } else if (op === 'control_start_as_clone') {
            fn = 'onClone';
            comment = '当作为克隆体启动时';
        } else if (op === 'event_whenthisspriteclicked') {
            fn = 'onSpriteClicked';
            comment = '当角色被点击';
        } else {
            comment = `事件积木：${op}`;
        }
        out.push(`-- ${comment}`);
        out.push(`function ${cls}:${fn}()`);
        out.push(...luaBody(f.body, '    '));
        out.push('end');
        out.push('');
    });
    if (stray.length) {
        out.push('-- 没有帽子积木的散积木');
        out.push(`function ${cls}:stray()`);
        out.push(...luaBody(stray, '    '));
        out.push('end');
        out.push('');
    }
};

export const generateLua = project => {
    const sprites = project.filter(t => !t.isStage);
    const out = [];
    out.push('-- 由 FloorWarp Ztodo 自动生成 · Lua（LÖVE 2D）');
    out.push('-- 用法：安装 LÖVE 后，把本文件所在文件夹拖到 love.exe 上运行（文件须命名为 main.lua）。');
    out.push('-- 坐标：Scratch 舞台 480x360，原点在中心；绘制时已换算成屏幕坐标。');
    out.push('');
    out.push(LUA_RUNTIME);
    out.push('');
    if (!sprites.length) {
        out.push('-- 项目里没有可转换的角色');
    } else {
        sprites.forEach((t, i) => {
            const cls = `Sprite${i + 1}`;
            out.push(`-- ---------- 角色：${t.name} ----------`);
            out.push(`local ${cls} = setmetatable({}, {__index = FwSprite})`);
            if (!t.tree.length) {
                out.push(`function ${cls}.new(app)`);
                out.push(`    local self = FwSprite.new(app, ${luaString(t.name)})`);
                out.push(`    setmetatable(self, ${cls})`);
                out.push('    return self');
                out.push('end');
            } else {
                luaScriptPart(cls, t.tree, out);
            }
            out.push('');
        });
    }
    out.push('local app');
    out.push('');
    out.push('function love.load()');
    out.push('    app = FwApp.new()');
    sprites.forEach((t, i) => out.push(`    app:add(Sprite${i + 1}.new(app))`));
    out.push('    app:startAll()');
    out.push('end');
    out.push('');
    out.push('function love.update()');
    out.push('    app:update()');
    out.push('end');
    out.push('');
    out.push('function love.draw()');
    out.push('    love.graphics.clear(1, 1, 1)');
    out.push('    app:draw()');
    out.push('end');
    out.push('');
    out.push('function love.keypressed(key)');
    out.push('    app:keyPressed(key)');
    out.push('end');
    out.push('');
    out.push('function love.keyreleased(key)');
    out.push('    app:keyReleased(key)');
    out.push('end');
    return out.join('\n') + '\n';
};
