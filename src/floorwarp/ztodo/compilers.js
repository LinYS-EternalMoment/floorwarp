/**
 * Ztodo：把 FloorWarp（Scratch）积木编译成其他文本编程语言。
 * 不是机器码，而是看得懂、改得动的源码：
 *   - GDScript（Godot 4）/ pygame（Python 3）/ Unreal（C++ 骨架）
 *   - JavaScript（HTML5 Canvas 单页）/ Lua（LÖVE 2D）
 *   - dofloor（FloorWarp 中文积木文本）/ GFL（FloorWarp 英文积木文本）
 * 积木先经 Sonar 的 dofloor 文本（dofloor.js）还原成脚本树，再按语言生成。
 */
import {SPECS, parseDofloor, targetToDofloor, targetToGfl} from '../sonar/dofloor.js';
import {generateJavascript} from './compilers-js.js';
import {generateLua} from './compilers-lua.js';
import {generateDofloor, generateGfl} from './compilers-text.js';

const SPEC_BY_OP = {};
SPECS.forEach(s => {
    SPEC_BY_OP[s.op] = s;
});

export const ZTODO_LANGUAGES = [
    {
        id: 'dofloor',
        name: 'dofloor',
        sub: 'FloorWarp 中文文本',
        file: 'floorwarp_project.dofloor',
        hint: 'FloorWarp 专属的中文积木文本，和积木写法一一对应，可直接交给 Sonar 读改后再写回积木'
    },
    {
        id: 'gfl',
        name: 'GFL',
        sub: 'godotfloorlarfe',
        file: 'floorwarp_project.gfl',
        hint: 'FloorWarp 专属的英文积木文本（Godot FloorWarp Language），写法与 dofloor 一一对应'
    },
    {
        id: 'gdscript',
        name: 'GDScript',
        sub: 'Godot 4',
        file: 'floorwarp_project.gd',
        hint: '新建 Node2D 场景，把脚本挂到根节点直接运行'
    },
    {
        id: 'pygame',
        name: 'pygame',
        sub: 'Python 3',
        file: 'floorwarp_project.py',
        hint: 'pip install pygame 后运行 python floorwarp_project.py'
    },
    {
        id: 'unreal',
        name: 'Unreal',
        sub: 'C++ 骨架',
        file: 'FloorWarpGenerated.h',
        hint: '放进 UE5 工程 Source 目录当骨架，按注释补资产与计时器'
    },
    {
        id: 'javascript',
        name: 'JavaScript',
        sub: 'HTML5 Canvas',
        file: 'floorwarp_project.html',
        hint: '保存后双击用浏览器打开即可运行，不需要安装任何环境'
    },
    {
        id: 'lua',
        name: 'Lua',
        sub: 'LÖVE 2D',
        file: 'main.lua',
        hint: '安装 LÖVE 后把所在文件夹拖到 love.exe 上运行'
    }
];

const NUM_TYPES = ['num', 'whole', 'integer', 'positive', 'angle'];
const isNumType = type => NUM_TYPES.indexOf(type) !== -1;
const isNumeric = text => {
    const t = String(text).trim();
    return t !== '' && Number.isFinite(Number(t));
};
const numOr = (text, fallback) => (isNumeric(text) ? String(Number(text)) : String(fallback));

/** 角色名 → ASCII 标识符（GDScript / C++ 用不了中文类名） */
const asciiIdent = (name, fallback) => {
    const cleaned = String(name || '').replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
    if (!cleaned || /^_+$/.test(cleaned) || /^\d/.test(cleaned)) return fallback;
    return cleaned;
};

const collectTargets = vm => {
    const list = [];
    (vm.runtime.targets || []).filter(t => t.isOriginal).forEach(t => {
        const name = t.isStage ? '舞台' : (t.sprite ? t.sprite.name : '角色');
        let code = '';
        let gfl = '';
        let tree = [];
        try {
            code = targetToDofloor(t);
            gfl = targetToGfl(t);
            if (code.trim()) tree = parseDofloor(code);
        } catch (e) {
            tree = [];
        }
        list.push({id: t.id, name, isStage: t.isStage, code, gfl, tree});
    });
    return list;
};

export const collectProject = collectTargets;

const fieldOf = (node, name) => {
    const spec = SPEC_BY_OP[node.op] || {};
    if (node.fields && node.fields[name] !== undefined) return node.fields[name];
    return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};

/* ------------------------------------------------------------------ */
/* GDScript（Godot 4）                                                  */
/* ------------------------------------------------------------------ */

const gdString = s => JSON.stringify(String(s));

const gdRuntime = [
    'class FwSprite extends Node2D:',
    '\tvar x: float = 0.0',
    '\tvar y: float = 0.0',
    '\tvar direction: float = 90.0',
    '\tvar size_percent: float = 100.0',
    '\tvar visible_flag: bool = true',
    '\tvar variables: Dictionary = {}',
    '\tvar lists: Dictionary = {}',
    '\tvar answer: String = ""',
    '\tvar costume: String = ""',
    '\tvar backdrop: String = ""',
    '\tvar volume: int = 100',
    '\tvar _timer_start: int = 0',
    '\tvar _effects: Dictionary = {}',
    '',
    '\tfunc _sync_transform() -> void:',
    '\t\tposition = Vector2(240.0 + x, 180.0 - y)',
    '\t\trotation = -deg_to_rad(direction - 90.0)',
    '\t\tscale = Vector2.ONE * (size_percent / 100.0)',
    '\t\tvisible = visible_flag',
    '',
    '\tfunc move_steps(steps: float) -> void:',
    '\t\tx += steps * cos(deg_to_rad(direction))',
    '\t\ty += steps * sin(deg_to_rad(direction))',
    '\t\t_sync_transform()',
    '',
    '\tfunc turn_right(deg: float) -> void:',
    '\t\tdirection = wrapf(direction - deg, -180.0, 180.0)',
    '\t\t_sync_transform()',
    '',
    '\tfunc turn_left(deg: float) -> void:',
    '\t\tdirection = wrapf(direction + deg, -180.0, 180.0)',
    '\t\t_sync_transform()',
    '',
    '\tfunc go_to(nx: float, ny: float) -> void:',
    '\t\tx = nx',
    '\t\ty = ny',
    '\t\t_sync_transform()',
    '',
    '\tfunc glide_to(secs: float, nx: float, ny: float) -> void:',
    '\t\t# 简化实现：等待时间后直接到位；要平滑移动可换成 Tween',
    '\t\tawait get_tree().create_timer(maxf(secs, 0.0)).timeout',
    '\t\tgo_to(nx, ny)',
    '',
    '\tfunc point_in_direction(deg: float) -> void:',
    '\t\tdirection = wrapf(deg, -180.0, 180.0)',
    '\t\t_sync_transform()',
    '',
    '\tfunc point_towards(target_name: String) -> void:',
    '\t\t# TODO: 传入目标角色坐标后方向 = rad_to_deg(atan2(dy, dx))',
    '\t\tpass',
    '',
    '\tfunc if_on_edge_bounce() -> void:',
    '\t\tif x > 240.0: x = 240.0; direction = 180.0 - direction',
    '\t\telif x < -240.0: x = -240.0; direction = 180.0 - direction',
    '\t\tif y > 180.0: y = 180.0; direction = -direction',
    '\t\telif y < -180.0: y = -180.0; direction = -direction',
    '\t\tdirection = wrapf(direction, -180.0, 180.0)',
    '\t\t_sync_transform()',
    '',
    '\tfunc say(msg) -> void:',
    '\t\tprint("[", name, "] ", str(msg))',
    '',
    '\tfunc say_for_secs(msg, secs: float) -> void:',
    '\t\tprint("[", name, "] ", str(msg))',
    '\t\tawait wait_secs(secs)',
    '',
    '\tfunc wait_secs(secs: float) -> void:',
    '\t\tawait get_tree().create_timer(maxf(secs, 0.0)).timeout',
    '',
    '\tfunc wait_until(cond: Callable) -> void:',
    '\t\twhile not cond.call():',
    '\t\t\tawait get_tree().process_frame',
    '',
    '\tfunc show_sprite() -> void:',
    '\t\tvisible_flag = true',
    '\t\t_sync_transform()',
    '',
    '\tfunc hide_sprite() -> void:',
    '\t\tvisible_flag = false',
    '\t\t_sync_transform()',
    '',
    '\tfunc set_size(percent: float) -> void:',
    '\t\tsize_percent = percent',
    '\t\t_sync_transform()',
    '',
    '\tfunc change_size(delta: float) -> void:',
    '\t\tset_size(size_percent + delta)',
    '',
    '\tfunc change_effect(effect_name: String, delta: float) -> void:',
    '\t\t_effects[effect_name] = float(_effects.get(effect_name, 0.0)) + delta',
    '',
    '\tfunc set_effect(effect_name: String, value: float) -> void:',
    '\t\t_effects[effect_name] = value',
    '',
    '\tfunc clear_effects() -> void:',
    '\t\t_effects.clear()',
    '\t\tmodulate = Color.WHITE',
    '\t\trotation = -deg_to_rad(direction - 90.0)',
    '',
    '\tfunc play_sound(sound_name: String) -> void:',
    '\t\t# TODO: 换成 AudioStreamPlayer 播放 sound_name',
    '\t\tprint("[音效] ", sound_name)',
    '',
    '\tfunc play_sound_until_done(sound_name: String) -> void:',
    '\t\tplay_sound(sound_name)',
    '\t\tawait get_tree().create_timer(0.5).timeout',
    '',
    '\tfunc stop_all_sounds() -> void:',
    '\t\tpass',
    '',
    '\tfunc timer() -> float:',
    '\t\treturn (Time.get_ticks_msec() - _timer_start) / 1000.0',
    '',
    '\tfunc reset_timer() -> void:',
    '\t\t_timer_start = Time.get_ticks_msec()',
    '',
    '\tfunc key_pressed(code: String) -> bool:',
    '\t\treturn Input.is_key_pressed(OS.find_keycode_from_string(code.capitalize()))',
    '',
    '\tfunc mouse_down() -> bool:',
    '\t\treturn Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT)',
    '',
    '\tfunc mouse_x() -> float:',
    '\t\treturn get_viewport().get_mouse_position().x - 240.0',
    '',
    '\tfunc mouse_y() -> float:',
    '\t\treturn 180.0 - get_viewport().get_mouse_position().y',
    '',
    '\tfunc ask(question: String) -> String:',
    '\t\t# TODO: 换成 LineEdit / 对话框收集输入；这里先用 print 占位',
    '\t\tprint("[询问] ", question)',
    '\t\treturn ""',
    '',
    '\tfunc touching(_name: String) -> bool:',
    '\t\treturn false',
    '',
    '\tfunc distance_to(_name: String) -> float:',
    '\t\treturn 0.0',
    '',
    '\tfunc current_time_part(part: String) -> float:',
    '\t\tvar d = Time.get_datetime_dict_from_system()',
    '\t\tmatch part:',
    '\t\t\t"YEAR": return float(d.year)',
    '\t\t\t"MONTH": return float(d.month)',
    '\t\t\t"DATE": return float(d.day)',
    '\t\t\t"DAYOFWEEK": return float(d.weekday - 1)',
    '\t\t\t"HOUR": return float(d.hour)',
    '\t\t\t"MINUTE": return float(d.minute)',
    '\t\t\t"SECOND": return float(d.second)',
    '\t\treturn 0.0',
    '',
    '\tfunc broadcast(msg_name: String) -> void:',
    '\t\t# 在根节点统一分发：见下方 _fw_broadcast',
    '\t\tvar root = get_tree().current_scene',
    '\t\tif root and root.has_method("_fw_broadcast"):',
    '\t\t\troot._fw_broadcast(msg_name)',
    '',
    '\tfunc _on_flag() -> void:',
    '\t\tpass',
    '',
    '\tfunc _on_clone_start() -> void:',
    '\t\tpass',
    '',
    '\t# 比较：能当数字比就按数字比，否则按文字比（和 Scratch 一致）',
    '\tfunc _cmp(a, b) -> int:',
    '\t\tvar sa := str(a)',
    '\t\tvar sb := str(b)',
    '\t\tif sa.is_valid_float() and sb.is_valid_float():',
    '\t\t\tif float(sa) < float(sb): return -1',
    '\t\t\tif float(sa) > float(sb): return 1',
    '\t\t\treturn 0',
    '\t\tif sa < sb: return -1',
    '\t\tif sa > sb: return 1',
    '\t\treturn 0',
    '',
    '\tfunc _gt(a, b) -> bool:',
    '\t\treturn _cmp(a, b) > 0',
    '',
    '\tfunc _lt(a, b) -> bool:',
    '\t\treturn _cmp(a, b) < 0',
    '',
    '\tfunc _eq(a, b) -> bool:',
    '\t\treturn _cmp(a, b) == 0'
];

const gdExpr = (node, type) => {
    if (!node) return '0';
    if (node.kind === 'lit') {
        const t = String(node.text);
        if (isNumType(type)) return numOr(t, 0);
        if (isNumeric(t)) return String(Number(t));
        return gdString(t);
    }
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => gdExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_xposition': return 'x';
    case 'motion_yposition': return 'y';
    case 'motion_direction': return 'direction';
    case 'looks_size': return 'size_percent';
    case 'sensing_mousex': return 'mouse_x()';
    case 'sensing_mousey': return 'mouse_y()';
    case 'sensing_mousedown': return 'mouse_down()';
    case 'sensing_timer': return 'timer()';
    case 'sensing_answer': return 'answer';
    case 'sensing_username': return '"player"';
    case 'sensing_dayssince2000': return '(Time.get_unix_time_from_system() - 946684800.0) / 86400.0';
    case 'sensing_current': return `current_time_part(${gdString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed': return `key_pressed(${gdString(arg('KEY_OPTION'))})`;
    case 'sensing_touchingobject': return `touching(${gdString(String(arg('TOUCHINGOBJECTMENU')).replace(/^"|"$/g, ''))})`;
    case 'sensing_touchingcolor': return 'false';
    case 'sensing_coloristouchingcolor': return 'false';
    case 'sensing_distanceto': return `distance_to(${gdString(String(arg('DISTANCETO')).replace(/^"|"$/g, ''))})`;
    case 'operator_add': return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract': return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply': return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide': return `(${arg('NUM1')} / float(${arg('NUM2')}))`;
    case 'operator_mod': return `fmod(${arg('NUM1')}, ${arg('NUM2')})`;
    case 'operator_round': return `round(${arg('NUM')})`;
    case 'operator_random': return `randf_range(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop': {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
            abs: `abs(${v})`,
            floor: `floor(${v})`,
            ceiling: `ceil(${v})`,
            sqrt: `sqrt(${v})`,
            sin: `sin(deg_to_rad(${v}))`,
            cos: `cos(deg_to_rad(${v}))`,
            tan: `tan(deg_to_rad(${v}))`,
            asin: `rad_to_deg(asin(${v}))`,
            acos: `rad_to_deg(acos(${v}))`,
            atan: `rad_to_deg(atan(${v}))`,
            ln: `log(${v})`,
            log: `(log(${v}) / log(10.0))`,
            'e ^': `exp(${v})`,
            '10 ^': `pow(10.0, ${v})`
        };
        return map[op] || '0';
    }
    case 'operator_gt': return `_gt(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_lt': return `_lt(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_equals': return `_eq(${arg('OPERAND1')}, ${arg('OPERAND2')})`;
    case 'operator_and': return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or': return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not': return `(not ${arg('OPERAND')})`;
    case 'operator_join': return `(str(${arg('STRING1')}) + str(${arg('STRING2')}))`;
    case 'operator_letter_of': return `str(${arg('STRING')}).substr(int(${arg('LETTER')}) - 1, 1)`;
    case 'operator_length': return `str(${arg('STRING')}).length()`;
    case 'operator_contains': return `(str(${arg('STRING2')}) in str(${arg('STRING1')}))`;
    case 'data_variable': return `variables.get(${gdString(fld('VARIABLE'))}, 0)`;
    case 'data_listcontents': return `lists.get(${gdString(fld('LIST'))}, [])`;
    case 'data_itemoflist': return `lists.get(${gdString(fld('LIST'))}, [])[int(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist': return `lists.get(${gdString(fld('LIST'))}, []).size()`;
    case 'data_itemnumoflist': return `(lists.get(${gdString(fld('LIST'))}, []).find(${arg('ITEM')}) + 1)`;
    case 'data_listcontainsitem': return `lists.get(${gdString(fld('LIST'))}, []).has(${arg('ITEM')})`;
    default: return `/* 未支持的值积木 ${node.op} */ 0`;
    }
};

const gdBody = (nodes, indent) => {
    const out = [];
    (nodes || []).forEach(node => {
        gdStmt(node, indent, out);
    });
    if (!out.length) out.push(`${indent}pass`);
    return out;
};

const gdCond = node => gdExpr(node, 'bool');

const gdStmt = (node, ind, out) => {
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => gdExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_movesteps': out.push(`${ind}move_steps(${arg('STEPS')})`); break;
    case 'motion_turnright': out.push(`${ind}turn_right(${arg('DEGREES')})`); break;
    case 'motion_turnleft': out.push(`${ind}turn_left(${arg('DEGREES')})`); break;
    case 'motion_gotoxy': out.push(`${ind}go_to(${arg('X')}, ${arg('Y')})`); break;
    case 'motion_glidesecstoxy': out.push(`${ind}await glide_to(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`); break;
    case 'motion_changexby': out.push(`${ind}go_to(x + ${arg('DX')}, y)`); break;
    case 'motion_setx': out.push(`${ind}go_to(${arg('X')}, y)`); break;
    case 'motion_changeyby': out.push(`${ind}go_to(x, y + ${arg('DY')})`); break;
    case 'motion_sety': out.push(`${ind}go_to(x, ${arg('Y')})`); break;
    case 'motion_pointindirection': out.push(`${ind}point_in_direction(${arg('DIRECTION')})`); break;
    case 'motion_pointtowards': out.push(`${ind}point_towards(${gdString(String(arg('TOWARDS')).replace(/^"|"$/g, ''))})`); break;
    case 'motion_ifonedgebounce': out.push(`${ind}if_on_edge_bounce()`); break;
    case 'motion_setrotationstyle': out.push(`${ind}# 旋转方式：${fld('STYLE')}`); break;
    case 'looks_say': out.push(`${ind}say(${arg('MESSAGE')})`); break;
    case 'looks_sayforsecs': out.push(`${ind}await say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})`); break;
    case 'looks_think': out.push(`${ind}say(${arg('MESSAGE')})  # 思考`); break;
    case 'looks_thinkforsecs': out.push(`${ind}await say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})  # 思考`); break;
    case 'looks_show': out.push(`${ind}show_sprite()`); break;
    case 'looks_hide': out.push(`${ind}hide_sprite()`); break;
    case 'looks_switchcostumeto': out.push(`${ind}costume = str(${arg('COSTUME')})  # 换成造型`); break;
    case 'looks_nextcostume': out.push(`${ind}# 下一个造型（需要在场景里维护造型列表）`); break;
    case 'looks_switchbackdropto': out.push(`${ind}backdrop = str(${arg('BACKDROP')})  # 换成背景`); break;
    case 'looks_nextbackdrop': out.push(`${ind}# 下一个背景`); break;
    case 'looks_changesizeby': out.push(`${ind}change_size(${arg('CHANGE')})`); break;
    case 'looks_setsizeto': out.push(`${ind}set_size(${arg('SIZE')})`); break;
    case 'looks_changeeffectby': out.push(`${ind}change_effect(${gdString(fld('EFFECT'))}, ${arg('CHANGE')})`); break;
    case 'looks_seteffectto': out.push(`${ind}set_effect(${gdString(fld('EFFECT'))}, ${arg('VALUE')})`); break;
    case 'looks_cleargraphiceffects': out.push(`${ind}clear_effects()`); break;
    case 'looks_gotofrontback': out.push(`${ind}move_child(self, 0 if ${gdString(fld('FRONT_BACK'))} == "front" else get_parent().get_child_count() - 1)  # 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`); break;
    case 'looks_goforwardbackwardlayers': out.push(`${ind}# 移动图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')} 层（用 move_child 实现）`); break;
    case 'sound_play': out.push(`${ind}play_sound(${gdString(String(arg('SOUND')).replace(/^"|"$/g, ''))})`); break;
    case 'sound_playuntildone': out.push(`${ind}await play_sound_until_done(${gdString(String(arg('SOUND')).replace(/^"|"$/g, ''))})`); break;
    case 'sound_stopallsounds': out.push(`${ind}stop_all_sounds()`); break;
    case 'sound_changevolumeby': out.push(`${ind}volume = clampi(volume + int(${arg('VOLUME')}), 0, 100)`); break;
    case 'sound_setvolumeto': out.push(`${ind}volume = clampi(int(${arg('VOLUME')}), 0, 100)`); break;
    case 'control_wait': out.push(`${ind}await wait_secs(${arg('DURATION')})`); break;
    case 'control_wait_until': out.push(`${ind}await wait_until(func() -> bool: return ${gdCond(node.inputs.CONDITION)})`); break;
    case 'control_repeat':
        out.push(`${ind}for _i in range(int(${arg('TIMES')})):`);
        out.push(...gdBody(node.sub, `${ind}\t`));
        break;
    case 'control_forever':
        out.push(`${ind}while true:`);
        out.push(...gdBody(node.sub, `${ind}\t`));
        break;
    case 'control_repeat_until':
        out.push(`${ind}while not (${gdCond(node.inputs.CONDITION)}):`);
        out.push(...gdBody(node.sub, `${ind}\t`));
        break;
    case 'control_if':
        out.push(`${ind}if ${gdCond(node.inputs.CONDITION)}:`);
        out.push(...gdBody(node.sub, `${ind}\t`));
        if (node.hasElse) {
            out.push(`${ind}else:`);
            out.push(...gdBody(node.sub2, `${ind}\t`));
        }
        break;
    case 'control_stop':
        if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return`);
        else out.push(`${ind}get_tree().quit()  # 停止[${fld('STOP_OPTION')}]`);
        break;
    case 'control_create_clone_of':
        out.push(`${ind}# 克隆 ${String(arg('CLONE_OPTION')).replace(/^"|"$/g, '')}：用 new() 再 add_child 即可，见文档`); break;
    case 'control_delete_this_clone': out.push(`${ind}queue_free()`); break;
    case 'event_broadcast': out.push(`${ind}broadcast(${gdString(String(arg('BROADCAST_INPUT')).replace(/^"|"$/g, ''))})`); break;
    case 'event_broadcastandwait': out.push(`${ind}broadcast(${gdString(String(arg('BROADCAST_INPUT')).replace(/^"|"$/g, ''))})  # 并等待：需要时改成 await`); break;
    case 'data_setvariableto': out.push(`${ind}variables[${gdString(fld('VARIABLE'))}] = ${arg('VALUE')}`); break;
    case 'data_changevariableby':
        out.push(`${ind}variables[${gdString(fld('VARIABLE'))}] = float(variables.get(${gdString(fld('VARIABLE'))}, 0)) + ${arg('VALUE')}`); break;
    case 'data_showvariable':
    case 'data_hidevariable':
        out.push(`${ind}# ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 [${fld('VARIABLE')}]`); break;
    case 'data_addtolist':
        out.push(`${ind}if not lists.has(${gdString(fld('LIST'))}): lists[${gdString(fld('LIST'))}] = []`);
        out.push(`${ind}lists[${gdString(fld('LIST'))}].append(${arg('ITEM')})`);
        break;
    case 'data_deleteoflist':
        out.push(`${ind}var _l = lists.get(${gdString(fld('LIST'))}, []); if int(${arg('INDEX')}) >= 1 and int(${arg('INDEX')}) <= _l.size(): _l.remove_at(int(${arg('INDEX')}) - 1)`); break;
    case 'data_deletealloflist':
        out.push(`${ind}lists[${gdString(fld('LIST'))}] = []`); break;
    case 'data_insertatlist':
        out.push(`${ind}if not lists.has(${gdString(fld('LIST'))}): lists[${gdString(fld('LIST'))}] = []`);
        out.push(`${ind}lists[${gdString(fld('LIST'))}].insert(int(${arg('INDEX')}) - 1, ${arg('ITEM')})`);
        break;
    case 'data_replaceitemoflist':
        out.push(`${ind}lists[${gdString(fld('LIST'))}][int(${arg('INDEX')}) - 1] = ${arg('ITEM')}`); break;
    case 'data_showlist':
    case 'data_hidelist':
        out.push(`${ind}# ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 [${fld('LIST')}]`); break;
    case 'sensing_askandwait': out.push(`${ind}answer = await ask(str(${arg('QUESTION')}))`); break;
    case 'sensing_resettimer': out.push(`${ind}reset_timer()`); break;
    case 'sensing_setdragmode': out.push(`${ind}# 拖动模式：${fld('DRAG_MODE')}`); break;
    default:
        out.push(`${ind}pass  # 未支持的积木：${node.op}`);
    }
};

const gdFunction = (nodes, fnName, ind, out, comment) => {
    if (comment) out.push(`${ind}# ${comment}`);
    out.push(`${ind}func ${fnName}() -> void:`);
    const body = gdBody(nodes, `${ind}\t`);
    out.push(...body);
    out.push('');
};

const gdKeyConst = opt => {
    const k = String(opt).toLowerCase();
    const special = {
        'space': 'KEY_SPACE',
        'up arrow': 'KEY_UP',
        'down arrow': 'KEY_DOWN',
        'right arrow': 'KEY_RIGHT',
        'left arrow': 'KEY_LEFT',
        'enter': 'KEY_ENTER'
    };
    if (special[k]) return special[k];
    if (/^[a-z]$/.test(k)) return `KEY_${k.toUpperCase()}`;
    if (/^[0-9]$/.test(k)) return `KEY_${k}`;
    return null;
};

const gdScriptPart = (tree, ind, out) => {
    const flat = [];
    tree.forEach(chain => chain.forEach(n => flat.push(n)));
    // 帽子 → 函数
    const funcs = [];
    let cur = null;
    const stray = [];
    const keyNames = [];
    const msgNames = [];
    let strayCount = 0;
    flat.forEach(node => {
        if (node.kind === 'hat') {
            cur = {hat: node, body: []};
            funcs.push(cur);
        } else if (cur) {
            cur.body.push(node);
        } else {
            stray.push(node);
        }
    });
    funcs.forEach(f => {
        const op = f.hat.op;
        const fld = n => fieldOf(f.hat, n);
        if (op === 'event_whenflagclicked') {
            gdFunction(f.body, '_on_flag', ind, out, '当绿旗被点击');
        } else if (op === 'event_whenkeypressed') {
            keyNames.push(String(fld('KEY_OPTION')));
            gdFunction(f.body, `_on_key_${keyNames.length}`, ind, out, `当按下 [${fld('KEY_OPTION')}] 键`);
        } else if (op === 'event_whenthisspriteclicked') {
            gdFunction(f.body, '_on_sprite_clicked', ind, out, '当角色被点击（给角色加 Area2D 并连接 input_event 后调用）');
        } else if (op === 'event_whenbroadcastreceived') {
            msgNames.push(String(fld('BROADCAST_OPTION')));
            gdFunction(f.body, `_on_recv_${msgNames.length}`, ind, out, `当接收到 [${fld('BROADCAST_OPTION')}]`);
        } else if (op === 'control_start_as_clone') {
            gdFunction(f.body, '_on_clone_start', ind, out, '当作为克隆体启动时（生成克隆体时调用）');
        } else {
            strayCount++;
            gdFunction(f.body, `_on_event_${strayCount}`, ind, out, `事件积木：${op}（${fld('KEY_OPTION') || fld('BROADCAST_OPTION') || ''}）`);
        }
    });
    if (stray.length) {
        out.push(`${ind}# 没有帽子积木的散积木：`);
        out.push(...gdBody(stray, ind));
        out.push('');
    }
    // 按键派发
    const anyKeyIdx = keyNames.findIndex(k => String(k).toLowerCase() === 'any');
    const keyCases = [];
    keyNames.forEach((k, i) => {
        const c = gdKeyConst(k);
        if (c) keyCases.push(`${ind}\t\t\t${c}: _on_key_${i + 1}()`);
    });
    if (keyCases.length || anyKeyIdx !== -1) {
        out.push(`${ind}# 按键派发`);
        out.push(`${ind}func _unhandled_input(event: InputEvent) -> void:`);
        out.push(`${ind}\tif event is InputEventKey and event.pressed and not event.echo:`);
        if (keyCases.length) {
            out.push(`${ind}\t\tmatch event.keycode:`);
            out.push(...keyCases);
            if (anyKeyIdx !== -1) out.push(`${ind}\t\t\t_: _on_key_${anyKeyIdx + 1}()`);
        } else {
            out.push(`${ind}\t\t_on_key_${anyKeyIdx + 1}()`);
        }
        out.push('');
    }
    // 广播派发
    if (msgNames.length) {
        out.push(`${ind}func _fw_dispatch(msg_name: String) -> void:`);
        out.push(`${ind}\tmatch msg_name:`);
        msgNames.forEach((m, i) => out.push(`${ind}\t\t${gdString(m)}: _on_recv_${i + 1}()`));
        out.push(`${ind}\t\t_: pass`);
        out.push('');
    }
};

const generateGdscript = project => {
    const sprites = project.filter(t => !t.isStage);
    const out = [];
    out.push('# 由 FloorWarp Ztodo 自动生成 · GDScript（Godot 4）');
    out.push('# 用法：新建 Node2D 场景，把本文件作为脚本挂到根节点，运行即可。');
    out.push('# 坐标：Scratch 舞台 480x360，原点在中心；脚本里已自动换算成屏幕坐标。');
    out.push('');
    out.push('extends Node2D');
    out.push('');
    out.push(...gdRuntime);
    out.push('');
    if (!sprites.length) {
        out.push('# 项目里没有可转换的角色');
    } else {
        sprites.forEach((t, i) => {
            const cls = `Sprite${i + 1}`;
            out.push(`# ---------- 角色：${t.name} → ${cls} ----------`);
            out.push(`class ${cls} extends FwSprite:`);
            out.push('\tfunc _init() -> void:');
            out.push(`\t\tname = ${gdString(asciiIdent(t.name, cls))}`);
            out.push('');
            if (!t.tree.length) {
                out.push('\t# （这个角色还没有脚本）');
                out.push('');
            } else {
                gdScriptPart(t.tree, '\t', out);
            }
            out.push('\tfunc _ready() -> void:');
            out.push('\t\t_timer_start = Time.get_ticks_msec()');
            out.push('\t\t_sync_transform()');
            out.push('\t\t_on_flag()');
            out.push('');
        });
        out.push('func _ready() -> void:');
        out.push('\tfor s in [');
        sprites.forEach((t, i) => out.push(`\t\tSprite${i + 1}.new(),`));
        out.push('\t]:');
        out.push('\t\tadd_child(s)');
        out.push('');
        out.push('func _fw_broadcast(msg_name: String) -> void:');
        out.push('\tfor s in get_children():');
        out.push('\t\tif s.has_method("_fw_dispatch"):');
        out.push('\t\t\ts.call("_fw_dispatch", msg_name)');
    }
    return out.join('\n') + '\n';
};

/* ------------------------------------------------------------------ */
/* pygame（Python 3）                                                   */
/* ------------------------------------------------------------------ */

const pyString = s => JSON.stringify(String(s));

const pyRuntime = [
    'class FwSprite:',
    '    def __init__(self, app, name):',
    '        self.app = app',
    '        self.name = name',
    '        self.x = 0.0',
    '        self.y = 0.0',
    '        self.direction = 90.0',
    '        self.size = 100.0',
    '        self.visible = True',
    '        self.vars = {}',
    '        self.lists = {}',
    '        self.answer = ""',
    '        self.costume = ""',
    '        self.volume = 100',
    '        self._timer = time.time()',
    '        self._keys = {}',
    '        self._broadcasts = {}',
    '',
    '    # ---- 运行时----',
    '    def move_steps(self, steps):',
    '        self.x += steps * math.cos(math.radians(self.direction))',
    '        self.y += steps * math.sin(math.radians(self.direction))',
    '',
    '    def turn_right(self, deg):',
    '        self.direction = (self.direction - deg + 180) % 360 - 180',
    '',
    '    def turn_left(self, deg):',
    '        self.direction = (self.direction + deg + 180) % 360 - 180',
    '',
    '    def go_to(self, nx, ny):',
    '        self.x = float(nx)',
    '        self.y = float(ny)',
    '',
    '    def glide_to(self, secs, nx, ny):',
    '        time.sleep(max(float(secs), 0.0))',
    '        self.go_to(nx, ny)',
    '',
    '    def point_in_direction(self, deg):',
    '        self.direction = (float(deg) + 180) % 360 - 180',
    '',
    '    def if_on_edge_bounce(self):',
    '        if self.x > 240: self.x = 240; self.direction = 180 - self.direction',
    '        elif self.x < -240: self.x = -240; self.direction = 180 - self.direction',
    '        if self.y > 180: self.y = 180; self.direction = -self.direction',
    '        elif self.y < -180: self.y = -180; self.direction = -self.direction',
    '',
    '    def say(self, msg):',
    '        print("[%s] %s" % (self.name, msg))',
    '',
    '    def say_for_secs(self, msg, secs):',
    '        self.say(msg)',
    '        time.sleep(max(float(secs), 0.0))',
    '',
    '    def timer(self):',
    '        return time.time() - self._timer',
    '',
    '    def reset_timer(self):',
    '        self._timer = time.time()',
    '',
    '    def key_pressed(self, code):',
    '        return self.app.keys.get(str(code).lower(), False)',
    '',
    '    def mouse_down(self):',
    '        return self.app.mouse_down',
    '',
    '    def mouse_x(self):',
    '        return self.app.mouse[0] - SCREEN_W / 2',
    '',
    '    def mouse_y(self):',
    '        return SCREEN_H / 2 - self.app.mouse[1]',
    '',
    '    def ask(self, question):',
    '        print("[询问] %s" % question)',
    '        return ""',
    '',
    '    def current_time_part(self, part):',
    '        t = time.localtime()',
    '        return {',
    '            "YEAR": t.tm_year, "MONTH": t.tm_mon, "DATE": t.tm_mday,',
    '            "DAYOFWEEK": (t.tm_wday + 1) % 7, "HOUR": t.tm_hour,',
    '            "MINUTE": t.tm_min, "SECOND": t.tm_sec',
    '        }.get(str(part).upper(), 0)',
    '',
    '    def broadcast(self, msg):',
    '        self.app.broadcast(msg)',
    '',
    '    def screen_pos(self):',
    '        return (SCREEN_W / 2 + self.x, SCREEN_H / 2 - self.y)',
    '',
    '    def start(self):',
    '        fn = getattr(self, "on_flag", None)',
    '        if fn:',
    '            threading.Thread(target=fn, daemon=True).start()',
    '',
    '    def on_key(self, key):',
    '        fn = self._keys.get(key)',
    '        if fn:',
    '            threading.Thread(target=fn, daemon=True).start()',
    '',
    '    def on_broadcast(self, msg):',
    '        fn = self._broadcasts.get(msg)',
    '        if fn:',
    '            threading.Thread(target=fn, daemon=True).start()',
    '',
    '',
    'class FwApp:',
    '    def __init__(self, screen):',
    '        self.screen = screen',
    '        self.sprites = []',
    '        self.running = True',
    '        self.keys = {}',
    '        self.mouse = (0, 0)',
    '        self.mouse_down = False',
    '',
    '    def add(self, sprite):',
    '        self.sprites.append(sprite)',
    '',
    '    def start_all(self):',
    '        for s in self.sprites:',
    '            s.start()',
    '',
    '    def stop_all(self):',
    '        self.running = False',
    '',
    '    def broadcast(self, msg):',
    '        for s in self.sprites:',
    '            s.on_broadcast(msg)',
    '',
    '    def handle_event(self, event):',
    '        if event.type == pygame.KEYDOWN:',
    '            key = pygame.key.name(event.key)',
    '            self.keys[key] = True',
    '            for s in self.sprites:',
    '                s.on_key(key)',
    '        elif event.type == pygame.KEYUP:',
    '            self.keys[pygame.key.name(event.key)] = False',
    '        elif event.type == pygame.MOUSEMOTION:',
    '            self.mouse = event.pos',
    '        elif event.type == pygame.MOUSEBUTTONDOWN:',
    '            self.mouse = event.pos',
    '            self.mouse_down = True',
    '        elif event.type == pygame.MOUSEBUTTONUP:',
    '            self.mouse_down = False',
    '',
    '    def draw(self):',
    '        self.screen.fill((255, 255, 255))',
    '        for s in self.sprites:',
    '            if not s.visible:',
    '                continue',
    '            px, py = s.screen_pos()',
    '            r = max(4, int(20 * s.size / 100))',
    '            pygame.draw.circle(self.screen, s.color, (int(px), int(py)), r)',
    ''
];

const pyRuntimeTail = [
    '',
    'def main():',
    '    pygame.init()',
    '    screen = pygame.display.set_mode((SCREEN_W, SCREEN_H))',
    '    pygame.display.set_caption("FloorWarp · Ztodo")',
    '    clock = pygame.time.Clock()',
    '    app = FwApp(screen)',
    '    build_sprites(app)',
    '    app.start_all()',
    '    while app.running:',
    '        for event in pygame.event.get():',
    '            if event.type == pygame.QUIT:',
    '                app.running = False',
    '            else:',
    '                app.handle_event(event)',
    '        app.draw()',
    '        pygame.display.flip()',
    '        clock.tick(60)',
    '    pygame.quit()',
    '',
    '',
    'if __name__ == "__main__":',
    '    main()'
];

const pyExpr = (node, type) => {
    if (!node) return '0';
    if (node.kind === 'lit') {
        const t = String(node.text);
        if (isNumType(type)) return numOr(t, 0);
        if (isNumeric(t)) return String(Number(t));
        return pyString(t);
    }
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => pyExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    const unq = v => String(v).replace(/^"|"$/g, '');
    switch (node.op) {
    case 'motion_xposition': return 'self.x';
    case 'motion_yposition': return 'self.y';
    case 'motion_direction': return 'self.direction';
    case 'looks_size': return 'self.size';
    case 'sensing_mousex': return 'self.mouse_x()';
    case 'sensing_mousey': return 'self.mouse_y()';
    case 'sensing_mousedown': return 'self.mouse_down()';
    case 'sensing_timer': return 'self.timer()';
    case 'sensing_answer': return 'self.answer';
    case 'sensing_username': return '"player"';
    case 'sensing_dayssince2000': return '(time.time() - 946684800) / 86400';
    case 'sensing_current': return `self.current_time_part(${pyString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed': return `self.key_pressed(${pyString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add': return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract': return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply': return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide': return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod': return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round': return `round(${arg('NUM')})`;
    case 'operator_random': return `random.uniform(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop': {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
            abs: `abs(${v})`,
            floor: `math.floor(${v})`,
            ceiling: `math.ceil(${v})`,
            sqrt: `math.sqrt(${v})`,
            sin: `math.sin(math.radians(${v}))`,
            cos: `math.cos(math.radians(${v}))`,
            tan: `math.tan(math.radians(${v}))`,
            asin: `math.degrees(math.asin(${v}))`,
            acos: `math.degrees(math.acos(${v}))`,
            atan: `math.degrees(math.atan(${v}))`,
            ln: `math.log(${v})`,
            log: `math.log10(${v})`,
            'e ^': `math.exp(${v})`,
            '10 ^': `(10 ** ${v})`
        };
        return map[op] || '0';
    }
    case 'operator_gt': return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt': return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals': return `(fw_cmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) == 0)`;
    case 'operator_and': return `(${arg('OPERAND1')} and ${arg('OPERAND2')})`;
    case 'operator_or': return `(${arg('OPERAND1')} or ${arg('OPERAND2')})`;
    case 'operator_not': return `(not ${arg('OPERAND')})`;
    case 'operator_join': return `(str(${arg('STRING1')}) + str(${arg('STRING2')}))`;
    case 'operator_letter_of': return `str(${arg('STRING')})[int(${arg('LETTER')}) - 1]`;
    case 'operator_length': return `len(str(${arg('STRING')}))`;
    case 'operator_contains': return `(str(${arg('STRING2')}) in str(${arg('STRING1')}))`;
    case 'data_variable': return `self.vars.get(${pyString(fld('VARIABLE'))}, 0)`;
    case 'data_listcontents': return `self.lists.get(${pyString(fld('LIST'))}, [])`;
    case 'data_itemoflist': return `self.lists.get(${pyString(fld('LIST'))}, [])[int(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist': return `len(self.lists.get(${pyString(fld('LIST'))}, []))`;
    case 'data_itemnumoflist': return `(self.lists.get(${pyString(fld('LIST'))}, []).index(${arg('ITEM')}) + 1 if ${arg('ITEM')} in self.lists.get(${pyString(fld('LIST'))}, []) else 0)`;
    case 'data_listcontainsitem': return `(${arg('ITEM')} in self.lists.get(${pyString(fld('LIST'))}, []))`;
    default: return `0  # 未支持的值积木 ${node.op}`;
    }
};

const pyBody = (nodes, indent) => {
    const out = [];
    (nodes || []).forEach(node => pyStmt(node, indent, out));
    if (!out.length) out.push(`${indent}pass`);
    return out;
};

const pyStmt = (node, ind, out) => {
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => pyExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    const unq = v => String(v).replace(/^"|"$/g, '');
    switch (node.op) {
    case 'motion_movesteps': out.push(`${ind}self.move_steps(${arg('STEPS')})`); break;
    case 'motion_turnright': out.push(`${ind}self.turn_right(${arg('DEGREES')})`); break;
    case 'motion_turnleft': out.push(`${ind}self.turn_left(${arg('DEGREES')})`); break;
    case 'motion_gotoxy': out.push(`${ind}self.go_to(${arg('X')}, ${arg('Y')})`); break;
    case 'motion_glidesecstoxy': out.push(`${ind}self.glide_to(${arg('SECS')}, ${arg('X')}, ${arg('Y')})`); break;
    case 'motion_changexby': out.push(`${ind}self.go_to(self.x + ${arg('DX')}, self.y)`); break;
    case 'motion_setx': out.push(`${ind}self.go_to(${arg('X')}, self.y)`); break;
    case 'motion_changeyby': out.push(`${ind}self.go_to(self.x, self.y + ${arg('DY')})`); break;
    case 'motion_sety': out.push(`${ind}self.go_to(self.x, ${arg('Y')})`); break;
    case 'motion_pointindirection': out.push(`${ind}self.point_in_direction(${arg('DIRECTION')})`); break;
    case 'motion_pointtowards': out.push(`${ind}pass  # 面向 ${unq(arg('TOWARDS'))}`); break;
    case 'motion_ifonedgebounce': out.push(`${ind}self.if_on_edge_bounce()`); break;
    case 'motion_setrotationstyle': out.push(`${ind}pass  # 旋转方式：${fld('STYLE')}`); break;
    case 'looks_say': out.push(`${ind}self.say(${arg('MESSAGE')})`); break;
    case 'looks_sayforsecs': out.push(`${ind}self.say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})`); break;
    case 'looks_think': out.push(`${ind}self.say(${arg('MESSAGE')})  # 思考`); break;
    case 'looks_thinkforsecs': out.push(`${ind}self.say_for_secs(${arg('MESSAGE')}, ${arg('SECS')})  # 思考`); break;
    case 'looks_show': out.push(`${ind}self.visible = True`); break;
    case 'looks_hide': out.push(`${ind}self.visible = False`); break;
    case 'looks_switchcostumeto': out.push(`${ind}self.costume = str(${arg('COSTUME')})`); break;
    case 'looks_nextcostume': out.push(`${ind}pass  # 下一个造型`); break;
    case 'looks_switchbackdropto': out.push(`${ind}pass  # 换成背景 ${unq(arg('BACKDROP'))}`); break;
    case 'looks_nextbackdrop': out.push(`${ind}pass  # 下一个背景`); break;
    case 'looks_changesizeby': out.push(`${ind}self.size += ${arg('CHANGE')}`); break;
    case 'looks_setsizeto': out.push(`${ind}self.size = ${arg('SIZE')}`); break;
    case 'looks_changeeffectby': out.push(`${ind}pass  # 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`); break;
    case 'looks_seteffectto': out.push(`${ind}pass  # 特效 ${fld('EFFECT')} = ${arg('VALUE')}`); break;
    case 'looks_cleargraphiceffects': out.push(`${ind}pass  # 清除图形特效`); break;
    case 'looks_gotofrontback': out.push(`${ind}pass  # 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`); break;
    case 'looks_goforwardbackwardlayers': out.push(`${ind}pass  # 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`); break;
    case 'sound_play': out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}")`); break;
    case 'sound_playuntildone': out.push(`${ind}print("[音效] ${unq(arg('SOUND'))}"); time.sleep(0.5)`); break;
    case 'sound_stopallsounds': out.push(`${ind}pass  # 停止所有声音`); break;
    case 'sound_changevolumeby': out.push(`${ind}self.volume = max(0, min(100, self.volume + int(${arg('VOLUME')})))`); break;
    case 'sound_setvolumeto': out.push(`${ind}self.volume = max(0, min(100, int(${arg('VOLUME')})))`); break;
    case 'control_wait': out.push(`${ind}time.sleep(max(float(${arg('DURATION')}), 0.0))`); break;
    case 'control_wait_until':
        out.push(`${ind}while not (${pyExpr(node.inputs.CONDITION, 'bool')}):`);
        out.push(`${ind}    time.sleep(0.01)`);
        break;
    case 'control_repeat':
        out.push(`${ind}for _i in range(int(${arg('TIMES')})):`);
        out.push(...pyBody(node.sub, `${ind}    `));
        break;
    case 'control_forever':
        out.push(`${ind}while self.app.running:`);
        out.push(...pyBody(node.sub, `${ind}    `));
        break;
    case 'control_repeat_until':
        out.push(`${ind}while self.app.running and not (${pyExpr(node.inputs.CONDITION, 'bool')}):`);
        out.push(...pyBody(node.sub, `${ind}    `));
        break;
    case 'control_if':
        out.push(`${ind}if ${pyExpr(node.inputs.CONDITION, 'bool')}:`);
        out.push(...pyBody(node.sub, `${ind}    `));
        if (node.hasElse) {
            out.push(`${ind}else:`);
            out.push(...pyBody(node.sub2, `${ind}    `));
        }
        break;
    case 'control_stop':
        if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return`);
        else out.push(`${ind}self.app.stop_all()`);
        break;
    case 'control_create_clone_of': out.push(`${ind}pass  # 克隆 ${unq(arg('CLONE_OPTION'))}`); break;
    case 'control_delete_this_clone': out.push(`${ind}self.visible = False`); break;
    case 'event_broadcast': out.push(`${ind}self.app.broadcast(${pyString(unq(arg('BROADCAST_INPUT')))})`); break;
    case 'event_broadcastandwait': out.push(`${ind}self.app.broadcast(${pyString(unq(arg('BROADCAST_INPUT')))}); time.sleep(0.1)`); break;
    case 'data_setvariableto': out.push(`${ind}self.vars[${pyString(fld('VARIABLE'))}] = ${arg('VALUE')}`); break;
    case 'data_changevariableby':
        out.push(`${ind}self.vars[${pyString(fld('VARIABLE'))}] = float(self.vars.get(${pyString(fld('VARIABLE'))}, 0)) + ${arg('VALUE')}`); break;
    case 'data_showvariable':
    case 'data_hidevariable':
        out.push(`${ind}pass  # ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`); break;
    case 'data_addtolist':
        out.push(`${ind}self.lists.setdefault(${pyString(fld('LIST'))}, []).append(${arg('ITEM')})`); break;
    case 'data_deleteoflist':
        out.push(`${ind}_l = self.lists.get(${pyString(fld('LIST'))}, []); _i = int(${arg('INDEX')}); del _l[_i - 1] if 1 <= _i <= len(_l) else None`); break;
    case 'data_deletealloflist':
        out.push(`${ind}self.lists[${pyString(fld('LIST'))}] = []`); break;
    case 'data_insertatlist':
        out.push(`${ind}self.lists.setdefault(${pyString(fld('LIST'))}, []).insert(int(${arg('INDEX')}) - 1, ${arg('ITEM')})`); break;
    case 'data_replaceitemoflist':
        out.push(`${ind}self.lists[${pyString(fld('LIST'))}][int(${arg('INDEX')}) - 1] = ${arg('ITEM')}`); break;
    case 'data_showlist':
    case 'data_hidelist':
        out.push(`${ind}pass  # ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`); break;
    case 'sensing_askandwait': out.push(`${ind}self.answer = self.ask(str(${arg('QUESTION')}))`); break;
    case 'sensing_resettimer': out.push(`${ind}self.reset_timer()`); break;
    case 'sensing_setdragmode': out.push(`${ind}pass  # 拖动模式：${fld('DRAG_MODE')}`); break;
    default:
        out.push(`${ind}pass  # 未支持的积木：${node.op}`);
    }
};

const pyScriptPart = (spriteVar, cls, tree, out) => {
    // __init__ 里注册按键/广播
    const keys = [];
    const msgs = [];
    tree.forEach(chain => chain.forEach(n => {
        if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
        if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
    }));
    out.push(`    def __init__(self, app):`);
    out.push(`        super().__init__(app, ${pyString(spriteVar)})`);
    out.push(`        self.color = (64, 128, 255)`);
    keys.forEach((k, i) => out.push(`        self._keys[${pyString(k)}] = self.on_key_${i + 1}`));
    msgs.forEach((m, i) => out.push(`        self._broadcasts[${pyString(m)}] = self.on_broadcast_${i + 1}`));
    out.push('');
    let keyIdx = 0;
    let msgIdx = 0;
    // 帽子脚本合并：不同帽子的 body 各自成方法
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
    funcs.forEach(f => {
        const op = f.hat.op;
        let fn = 'on_event';
        let comment = '';
        if (op === 'event_whenflagclicked') {
            fn = 'on_flag';
            comment = '当绿旗被点击';
        } else if (op === 'event_whenkeypressed') {
            keyIdx++;
            fn = `on_key_${keyIdx}`;
            comment = `当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`;
        } else if (op === 'event_whenbroadcastreceived') {
            msgIdx++;
            fn = `on_broadcast_${msgIdx}`;
            comment = `当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`;
        } else if (op === 'control_start_as_clone') {
            fn = 'on_clone_start';
            comment = '当作为克隆体启动时';
        } else if (op === 'event_whenthisspriteclicked') {
            fn = 'on_sprite_clicked';
            comment = '当角色被点击';
        } else {
            comment = `事件积木：${op}`;
        }
        out.push(`    # ${comment}`);
        out.push(`    def ${fn}(self):`);
        out.push(...pyBody(f.body, '        '));
        out.push('');
    });
    if (stray.length) {
        out.push('    # 没有帽子积木的散积木');
        out.push('    def _stray(self):');
        out.push(...pyBody(stray, '        '));
        out.push('');
    }
};

const generatePygame = project => {
    const sprites = project.filter(t => !t.isStage);
    const out = [];
    out.push('"""由 FloorWarp Ztodo 自动生成 · pygame（Python 3 + pygame 2）');
    out.push('');
    out.push('用法：pip install pygame，然后运行 python floorwarp_project.py');
    out.push('坐标：Scratch 舞台 480x360，原点在中心；screen_pos() 已换算成屏幕坐标。');
    out.push('"""');
    out.push('import math');
    out.push('import random');
    out.push('import threading');
    out.push('import time');
    out.push('');
    out.push('import pygame');
    out.push('');
    out.push('SCREEN_W, SCREEN_H = 480, 360');
    out.push('');
    out.push('');
    out.push('def fw_cmp(a, b):');
    out.push('    """比较：能当数字比就按数字比，否则按文字比（和 Scratch 一致）"""');
    out.push('    sa, sb = str(a), str(b)');
    out.push('    try:');
    out.push('        fa, fb = float(sa), float(sb)');
    out.push('        return (fa > fb) - (fa < fb)');
    out.push('    except ValueError:');
    out.push('        return (sa > sb) - (sa < sb)');
    out.push('');
    out.push('');
    out.push(...pyRuntime);
    if (!sprites.length) {
        out.push('# 项目里没有可转换的角色');
        out.push('def build_sprites(app):');
        out.push('    pass');
    } else {
        sprites.forEach((t, i) => {
            out.push(`# ---------- 角色：${t.name} ----------`);
            out.push(`class Sprite${i + 1}(FwSprite):`);
            if (!t.tree.length) {
                out.push(`    def __init__(self, app):`);
                out.push(`        super().__init__(app, ${pyString(asciiIdent(t.name, `Sprite${i + 1}`))})`);
                out.push(`        self.color = (64, 128, 255)`);
                out.push('');
            } else {
                pyScriptPart(t.name, `Sprite${i + 1}`, t.tree, out);
            }
            out.push('');
        });
        out.push('def build_sprites(app):');
        sprites.forEach((t, i) => {
            out.push(`    app.add(Sprite${i + 1}(app))`);
        });
    }
    out.push(...pyRuntimeTail);
    return out.join('\n') + '\n';
};

/* ------------------------------------------------------------------ */
/* Unreal（C++ 骨架）                                                   */
/* ------------------------------------------------------------------ */

const cppString = s => `TEXT(${JSON.stringify(String(s))})`;

const cppRuntime = [
    'UCLASS()',
    'class FLOORWARP_API AFloorWarpSprite : public AActor',
    '{',
    '    GENERATED_BODY()',
    'public:',
    '    float X = 0.f;',
    '    float Y = 0.f;',
    '    float Direction = 90.f;',
    '    float SizePercent = 100.f;',
    '    bool bShown = true;',
    '    int32 Volume = 100;',
    '    FString Answer;',
    '    TMap<FString, FString> Vars;',
    '    TMap<FString, TArray<FString>> Lists;',
    '    double TimerStart = 0.0;',
    '',
    '    UFUNCTION(BlueprintCallable) void MoveSteps(float Steps)',
    '    {',
    '        X += Steps * FMath::Cos(FMath::DegreesToRadians(Direction));',
    '        Y += Steps * FMath::Sin(FMath::DegreesToRadians(Direction));',
    '    }',
    '    UFUNCTION(BlueprintCallable) void TurnRight(float Deg) { Direction = FMath::UnwindDegrees(Direction - Deg); }',
    '    UFUNCTION(BlueprintCallable) void TurnLeft(float Deg) { Direction = FMath::UnwindDegrees(Direction + Deg); }',
    '    UFUNCTION(BlueprintCallable) void GoTo(float NX, float NY) { X = NX; Y = NY; }',
    '    UFUNCTION(BlueprintCallable) void GlideTo(float Secs, float NX, float NY)',
    '    {',
    '        // 简化：阻塞等待；正式项目请改用 Timer 分帧插值',
    '        FPlatformProcess::Sleep(FMath::Max(Secs, 0.f));',
    '        GoTo(NX, NY);',
    '    }',
    '    UFUNCTION(BlueprintCallable) void WaitSecs(float Secs) { FPlatformProcess::Sleep(FMath::Max(Secs, 0.f)); }',
    '    UFUNCTION(BlueprintCallable) void Say(const FString& Msg) { UE_LOG(LogTemp, Log, TEXT("%s"), *Msg); }',
    '    UFUNCTION(BlueprintCallable) void SetVisible(bool bNewVisible) { bShown = bNewVisible; }',
    '    UFUNCTION(BlueprintCallable) void SetSize(float Percent) { SizePercent = Percent; }',
    '    UFUNCTION(BlueprintCallable) void ChangeSize(float Delta) { SizePercent += Delta; }',
    '    UFUNCTION(BlueprintCallable) void IfOnEdgeBounce()',
    '    {',
    '        if (X > 240.f) { X = 240.f; Direction = 180.f - Direction; }',
    '        else if (X < -240.f) { X = -240.f; Direction = 180.f - Direction; }',
    '        if (Y > 180.f) { Y = 180.f; Direction = -Direction; }',
    '        else if (Y < -180.f) { Y = -180.f; Direction = -Direction; }',
    '        Direction = FMath::UnwindDegrees(Direction);',
    '    }',
    '    float Timer() const { return (FPlatformTime::Seconds() - TimerStart); }',
    '    void ResetTimer() { TimerStart = FPlatformTime::Seconds(); }',
    '    bool KeyPressed(const FString& Code) const { return false; /* TODO: 用 PlayerInput 判断按键 */ }',
    '    bool MouseDown() const { return false; /* TODO: 用 PlayerController 判断 */ }',
    '',
    '    virtual void OnFlag() {}',
    '};'
];

const cppToFString = node => {
    if (node && node.kind === 'lit') {
        const t = String(node.text);
        if (isNumeric(t)) return `FString::SanitizeFloat(${String(Number(t))}f)`;
        return `FString(${cppString(t)})`;
    }
    if (node && node.op === 'sensing_answer') return 'Answer';
    return `FString::SanitizeFloat(float(${cppExpr(node, 'num')}))`;
};

const cppToText = node => `*${cppToFString(node)}`;

const cppNum = node => {
    if (node && node.kind === 'lit') return `${numOr(node.text, 0)}f`;
    return cppExpr(node, 'num');
};

const cppExpr = (node, type) => {
    if (!node) return '0.0f';
    if (node.kind === 'lit') {
        const t = String(node.text);
        if (isNumType(type)) return `${numOr(t, 0)}f`;
        if (isNumeric(t)) return `${String(Number(t))}f`;
        return cppString(t);
    }
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => cppExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_xposition': return 'X';
    case 'motion_yposition': return 'Y';
    case 'motion_direction': return 'Direction';
    case 'looks_size': return 'SizePercent';
    case 'sensing_timer': return 'Timer()';
    case 'sensing_answer': return 'Answer';
    case 'operator_add': return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract': return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply': return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide': return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod': return `FMath::Fmod(${arg('NUM1')}, ${arg('NUM2')})`;
    case 'operator_round': return `FMath::RoundToFloat(${arg('NUM')})`;
    case 'operator_random': return `FMath::FRandRange(${arg('FROM')}, ${arg('TO')})`;
    case 'operator_mathop': {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const map = {
            abs: `FMath::Abs(${v})`,
            floor: `FMath::FloorToFloat(${v})`,
            ceiling: `FMath::CeilToFloat(${v})`,
            sqrt: `FMath::Sqrt(${v})`,
            sin: `FMath::Sin(FMath::DegreesToRadians(${v}))`,
            cos: `FMath::Cos(FMath::DegreesToRadians(${v}))`,
            tan: `FMath::Tan(FMath::DegreesToRadians(${v}))`,
            ln: `FMath::Loge(${v})`,
            log: `FMath::LogX(10.f, ${v})`,
            'e ^': `FMath::Exp(${v})`,
            '10 ^': `FMath::Pow(10.f, ${v})`
        };
        return map[op] || '0.0f';
    }
    case 'operator_gt': return `(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)} > ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_lt': return `(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)} < ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_equals': return `FMath::IsNearlyEqual(${cppNum(node.inputs ? node.inputs.OPERAND1 : null)}, ${cppNum(node.inputs ? node.inputs.OPERAND2 : null)})`;
    case 'operator_and': return `(${arg('OPERAND1')} && ${arg('OPERAND2')})`;
    case 'operator_or': return `(${arg('OPERAND1')} || ${arg('OPERAND2')})`;
    case 'operator_not': return `(!(${arg('OPERAND')}))`;
    case 'operator_join': return `FString::Printf(TEXT("%s%s"), ${cppToText(node.inputs ? node.inputs.STRING1 : null)}, ${cppToText(node.inputs ? node.inputs.STRING2 : null)})`;
    case 'data_variable': return `FCString::Atof(*Vars.FindRef(${cppString(fld('VARIABLE'))}))`;
    default: return `0.0f /* 未支持的值积木 ${node.op} */`;
    }
};

const cppBody = (nodes, indent) => {
    const out = [];
    (nodes || []).forEach(node => cppStmt(node, indent, out));
    if (!out.length) out.push(`${indent}// 空`);
    return out;
};

const cppStmt = (node, ind, out) => {
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => cppExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    const raw = v => String(v).replace(/^"|"$/g, '');
    const nameOf = n => {
        const c = node.inputs ? node.inputs[n] : null;
        if (!c) return '';
        if (c.kind === 'lit') return String(c.text);
        return c.op || '';
    };
    switch (node.op) {
    case 'motion_movesteps': out.push(`${ind}MoveSteps(${arg('STEPS')});`); break;
    case 'motion_turnright': out.push(`${ind}TurnRight(${arg('DEGREES')});`); break;
    case 'motion_turnleft': out.push(`${ind}TurnLeft(${arg('DEGREES')});`); break;
    case 'motion_gotoxy': out.push(`${ind}GoTo(${arg('X')}, ${arg('Y')});`); break;
    case 'motion_glidesecstoxy': out.push(`${ind}GlideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')});`); break;
    case 'motion_changexby': out.push(`${ind}GoTo(X + ${arg('DX')}, Y);`); break;
    case 'motion_setx': out.push(`${ind}GoTo(${arg('X')}, Y);`); break;
    case 'motion_changeyby': out.push(`${ind}GoTo(X, Y + ${arg('DY')});`); break;
    case 'motion_sety': out.push(`${ind}GoTo(X, ${arg('Y')});`); break;
    case 'motion_pointindirection': out.push(`${ind}Direction = FMath::UnwindDegrees(${arg('DIRECTION')});`); break;
    case 'motion_pointtowards': out.push(`${ind}// 面向 ${nameOf('TOWARDS')}`); break;
    case 'motion_ifonedgebounce': out.push(`${ind}IfOnEdgeBounce();`); break;
    case 'looks_say': out.push(`${ind}Say(FString::Printf(TEXT("%s"), ${cppToText(node.inputs ? node.inputs.MESSAGE : null)}));`); break;
    case 'looks_sayforsecs': out.push(`${ind}Say(FString::Printf(TEXT("%s"), ${cppToText(node.inputs ? node.inputs.MESSAGE : null)})); WaitSecs(${arg('SECS')});`); break;
    case 'looks_show': out.push(`${ind}SetVisible(true);`); break;
    case 'looks_hide': out.push(`${ind}SetVisible(false);`); break;
    case 'looks_changesizeby': out.push(`${ind}ChangeSize(${arg('CHANGE')});`); break;
    case 'looks_setsizeto': out.push(`${ind}SetSize(${arg('SIZE')});`); break;
    case 'looks_switchcostumeto': out.push(`${ind}// 换成造型 ${nameOf('COSTUME')}`); break;
    case 'looks_switchbackdropto': out.push(`${ind}// 换成背景 ${nameOf('BACKDROP')}`); break;
    case 'sound_play': out.push(`${ind}// 播放声音 ${nameOf('SOUND')}（用 UAudioComponent 实现）`); break;
    case 'sound_playuntildone': out.push(`${ind}// 播放声音 ${nameOf('SOUND')} 等待播完`); break;
    case 'control_wait': out.push(`${ind}WaitSecs(${arg('DURATION')});`); break;
    case 'control_repeat':
        out.push(`${ind}for (int32 _i = 0; _i < int32(${arg('TIMES')}); ++_i)`);
        out.push(`${ind}{`);
        out.push(...cppBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_forever':
        out.push(`${ind}while (true)`);
        out.push(`${ind}{`);
        out.push(...cppBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_repeat_until':
        out.push(`${ind}while (!(${cppExpr(node.inputs.CONDITION, 'bool')}))`);
        out.push(`${ind}{`);
        out.push(...cppBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_if':
        out.push(`${ind}if (${cppExpr(node.inputs.CONDITION, 'bool')})`);
        out.push(`${ind}{`);
        out.push(...cppBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        if (node.hasElse) {
            out.push(`${ind}else`);
            out.push(`${ind}{`);
            out.push(...cppBody(node.sub2, `${ind}    `));
            out.push(`${ind}}`);
        }
        break;
    case 'control_stop':
        if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return;`);
        else out.push(`${ind}// 停止全部脚本`);
        break;
    case 'event_broadcast':
    case 'event_broadcastandwait':
        out.push(`${ind}// 广播 ${nameOf('BROADCAST_INPUT')}：用委托或 GameplayMessage 派发给其它 Actor`); break;
    case 'data_setvariableto':
        out.push(`${ind}Vars.Add(${cppString(fld('VARIABLE'))}, ${cppToFString(node.inputs ? node.inputs.VALUE : null)});`); break;
    case 'data_changevariableby':
        out.push(`${ind}Vars.Add(${cppString(fld('VARIABLE'))}, FString::SanitizeFloat(FCString::Atof(*Vars.FindRef(${cppString(fld('VARIABLE'))})) + ${arg('VALUE')}));`); break;
    case 'data_addtolist':
        out.push(`${ind}Lists.FindOrAdd(${cppString(fld('LIST'))}).Add(${cppToFString(node.inputs ? node.inputs.ITEM : null)});`); break;
    case 'sensing_resettimer': out.push(`${ind}ResetTimer();`); break;
    case 'sensing_askandwait': out.push(`${ind}Answer = ${cppToFString(node.inputs ? node.inputs.QUESTION : null)}; // TODO: 弹输入框`); break;
    default:
        out.push(`${ind}// 未支持的积木：${node.op}`);
    }
};

const cppScriptPart = (tree, ind, out) => {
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
    funcs.forEach(f => {
        const op = f.hat.op;
        if (op === 'event_whenflagclicked') {
            out.push(`${ind}virtual void OnFlag() override`);
            out.push(`${ind}{`);
            out.push(...cppBody(f.body, `${ind}    `));
            out.push(`${ind}}`);
        } else if (op === 'event_whenkeypressed') {
            out.push(`${ind}// 当按下 [${fieldOf(f.hat, 'KEY_OPTION')}] 键`);
            out.push(`${ind}void OnKey_${asciiIdent(fieldOf(f.hat, 'KEY_OPTION'), 'key')}()`);
            out.push(`${ind}{`);
            out.push(...cppBody(f.body, `${ind}    `));
            out.push(`${ind}}`);
        } else if (op === 'event_whenbroadcastreceived') {
            out.push(`${ind}// 当接收到 [${fieldOf(f.hat, 'BROADCAST_OPTION')}]`);
            out.push(`${ind}void OnRecv_${asciiIdent(fieldOf(f.hat, 'BROADCAST_OPTION'), 'msg')}()`);
            out.push(`${ind}{`);
            out.push(...cppBody(f.body, `${ind}    `));
            out.push(`${ind}}`);
        } else {
            out.push(`${ind}// 事件积木：${op}`);
            out.push(`${ind}void OnEvent_${asciiIdent(op, 'event')}()`);
            out.push(`${ind}{`);
            out.push(...cppBody(f.body, `${ind}    `));
            out.push(`${ind}}`);
        }
    });
    if (stray.length) {
        out.push(`${ind}void OnStray()`);
        out.push(`${ind}{`);
        out.push(...cppBody(stray, `${ind}    `));
        out.push(`${ind}}`);
    }
};

const generateUnreal = project => {
    const sprites = project.filter(t => !t.isStage);
    const out = [];
    out.push('// 由 FloorWarp Ztodo 自动生成 · Unreal Engine 5 C++ 骨架');
    out.push('// 用法：把本文件改名为 FloorWarpGenerated.h 放进 UE 工程的 Source/<模块>/，');
    out.push('//       在 .Build.cs 里加上 GameFramework 等依赖；类名/资产需按你的工程改。');
    out.push('// 注：等待与按键/鼠标判断是简化实现，正式项目请换成 Timer / PlayerInput。');
    out.push('#pragma once');
    out.push('');
    out.push('#include "CoreMinimal.h"');
    out.push('#include "GameFramework/Actor.h"');
    out.push('#include "FloorWarpGenerated.generated.h"');
    out.push('');
    out.push(...cppRuntime);
    out.push('');
    if (!sprites.length) {
        out.push('// 项目里没有可转换的角色');
    } else {
        sprites.forEach((t, i) => {
            out.push(`// ---------- 角色：${t.name} → AFloorWarpSprite${i + 1} ----------`);
            out.push('UCLASS()');
            out.push(`class FLOORWARP_API AFloorWarpSprite${i + 1} : public AFloorWarpSprite`);
            out.push('{');
            out.push('    GENERATED_BODY()');
            out.push('public:');
            if (!t.tree.length) {
                out.push('    // （这个角色还没有脚本）');
            } else {
                cppScriptPart(t.tree, '    ', out);
            }
            out.push('};');
            out.push('');
        });
    }
    return out.join('\n') + '\n';
};

export const generateZtodo = (langId, project) => {
    if (langId === 'gdscript') return generateGdscript(project);
    if (langId === 'pygame') return generatePygame(project);
    if (langId === 'unreal') return generateUnreal(project);
    if (langId === 'javascript') return generateJavascript(project);
    if (langId === 'lua') return generateLua(project);
    if (langId === 'dofloor') return generateDofloor(project);
    if (langId === 'gfl') return generateGfl(project);
    return '';
};
