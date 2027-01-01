/**
 * dofloor / GFL：FloorWarp 的文本积木语言，给 Sonar 读写项目代码用。
 *
 * dofloor（中文）：一块积木写成一行的中文积木文字，和 Scratch 的中文积木一模一样，
 *   例如“当绿旗被点击”“移动 (10) 步”。
 * GFL（英文）：同一棵积木树的英文/opcode 写法，给习惯英文的模型或人看。
 *
 * 约定：
 *   - 输入值写在圆括号里：(10)、(你好)、((x 坐标) + (1))
 *   - 下拉选项写在方括号里：[左右翻转]、[分数]
 *   - 子栈用 { } 包起来，缩进两个空格
 *   - 如果…否则：  } 否则 {
 */

const TYPE_CODES = {
    num: 4,
    positive: 5,
    whole: 6,
    integer: 7,
    angle: 8,
    color: 9,
    text: 10
};

// 菜单型输入：对应的影子积木 opcode 和字段名
const MENU_INPUTS = {
    broadcast: {opcode: 'event_broadcast_menu', field: 'BROADCAST_OPTION'},
    costume: {opcode: 'looks_costume', field: 'COSTUME'},
    backdrop: {opcode: 'looks_backdrops', field: 'BACKDROP'},
    sound: {opcode: 'sound_sounds_menu', field: 'SOUND'},
    touching: {opcode: 'sensing_touchingobjectmenu', field: 'TOUCHINGOBJECTMENU'},
    distance: {opcode: 'sensing_distancetomenu', field: 'DISTANCETO'},
    clone: {opcode: 'control_create_clone_of_menu', field: 'CLONE_OPTION'},
    key: {opcode: 'sensing_keyoptions', field: 'KEY_OPTION'},
    towards: {opcode: 'motion_pointtowards_menu', field: 'TOWARDS'}
};

const VARIABLE_FIELDS = {VARIABLE: 'scalar', LIST: 'list', BROADCAST_OPTION: 'broadcast'};

/**
 * 积木说明书。kind: hat / stack / cblock / reporter / bool
 * inputs: 占位符 {NAME} 的类型；fields: 占位符 [NAME] 的默认值
 */
export const SPECS = [
    // ---- 事件 ----
    {op: 'event_whenflagclicked', kind: 'hat', zh: '当绿旗被点击'},
    {op: 'event_whenkeypressed', kind: 'hat', zh: '当按下 [KEY_OPTION] 键', fields: {KEY_OPTION: 'space'}},
    {op: 'event_whenthisspriteclicked', kind: 'hat', zh: '当角色被点击'},
    {op: 'event_whenstageclicked', kind: 'hat', zh: '当舞台被点击'},
    {op: 'event_whenbroadcastreceived', kind: 'hat', zh: '当接收到 [BROADCAST_OPTION]', fields: {BROADCAST_OPTION: '消息1'}},
    {op: 'event_whengreaterthan', kind: 'hat', zh: '当 [WHENGREATERTHANMENU] 大于 {VALUE}', inputs: {VALUE: 'text'}, fields: {WHENGREATERTHANMENU: 'timer'}},
    {op: 'event_whenbackdropswitchesto', kind: 'hat', zh: '当背景换成 [BACKDROP]', fields: {BACKDROP: '背景1'}},
    {op: 'event_broadcast', kind: 'stack', zh: '广播 {BROADCAST_INPUT}', inputs: {BROADCAST_INPUT: 'broadcast'}},
    {op: 'event_broadcastandwait', kind: 'stack', zh: '广播 {BROADCAST_INPUT} 并等待', inputs: {BROADCAST_INPUT: 'broadcast'}},
    // ---- 运动 ----
    {op: 'motion_movesteps', kind: 'stack', zh: '移动 {STEPS} 步', inputs: {STEPS: 'num'}},
    {op: 'motion_turnright', kind: 'stack', zh: '右转 {DEGREES} 度', inputs: {DEGREES: 'angle'}},
    {op: 'motion_turnleft', kind: 'stack', zh: '左转 {DEGREES} 度', inputs: {DEGREES: 'angle'}},
    {op: 'motion_gotoxy', kind: 'stack', zh: '移到 x: {X} y: {Y}', inputs: {X: 'num', Y: 'num'}},
    {op: 'motion_glidesecstoxy', kind: 'stack', zh: '在 {SECS} 秒内滑行到 x: {X} y: {Y}', inputs: {SECS: 'num', X: 'num', Y: 'num'}},
    {op: 'motion_changexby', kind: 'stack', zh: '将 x 坐标增加 {DX}', inputs: {DX: 'num'}},
    {op: 'motion_setx', kind: 'stack', zh: '将 x 坐标设为 {X}', inputs: {X: 'num'}},
    {op: 'motion_changeyby', kind: 'stack', zh: '将 y 坐标增加 {DY}', inputs: {DY: 'num'}},
    {op: 'motion_sety', kind: 'stack', zh: '将 y 坐标设为 {Y}', inputs: {Y: 'num'}},
    {op: 'motion_pointindirection', kind: 'stack', zh: '面向 {DIRECTION} 方向', inputs: {DIRECTION: 'angle'}},
    {op: 'motion_pointtowards', kind: 'stack', zh: '面向 {TOWARDS}', inputs: {TOWARDS: 'towards'}},
    {op: 'motion_ifonedgebounce', kind: 'stack', zh: '碰到边缘就反弹'},
    {op: 'motion_setrotationstyle', kind: 'stack', zh: '将旋转方式设为 [STYLE]', fields: {STYLE: 'left-right'}},
    {op: 'motion_xposition', kind: 'reporter', zh: 'x 坐标'},
    {op: 'motion_yposition', kind: 'reporter', zh: 'y 坐标'},
    {op: 'motion_direction', kind: 'reporter', zh: '方向'},
    // ---- 外观 ----
    {op: 'looks_say', kind: 'stack', zh: '说 {MESSAGE}', inputs: {MESSAGE: 'text'}},
    {op: 'looks_sayforsecs', kind: 'stack', zh: '说 {MESSAGE} {SECS} 秒', inputs: {MESSAGE: 'text', SECS: 'num'}},
    {op: 'looks_think', kind: 'stack', zh: '思考 {MESSAGE}', inputs: {MESSAGE: 'text'}},
    {op: 'looks_thinkforsecs', kind: 'stack', zh: '思考 {MESSAGE} {SECS} 秒', inputs: {MESSAGE: 'text', SECS: 'num'}},
    {op: 'looks_show', kind: 'stack', zh: '显示'},
    {op: 'looks_hide', kind: 'stack', zh: '隐藏'},
    {op: 'looks_switchcostumeto', kind: 'stack', zh: '换成 {COSTUME} 造型', inputs: {COSTUME: 'costume'}},
    {op: 'looks_nextcostume', kind: 'stack', zh: '下一个造型'},
    {op: 'looks_switchbackdropto', kind: 'stack', zh: '换成 {BACKDROP} 背景', inputs: {BACKDROP: 'backdrop'}},
    {op: 'looks_nextbackdrop', kind: 'stack', zh: '下一个背景'},
    {op: 'looks_changesizeby', kind: 'stack', zh: '将大小增加 {CHANGE}', inputs: {CHANGE: 'num'}},
    {op: 'looks_setsizeto', kind: 'stack', zh: '将大小设为 {SIZE}', inputs: {SIZE: 'num'}},
    {op: 'looks_changeeffectby', kind: 'stack', zh: '将 [EFFECT] 特效增加 {CHANGE}', inputs: {CHANGE: 'num'}, fields: {EFFECT: 'COLOR'}},
    {op: 'looks_seteffectto', kind: 'stack', zh: '将 [EFFECT] 特效设定为 {VALUE}', inputs: {VALUE: 'num'}, fields: {EFFECT: 'COLOR'}},
    {op: 'looks_cleargraphiceffects', kind: 'stack', zh: '清除图形特效'},
    {op: 'looks_gotofrontback', kind: 'stack', zh: '移到 [FRONT_BACK]', fields: {FRONT_BACK: 'front'}},
    {op: 'looks_goforwardbackwardlayers', kind: 'stack', zh: '[FORWARD_BACKWARD] {NUM} 层', inputs: {NUM: 'integer'}, fields: {FORWARD_BACKWARD: 'forward'}},
    {op: 'looks_size', kind: 'reporter', zh: '大小'},
    // ---- 声音 ----
    {op: 'sound_play', kind: 'stack', zh: '播放声音 {SOUND}', inputs: {SOUND: 'sound'}},
    {op: 'sound_playuntildone', kind: 'stack', zh: '播放声音 {SOUND} 等待播完', inputs: {SOUND: 'sound'}},
    {op: 'sound_stopallsounds', kind: 'stack', zh: '停止所有声音'},
    {op: 'sound_changevolumeby', kind: 'stack', zh: '将音量增加 {VOLUME}', inputs: {VOLUME: 'num'}},
    {op: 'sound_setvolumeto', kind: 'stack', zh: '将音量设为 {VOLUME}', inputs: {VOLUME: 'num'}},
    {op: 'sound_volume', kind: 'reporter', zh: '音量'},
    // ---- 控制 ----
    {op: 'control_wait', kind: 'stack', zh: '等待 {DURATION} 秒', inputs: {DURATION: 'num'}},
    {op: 'control_repeat', kind: 'cblock', zh: '重复执行 {TIMES} 次', inputs: {TIMES: 'whole'}},
    {op: 'control_forever', kind: 'cblock', zh: '永远重复'},
    {op: 'control_if', kind: 'cblock', zh: '如果 {CONDITION} 那么', inputs: {CONDITION: 'bool'}},
    {op: 'control_repeat_until', kind: 'cblock', zh: '重复执行直到 {CONDITION}', inputs: {CONDITION: 'bool'}},
    {op: 'control_wait_until', kind: 'stack', zh: '等待直到 {CONDITION}', inputs: {CONDITION: 'bool'}},
    {op: 'control_stop', kind: 'stack', zh: '停止 [STOP_OPTION]', fields: {STOP_OPTION: 'all'}},
    {op: 'control_create_clone_of', kind: 'stack', zh: '克隆 {CLONE_OPTION}', inputs: {CLONE_OPTION: 'clone'}},
    {op: 'control_start_as_clone', kind: 'hat', zh: '当作为克隆体启动时'},
    {op: 'control_delete_this_clone', kind: 'stack', zh: '删除此克隆体'},
    // ---- 侦测 ----
    {op: 'sensing_touchingobject', kind: 'bool', zh: '碰到 {TOUCHINGOBJECTMENU}?', inputs: {TOUCHINGOBJECTMENU: 'touching'}},
    {op: 'sensing_touchingcolor', kind: 'bool', zh: '碰到颜色 {COLOR}?', inputs: {COLOR: 'color'}},
    {op: 'sensing_coloristouchingcolor', kind: 'bool', zh: '颜色 {COLOR} 碰到 {COLOR2}?', inputs: {COLOR: 'color', COLOR2: 'color'}},
    {op: 'sensing_distanceto', kind: 'reporter', zh: '到 {DISTANCETO} 的距离', inputs: {DISTANCETO: 'distance'}},
    {op: 'sensing_askandwait', kind: 'stack', zh: '询问 {QUESTION} 并等待', inputs: {QUESTION: 'text'}},
    {op: 'sensing_answer', kind: 'reporter', zh: '回答'},
    {op: 'sensing_keypressed', kind: 'bool', zh: '按下 {KEY_OPTION} 键?', inputs: {KEY_OPTION: 'key'}},
    {op: 'sensing_mousedown', kind: 'bool', zh: '按下鼠标?'},
    {op: 'sensing_mousex', kind: 'reporter', zh: '鼠标的 x 坐标'},
    {op: 'sensing_mousey', kind: 'reporter', zh: '鼠标的 y 坐标'},
    {op: 'sensing_timer', kind: 'reporter', zh: '计时器'},
    {op: 'sensing_resettimer', kind: 'stack', zh: '计时器归零'},
    {op: 'sensing_dayssince2000', kind: 'reporter', zh: '2000 年至今的天数'},
    {op: 'sensing_username', kind: 'reporter', zh: '用户名'},
    {op: 'sensing_setdragmode', kind: 'stack', zh: '将拖动模式设为 [DRAG_MODE]', fields: {DRAG_MODE: 'draggable'}},
    {op: 'sensing_current', kind: 'reporter', zh: '当前时间的 [CURRENTMENU]', fields: {CURRENTMENU: 'YEAR'}},
    // ---- 运算 ----
    {op: 'operator_add', kind: 'reporter', zh: '{NUM1} + {NUM2}', inputs: {NUM1: 'num', NUM2: 'num'}},
    {op: 'operator_subtract', kind: 'reporter', zh: '{NUM1} - {NUM2}', inputs: {NUM1: 'num', NUM2: 'num'}},
    {op: 'operator_multiply', kind: 'reporter', zh: '{NUM1} * {NUM2}', inputs: {NUM1: 'num', NUM2: 'num'}},
    {op: 'operator_divide', kind: 'reporter', zh: '{NUM1} / {NUM2}', inputs: {NUM1: 'num', NUM2: 'num'}},
    {op: 'operator_mod', kind: 'reporter', zh: '{NUM1} 除以 {NUM2} 的余数', inputs: {NUM1: 'num', NUM2: 'num'}},
    {op: 'operator_round', kind: 'reporter', zh: '四舍五入 {NUM}', inputs: {NUM: 'num'}},
    {op: 'operator_random', kind: 'reporter', zh: '在 {FROM} 到 {TO} 之间取随机数', inputs: {FROM: 'num', TO: 'num'}},
    {op: 'operator_mathop', kind: 'reporter', zh: '[OPERATOR] {NUM}', inputs: {NUM: 'num'}, fields: {OPERATOR: 'abs'}},
    {op: 'operator_gt', kind: 'bool', zh: '{OPERAND1} > {OPERAND2}', inputs: {OPERAND1: 'text', OPERAND2: 'text'}},
    {op: 'operator_lt', kind: 'bool', zh: '{OPERAND1} < {OPERAND2}', inputs: {OPERAND1: 'text', OPERAND2: 'text'}},
    {op: 'operator_equals', kind: 'bool', zh: '{OPERAND1} = {OPERAND2}', inputs: {OPERAND1: 'text', OPERAND2: 'text'}},
    {op: 'operator_and', kind: 'bool', zh: '{OPERAND1} 与 {OPERAND2}', inputs: {OPERAND1: 'bool', OPERAND2: 'bool'}},
    {op: 'operator_or', kind: 'bool', zh: '{OPERAND1} 或 {OPERAND2}', inputs: {OPERAND1: 'bool', OPERAND2: 'bool'}},
    {op: 'operator_not', kind: 'bool', zh: '不成立 {OPERAND}', inputs: {OPERAND: 'bool'}},
    {op: 'operator_join', kind: 'reporter', zh: '连接 {STRING1} {STRING2}', inputs: {STRING1: 'text', STRING2: 'text'}},
    {op: 'operator_letter_of', kind: 'reporter', zh: '{STRING} 的第 {LETTER} 个字符', inputs: {LETTER: 'num', STRING: 'text'}},
    {op: 'operator_length', kind: 'reporter', zh: '{STRING} 的长度', inputs: {STRING: 'text'}},
    {op: 'operator_contains', kind: 'bool', zh: '{STRING1} 包含 {STRING2}?', inputs: {STRING1: 'text', STRING2: 'text'}},
    // ---- 变量与列表 ----
    {op: 'data_variable', kind: 'reporter', zh: '变量 [VARIABLE]', fields: {VARIABLE: '我的变量'}},
    {op: 'data_setvariableto', kind: 'stack', zh: '将 [VARIABLE] 设为 {VALUE}', inputs: {VALUE: 'text'}, fields: {VARIABLE: '我的变量'}},
    {op: 'data_changevariableby', kind: 'stack', zh: '将 [VARIABLE] 增加 {VALUE}', inputs: {VALUE: 'num'}, fields: {VARIABLE: '我的变量'}},
    {op: 'data_showvariable', kind: 'stack', zh: '显示变量 [VARIABLE]', fields: {VARIABLE: '我的变量'}},
    {op: 'data_hidevariable', kind: 'stack', zh: '隐藏变量 [VARIABLE]', fields: {VARIABLE: '我的变量'}},
    {op: 'data_listcontents', kind: 'reporter', zh: '列表 [LIST]', fields: {LIST: '我的列表'}},
    {op: 'data_addtolist', kind: 'stack', zh: '将 {ITEM} 加入 [LIST]', inputs: {ITEM: 'text'}, fields: {LIST: '我的列表'}},
    {op: 'data_deleteoflist', kind: 'stack', zh: '删除 [LIST] 的第 {INDEX} 项', inputs: {INDEX: 'integer'}, fields: {LIST: '我的列表'}},
    {op: 'data_deletealloflist', kind: 'stack', zh: '删除 [LIST] 的全部项目', fields: {LIST: '我的列表'}},
    {op: 'data_insertatlist', kind: 'stack', zh: '在 [LIST] 的第 {INDEX} 项前插入 {ITEM}', inputs: {INDEX: 'integer', ITEM: 'text'}, fields: {LIST: '我的列表'}},
    {op: 'data_replaceitemoflist', kind: 'stack', zh: '将 [LIST] 的第 {INDEX} 项替换为 {ITEM}', inputs: {INDEX: 'integer', ITEM: 'text'}, fields: {LIST: '我的列表'}},
    {op: 'data_itemoflist', kind: 'reporter', zh: '[LIST] 的第 {INDEX} 项', inputs: {INDEX: 'integer'}, fields: {LIST: '我的列表'}},
    {op: 'data_itemnumoflist', kind: 'reporter', zh: '[LIST] 中第一个 {ITEM} 的编号', inputs: {ITEM: 'text'}, fields: {LIST: '我的列表'}},
    {op: 'data_lengthoflist', kind: 'reporter', zh: '[LIST] 的项目数', fields: {LIST: '我的列表'}},
    {op: 'data_listcontainsitem', kind: 'bool', zh: '[LIST] 包含 {ITEM}?', inputs: {ITEM: 'text'}, fields: {LIST: '我的列表'}},
    {op: 'data_showlist', kind: 'stack', zh: '显示列表 [LIST]', fields: {LIST: '我的列表'}},
    {op: 'data_hidelist', kind: 'stack', zh: '隐藏列表 [LIST]', fields: {LIST: '我的列表'}}
];

const SPEC_BY_OP = {};
SPECS.forEach(spec => {
    SPEC_BY_OP[spec.op] = spec;
});

const TEMPLATE_TOKEN = /\{([A-Z0-9_]+)\}|\[([A-Z0-9_]+)\]/g;

const tokenize = tpl => {
    const parts = [];
    let last = 0;
    let m;
    TEMPLATE_TOKEN.lastIndex = 0;
    while ((m = TEMPLATE_TOKEN.exec(tpl))) {
        if (m.index > last) parts.push({lit: tpl.slice(last, m.index)});
        if (m[1]) parts.push({input: m[1]});
        else parts.push({field: m[2]});
        last = m.index + m[0].length;
    }
    if (last < tpl.length) parts.push({lit: tpl.slice(last)});
    return parts;
};

/* ------------------------------------------------------------------ */
/* 读：积木 → dofloor 文本                                              */
/* ------------------------------------------------------------------ */

const literalFromShadow = block => {
    if (!block) return '';
    const f = block.fields || {};
    const pick = name => (f[name] ? String(f[name].value) : '');
    switch (block.opcode) {
    case 'math_number':
    case 'math_positive_number':
    case 'math_whole_number':
    case 'math_integer':
    case 'math_angle':
        return pick('NUM');
    case 'text':
        return pick('TEXT');
    case 'colour_picker':
        return pick('COLOUR');
    case 'event_broadcast_menu':
        return pick('BROADCAST_OPTION');
    case 'looks_costume':
        return pick('COSTUME');
    case 'looks_backdrops':
        return pick('BACKDROP');
    case 'sound_sounds_menu':
        return pick('SOUND');
    case 'sensing_touchingobjectmenu':
        return pick('TOUCHINGOBJECTMENU');
    case 'sensing_distancetomenu':
        return pick('DISTANCETO');
    case 'control_create_clone_of_menu':
        return pick('CLONE_OPTION');
    case 'sensing_keyoptions':
        return pick('KEY_OPTION');
    case 'motion_pointtowards_menu':
        return pick('TOWARDS');
    default:
        return '';
    }
};

const nodeFromBlock = (container, blockId) => {
    const block = container.getBlock(blockId);
    if (!block) return {kind: 'lit', text: ''};
    const spec = SPEC_BY_OP[block.opcode];
    if (!spec) {
        return {kind: 'unknown', opcode: block.opcode};
    }
    const inputs = {};
    Object.keys(spec.inputs || {}).forEach(name => {
        const slot = block.inputs[name];
        if (!slot) return;
        const inner = slot.block || slot.shadow;
        if (!inner) return;
        const innerBlock = container.getBlock(inner);
        if (!innerBlock) return;
        if (innerBlock.shadow) {
            inputs[name] = {kind: 'lit', text: literalFromShadow(innerBlock)};
        } else {
            inputs[name] = nodeFromBlock(container, inner);
        }
    });
    const fields = {};
    Object.keys(block.fields || {}).forEach(name => {
        fields[name] = String(block.fields[name].value);
    });
    const node = {kind: spec.kind, op: spec.op, inputs, fields};
    if (spec.kind === 'cblock') {
        const sub = slotId => {
            const s = block.inputs[slotId];
            return s && s.block ? blockIdToChain(container, s.block) : [];
        };
        node.sub = sub('SUBSTACK');
        node.sub2 = sub('SUBSTACK2');
    }
    return node;
};

const blockIdToChain = (container, firstId) => {
    const out = [];
    let id = firstId;
    let guard = 0;
    while (id && guard < 5000) {
        const b = container.getBlock(id);
        if (!b) break; // 脚本列表里残留的已删除积木 id，直接跳过
        out.push(nodeFromBlock(container, id));
        id = b.next;
        guard++;
    }
    return out;
};

const renderNode = node => {
    if (!node) return '';
    if (node.kind === 'lit') return `(${node.text})`;
    if (node.kind === 'unknown') return `(⟦未知积木 ${node.opcode}⟧)`;
    const spec = SPEC_BY_OP[node.op];
    if (!spec) return `(⟦未知积木 ${node.op}⟧)`;
    const parts = tokenize(spec.zh);
    let text = '';
    parts.forEach(p => {
        if (p.lit !== undefined) {
            text += p.lit;
        } else if (p.input !== undefined) {
            const child = node.inputs && node.inputs[p.input];
            if (MENU_INPUTS[spec.inputs[p.input]]) {
                // 菜单型输入写成 [菜单项]，和 Scratch 界面一致
                const raw = child ? (child.kind === 'lit' ? child.text : renderNode(child)) : '';
                text += `[${raw.replace(/^\((.*)\)$/, '$1')}]`;
            } else {
                text += child ? renderNode(child) : '()';
            }
        } else {
            const v = node.fields && node.fields[p.field] !== undefined ? node.fields[p.field] : (spec.fields || {})[p.field];
            text += `[${v === undefined ? '' : v}]`;
        }
    });
    if (spec.kind === 'reporter' || spec.kind === 'bool') return `(${text})`;
    return text;
};

const renderChain = (list, indent, lines) => {
    (list || []).forEach(node => {
        if (!node) return;
        if (node.kind === 'cblock') {
            lines.push(`${indent}${renderNode(node)} {`);
            renderChain(node.sub, `${indent}  `, lines);
            if (node.sub2 && node.sub2.length) {
                lines.push(`${indent}} 否则 {`);
                renderChain(node.sub2, `${indent}  `, lines);
            }
            lines.push(`${indent}}`);
        } else {
            lines.push(`${indent}${renderNode(node)}`);
        }
    });
};

/** 把一个角色的脚本读成 dofloor 文本 */
export const targetToDofloor = target => {
    if (!target || !target.blocks) return '';
    const container = target.blocks;
    const scripts = (container.getScripts ? container.getScripts() : [])
        .filter(id => Boolean(container.getBlock && container.getBlock(id)));
    if (!scripts.length) return '';
    const lines = [];
    scripts.forEach(id => {
        renderChain(blockIdToChain(container, id), '', lines);
        lines.push('');
    });
    return lines.join('\n').replace(/\n+$/, '');
};

/* ------------------------------------------------------------------ */
/* 写：dofloor 文本 → 积木                                              */
/* ------------------------------------------------------------------ */

const quote = s => `第 ${s} 行`;

const findMatchingParen = (text, start) => {
    let depth = 0;
    for (let i = start; i < text.length; i++) {
        if (text[i] === '(') depth++;
        else if (text[i] === ')') {
            depth--;
            if (depth === 0) return i;
        }
    }
    return -1;
};

const findMatchingBracket = (text, start) => {
    const end = text.indexOf(']', start + 1);
    return end;
};

/** 按模板去匹配一段文字，返回 {inputs: {NAME: rawString}, fields: {NAME: string}} 或 null */
const matchTemplate = (tpl, text) => {
    const parts = tokenize(tpl);
    const inputs = {};
    const fields = {};
    let i = 0;
    const skipWs = () => {
        while (i < text.length && /\s/.test(text[i])) i++;
    };
    for (let k = 0; k < parts.length; k++) {
        const p = parts[k];
        if (p.lit !== undefined) {
            const lit = p.lit.trim();
            skipWs();
            if (lit) {
                if (text.substr(i, lit.length) !== lit) return null;
                i += lit.length;
            }
        } else if (p.input !== undefined) {
            skipWs();
            // 普通输入写 (...) 里；下拉菜单型输入写 [...] 里，两种都收
            if (text[i] === '(') {
                const end = findMatchingParen(text, i);
                if (end < 0) return null;
                inputs[p.input] = text.slice(i + 1, end).trim();
                i = end + 1;
            } else if (text[i] === '[') {
                const end = findMatchingBracket(text, i);
                if (end < 0) return null;
                inputs[p.input] = text.slice(i + 1, end).trim();
                i = end + 1;
            } else {
                return null;
            }
        } else {
            skipWs();
            if (text[i] !== '[') return null;
            const end = findMatchingBracket(text, i);
            if (end < 0) return null;
            fields[p.field] = text.slice(i + 1, end).trim();
            i = end + 1;
        }
    }
    skipWs();
    if (i < text.length) return null;
    return {inputs, fields};
};

/** 解析一个输入槽的值（raw 是括号里的内容） */
const parseValue = (raw, expectedType, depth = 0) => {
    if (depth > 40) throw new Error('表达式嵌套太深');
    const s = String(raw).trim();
    if (MENU_INPUTS[expectedType]) return {kind: 'lit', text: s};
    if (expectedType === 'bool') {
        const node = parseBlockExpr(s, 'bool', depth);
        if (node) return node;
        throw new Error(`这里需要一个条件积木，但读到的“${s}”不是认识的积木或判断`);
    }
    const reporter = parseBlockExpr(s, 'reporter', depth);
    if (reporter) return reporter;
    return {kind: 'lit', text: s};
};

const parseBlockExpr = (text, kindWanted, depth) => {
    const specs = SPECS.filter(s => s.kind === kindWanted);
    for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];
        const m = matchTemplate(spec.zh, text);
        if (!m) continue;
        const node = {kind: spec.kind, op: spec.op, inputs: {}, fields: {}};
        let ok = true;
        Object.keys(spec.inputs || {}).forEach(name => {
            if (m.inputs[name] === undefined) {
                ok = false;
                return;
            }
            try {
                node.inputs[name] = parseValue(m.inputs[name], spec.inputs[name], depth + 1);
            } catch (e) {
                ok = false;
            }
        });
        if (!ok) continue;
        Object.keys(spec.fields || {}).forEach(name => {
            node.fields[name] = m.fields[name] !== undefined ? m.fields[name] : spec.fields[name];
        });
        return node;
    }
    return null;
};

const parseCommand = (line, lineNo) => {
    const specs = SPECS.filter(s => s.kind === 'hat' || s.kind === 'stack' || s.kind === 'cblock');
    for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];
        const m = matchTemplate(spec.zh, line);
        if (!m) continue;
        const node = {kind: spec.kind, op: spec.op, inputs: {}, fields: {}, lineNo};
        let ok = true;
        let reason = '';
        Object.keys(spec.inputs || {}).forEach(name => {
            if (m.inputs[name] === undefined) {
                ok = false;
                return;
            }
            try {
                node.inputs[name] = parseValue(m.inputs[name], spec.inputs[name], 0);
            } catch (e) {
                ok = false;
                reason = e.message;
            }
        });
        if (!ok) {
            throw new Error(`${quote(lineNo)}「${line}」的参数读不出来${reason ? `：${reason}` : ''}`);
        }
        Object.keys(spec.fields || {}).forEach(name => {
            node.fields[name] = m.fields[name] !== undefined ? m.fields[name] : spec.fields[name];
        });
        return node;
    }
    throw new Error(`${quote(lineNo)}认不出来：「${line}」——请对照 dofloor 积木写法，一块积木一行`);
};

/** 把 dofloor 文本解析成脚本树（出错时抛出带行号的错误） */
export const parseDofloor = text => {
    const rawLines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    const root = [];
    const frames = [];
    let current = root;
    rawLines.forEach((raw, idx) => {
        const lineNo = idx + 1;
        const line = raw.trim();
        if (!line) {
            // 顶层空行 = 脚本之间的分隔
            if (!frames.length) root.push({kind: 'sep'});
            return;
        }
        if (line === '}') {
            const frame = frames.pop();
            if (!frame) throw new Error(`${quote(lineNo)}多了一个 }`);
            current = frame.list;
            return;
        }
        if (line === '} 否则 {' || line === '}否则{') {
            const frame = frames[frames.length - 1];
            if (!frame || !frame.node || frame.node.op !== 'control_if') {
                throw new Error(`${quote(lineNo)} 否则 只能接在 如果…那么 后面`);
            }
            frame.node.hasElse = true;
            frame.node.sub2 = [];
            current = frame.node.sub2;
            return;
        }
        let header = line;
        let opens = false;
        if (header.endsWith('{')) {
            header = header.slice(0, -1).trim();
            opens = true;
        }
        const node = parseCommand(header, lineNo);
        if (node.kind === 'cblock' && !opens) {
            throw new Error(`${quote(lineNo)}「${line}」是带子栈的积木，行尾要加 {`);
        }
        if (node.kind !== 'cblock' && opens) {
            throw new Error(`${quote(lineNo)}「${line}」不是带子栈的积木，不能加 {`);
        }
        if (node.kind === 'cblock') {
            node.sub = [];
        }
        current.push(node);
        if (node.kind === 'cblock') {
            frames.push({node, list: current});
            current = node.sub;
        }
    });
    if (frames.length) throw new Error('有 { 没有关上，检查一下是不是少了 }');
    // 顶层分组：空行分段；帽子积木另开一段新脚本；同段里一般的积木接在上一块下面
    const scripts = [];
    let currentScript = null;
    root.forEach(node => {
        if (node.kind === 'sep') {
            currentScript = null;
            return;
        }
        if (node.kind === 'hat' || !currentScript) {
            currentScript = [node];
            scripts.push(currentScript);
        } else {
            currentScript.push(node);
        }
    });
    return scripts;
};

/* ------------------------------------------------------------------ */
/* 写入 vm：把脚本树写成 sb3 积木结构                                   */
/* ------------------------------------------------------------------ */

let idSeed = 0;
const newId = () => {
    idSeed++;
    return `fwdf${Date.now().toString(36)}${idSeed.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
};

const TYPE_FALLBACK = {
    num: [4, '0'],
    positive: [5, '1'],
    whole: [6, '10'],
    integer: [7, '1'],
    angle: [8, '90'],
    color: [9, '#ffffff'],
    text: [10, '']
};

/** 把脚本树写成 sb3 的 blocks 结构（和 project.json 里的 blocks 同格式） */
export const serializeTree = (target, tree) => {
    const blocks = {};
    let topCount = 0;

    const lookupVar = (name, kind) => {
        if (kind === 'list') return target.lookupOrCreateList(newId(), name);
        if (kind === 'broadcast') return null;
        return target.lookupOrCreateVariable(newId(), name);
    };

    const addShadowMenu = (opcode, field, value, parentId) => {
        const menuId = newId();
        const fieldArr = [String(value), field === 'BROADCAST_OPTION' ? '' : null];
        blocks[menuId] = {
            opcode,
            next: null,
            parent: parentId,
            inputs: {},
            fields: {[field]: fieldArr},
            shadow: true,
            topLevel: false
        };
        return menuId;
    };

    // 返回这一串积木的最后一个积木 id（next 指针串好的）
    const emitChain = (list, parentId) => {
        let firstId = null;
        let prevId = null;
        (list || []).forEach((node, index) => {
            const id = emitNode(node, index === 0 ? parentId : prevId);
            if (prevId) blocks[prevId].next = id;
            else firstId = id;
            prevId = id;
        });
        return {firstId, lastId: prevId};
    };

    const emitNode = (node, parentId) => {
        const spec = SPEC_BY_OP[node.op];
        const id = newId();
        const block = {
            opcode: node.op,
            next: null,
            parent: parentId || null,
            inputs: {},
            fields: {},
            shadow: false,
            topLevel: !parentId
        };
        if (block.topLevel) {
            block.x = 60;
            block.y = 40 + (topCount++) * 80;
        }
        blocks[id] = block;

        Object.keys(spec.fields || {}).forEach(name => {
            const raw = node.fields && node.fields[name] !== undefined ? node.fields[name] : spec.fields[name];
            const kind = VARIABLE_FIELDS[name];
            if (kind) {
                const v = lookupVar(String(raw), kind);
                block.fields[name] = [String(raw), v ? v.id : ''];
            } else {
                block.fields[name] = [String(raw), null];
            }
        });

        Object.keys(spec.inputs || {}).forEach(name => {
            const type = spec.inputs[name];
            const child = node.inputs && node.inputs[name];
            if (type === 'bool') {
                if (!child || child.kind === 'lit') return;
                block.inputs[name] = [2, emitNode(child, id)];
                return;
            }
            const menu = MENU_INPUTS[type];
            if (menu) {
                const value = child ? (child.kind === 'lit' ? child.text : renderNode(child)) : '';
                block.inputs[name] = [1, addShadowMenu(menu.opcode, menu.field, value, id)];
                return;
            }
            const code = TYPE_CODES[type] || 4;
            if (child && child.kind !== 'lit') {
                const childId = emitNode(child, id);
                const fallback = TYPE_FALLBACK[type] || [10, ''];
                block.inputs[name] = [3, childId, [code, fallback[1]]];
                return;
            }
            const text = child ? String(child.text) : '';
            const numeric = type === 'num' || type === 'angle' || type === 'whole' || type === 'integer' ||
                type === 'positive' || type === 'color';
            if (numeric && text !== '' && !Number.isFinite(Number(text))) {
                // 数字槽里塞了文字：按文本存，运行时 Scratch 会自己处理
                block.inputs[name] = [1, [10, text]];
            } else if (numeric) {
                block.inputs[name] = [1, [code, text === '' ? '0' : text]];
            } else {
                block.inputs[name] = [1, [code, text]];
            }
        });

        if (spec.kind === 'cblock') {
            const sub = emitChain(node.sub, id);
            if (sub.firstId) block.inputs.SUBSTACK = [2, sub.firstId];
            if (node.hasElse) {
                const sub2 = emitChain(node.sub2, id);
                if (sub2.firstId) block.inputs.SUBSTACK2 = [2, sub2.firstId];
            }
        }
        return id;
    };

    tree.forEach(chain => {
        emitChain(chain, null);
    });

    return blocks;
};

const deserializeBlocks = sb3Blocks => {
    // 延迟 require，避免网页版/测试环境加载顺序问题
    // eslint-disable-next-line global-require
    const sb3 = require('scratch-vm/src/serialization/sb3');
    const copy = JSON.parse(JSON.stringify(sb3Blocks));
    return sb3.deserializeBlocks(copy);
};

/**
 * 把 dofloor 文本写进一个角色（替换它现有的全部积木）。
 * 出错时不改任何东西，抛出带行号的错误。
 */
export const applyDofloor = (vm, targetId, text) => {
    const tree = parseDofloor(text);
    const target = vm.runtime.getTargetById(targetId);
    if (!target) throw new Error('找不到这个角色');
    // 积木工作区只显示当前编辑角色：改别的角色时顺手切过去，好让积木区马上刷新
    if (vm.editingTarget && vm.editingTarget.id !== target.id && typeof vm.setEditingTarget === 'function') {
        vm.setEditingTarget(target.id);
    }
    const refresh = () => {
        target.blocks.resetCache();
        if (typeof vm.emitWorkspaceUpdate === 'function') vm.emitWorkspaceUpdate();
        if (vm.runtime && typeof vm.runtime.emitProjectChanged === 'function') vm.runtime.emitProjectChanged();
    };
    if (!tree.length) {
        target.blocks.deleteAllBlocks();
        refresh();
        return {scripts: 0};
    }
    const blocks = serializeTree(target, tree);
    const internal = deserializeBlocks(blocks);
    target.blocks.deleteAllBlocks();
    Object.keys(internal).forEach(id => {
        const b = internal[id];
        if (!b || !b.opcode) return;
        const obj = {
            id: b.id || id,
            opcode: b.opcode,
            inputs: b.inputs || {},
            fields: b.fields || {},
            next: b.next || null,
            parent: b.parent || null,
            shadow: Boolean(b.shadow),
            topLevel: Boolean(b.topLevel),
            x: b.x,
            y: b.y
        };
        target.blocks.createBlock(obj);
    });
    refresh();
    return {scripts: tree.length};
};

/* ------------------------------------------------------------------ */
/* 读整个项目给 Sonar 看                                               */
/* ------------------------------------------------------------------ */

export const describeProject = (vm, options = {}) => {
    const maxChars = options.maxChars || 14000;
    const stage = vm.runtime.getTargetForStage();
    const targets = vm.runtime.targets.filter(t => !t.isOriginal || true);
    const out = [];
    out.push('# FloorWarp / Scratch 项目 dofloor 代码');
    out.push('');
    targets.forEach(t => {
        const isStage = t.isStage;
        const name = t.sprite ? t.sprite.name : (isStage ? '舞台' : '角色');
        const header = `## ${isStage ? '舞台' : '角色'}：${name} (targetId: ${t.id})`;
        const vars = Object.keys(t.variables).map(k => {
            const v = t.variables[k];
            if (v.type === '') return `- 变量 [${v.name}] = ${JSON.stringify(v.value)}`;
            if (v.type === 'list') return `- 列表 [${v.name}] = ${JSON.stringify(v.value)}`;
            return `- 广播 [${v.name}]`;
        });
        const code = targetToDofloor(t);
        out.push(header);
        if (vars.length) out.push(vars.join('\n'));
        if (code) out.push('脚本：\n' + code);
        else out.push('（还没有脚本）');
        out.push('');
        void stage;
    });
    let text = out.join('\n');
    if (text.length > maxChars) {
        text = text.slice(0, maxChars) + `\n\n…（内容太长，后面 ${text.length - maxChars} 个字符省略了）`;
    }
    return text;
};

export const DOFLOOR_HELP = 'dofloor 写法：一块积木一行；输入写在圆括号里 (10)、(你好)；下拉选项写在方括号里 [space]、[分数]；带子栈的积木行尾加 {，结束时写 }；如果…否则：写「如果 (条件) 那么 { ... } 否则 { ... }」；帽子积木自己就是一段新脚本的开头，同一段脚本的积木连续写，段与段之间空一行。';

/* ------------------------------------------------------------------ */
/* GFL：同一套说明书，换成英文/opcode 写法                              */
/* ------------------------------------------------------------------ */

const gflTpl = spec => {
    const parts = tokenize(spec.zh);
    let t = spec.op;
    parts.forEach(p => {
        if (p.input !== undefined) t += ` {${p.input}}`;
        else if (p.field !== undefined) t += ` [${p.field}]`;
    });
    return t;
};

const renderNodeGfl = node => {
    if (!node) return '';
    if (node.kind === 'lit') return `(${node.text})`;
    if (node.kind === 'unknown') return `(⟦unknown ${node.opcode}⟧)`;
    const spec = SPEC_BY_OP[node.op];
    if (!spec) return `(⟦unknown ${node.op}⟧)`;
    const parts = tokenize(spec.zh);
    let text = spec.op;
    parts.forEach(p => {
        if (p.input !== undefined) {
            const child = node.inputs && node.inputs[p.input];
            text += ` ${p.input}=${child ? renderNodeGfl(child) : '()'}`;
        } else if (p.field !== undefined) {
            const v = node.fields && node.fields[p.field] !== undefined ? node.fields[p.field] : (spec.fields || {})[p.field];
            text += ` ${p.field}=[${v === undefined ? '' : v}]`;
        }
    });
    return text;
};

const GFL_KIND = {
    hat: 'on',
    stack: 'do',
    cblock: 'with',
    reporter: 'expr',
    bool: 'test'
};

const renderChainGfl = (list, indent, lines) => {
    (list || []).forEach(node => {
        if (!node) return;
        if (node.kind === 'cblock') {
            lines.push(`${indent}${GFL_KIND.cblock} ${renderNodeGfl(node)} {`);
            renderChainGfl(node.sub, `${indent}  `, lines);
            if (node.hasElse && node.sub2 && node.sub2.length) {
                lines.push(`${indent}} else {`);
                renderChainGfl(node.sub2, `${indent}  `, lines);
            }
            lines.push(`${indent}}`);
        } else {
            const kind = GFL_KIND[node.kind] || 'do';
            lines.push(`${indent}${kind} ${renderNodeGfl(node)}`);
        }
    });
};

/** 把一个角色的脚本读成 GFL 文本（英文 opcode 写法） */
export const targetToGfl = target => {
    if (!target || !target.blocks) return '';
    const container = target.blocks;
    const scripts = (container.getScripts ? container.getScripts() : [])
        .filter(id => Boolean(container.getBlock && container.getBlock(id)));
    if (!scripts.length) return '';
    const lines = [];
    scripts.forEach(id => {
        renderChainGfl(blockIdToChain(container, id), '', lines);
        lines.push('');
    });
    return lines.join('\n').replace(/\n+$/, '');
};

export const SPEC_COUNT = SPECS.length;

/**
 * 读取工作区里单独一块积木，生成 dofloor 与 GFL 文本（含它的子栈）。
 * 与 VM 的 blockId 对应；找不到时返回 null。
 */
export const inspectBlock = (vm, blockId) => {
    if (!vm || !blockId) return null;
    const id = String(blockId);
    const targets = (vm.runtime && vm.runtime.targets) || [];
    for (const target of targets) {
        if (!target || !target.blocks) continue;
        const block = target.blocks.getBlock ? target.blocks.getBlock(id) : null;
        if (!block) continue;
        const node = nodeFromBlock(target.blocks, id);
        if (!node) continue;
        const lines = [];
        renderChain([node], '', lines);
        const gflLines = [];
        renderChainGfl([node], '', gflLines);
        return {
            blockId: id,
            opcode: block.opcode,
            targetId: target.id,
            targetName: target.isStage ? '舞台' : (target.sprite ? target.sprite.name : '角色'),
            isStage: Boolean(target.isStage),
            text: lines.join('\n'),
            gfl: gflLines.join('\n'),
            node
        };
    }
    return null;
};
