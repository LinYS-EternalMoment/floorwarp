/**
 * Ztodo 的 JavaScript（HTML5 Canvas）编译器：生成一个可以直接用浏览器打开的 .html 单文件。
 * 积木树与 GDScript / pygame 编译器共用同一份 dofloor 解析结果（node.op / node.inputs / node.fields）。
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
const jsString = s => JSON.stringify(String(s));
const unq = v => String(v).replace(/^"|"$/g, '');

const fieldOf = (node, name) => {
    const spec = SPEC_BY_OP[node.op] || {};
    if (node.fields && node.fields[name] !== undefined) return node.fields[name];
    return (spec.fields || {})[name] !== undefined ? spec.fields[name] : '';
};

const RUNTIME = `const SCREEN_W = 480, SCREEN_H = 360;

function fwCmp(a, b) {
    const sa = String(a), sb = String(b);
    const fa = Number(sa), fb = Number(sb);
    if (sa.trim() !== "" && sb.trim() !== "" && Number.isFinite(fa) && Number.isFinite(fb)) {
        return fa > fb ? 1 : fa < fb ? -1 : 0;
    }
    return sa > sb ? 1 : sa < sb ? -1 : 0;
}

class FwSprite {
    constructor(app, name) {
        this.app = app;
        this.name = name;
        this.x = 0;
        this.y = 0;
        this.direction = 90;
        this.size = 100;
        this.visible = true;
        this.vars = {};
        this.lists = {};
        this.answer = "";
        this.costume = "";
        this.volume = 100;
        this.color = "#4c97ff";
        this._timer = performance.now();
        this._keys = {};
        this._msgs = {};
    }
    moveSteps(steps) {
        this.x += steps * Math.cos(this.direction * Math.PI / 180);
        this.y += steps * Math.sin(this.direction * Math.PI / 180);
    }
    turnRight(deg) {
        this.direction = ((this.direction - deg + 180) % 360 + 360) % 360 - 180;
    }
    turnLeft(deg) {
        this.turnRight(-deg);
    }
    goTo(x, y) {
        this.x = Number(x);
        this.y = Number(y);
    }
    async glideTo(secs, x, y) {
        await this.waitSecs(secs);
        this.goTo(x, y);
    }
    pointInDirection(deg) {
        this.direction = Number(deg);
    }
    ifOnEdgeBounce() {
        if (this.x > 240) { this.x = 240; this.direction = 180 - this.direction; }
        else if (this.x < -240) { this.x = -240; this.direction = 180 - this.direction; }
        if (this.y > 180) { this.y = 180; this.direction = -this.direction; }
        else if (this.y < -180) { this.y = -180; this.direction = -this.direction; }
        this.direction = ((this.direction + 180) % 360 + 360) % 360 - 180;
    }
    say(msg) {
        console.log("[" + this.name + "] " + msg);
    }
    async sayForSecs(msg, secs) {
        this.say(msg);
        await this.waitSecs(secs);
    }
    timer() {
        return (performance.now() - this._timer) / 1000;
    }
    resetTimer() {
        this._timer = performance.now();
    }
    timePart(part) {
        const d = new Date();
        const map = {
            YEAR: d.getFullYear(),
            MONTH: d.getMonth() + 1,
            DATE: d.getDate(),
            DAYOFWEEK: d.getDay(),
            HOUR: d.getHours(),
            MINUTE: d.getMinutes(),
            SECOND: d.getSeconds()
        };
        return map[part] ?? 0;
    }
    waitSecs(secs) {
        return new Promise(resolve => setTimeout(resolve, Math.max(Number(secs) || 0, 0) * 1000));
    }
    keyPressed(code) {
        return Boolean(this.app.keys[String(code).toLowerCase()]);
    }
    mouseDown() {
        return this.app.mouseDown;
    }
    mouseX() {
        return this.app.mouseX - SCREEN_W / 2;
    }
    mouseY() {
        return SCREEN_H / 2 - this.app.mouseY;
    }
    ask(question) {
        return window.prompt(question) || "";
    }
    broadcast(msg) {
        this.app.broadcast(msg);
    }
    run(fn) {
        Promise.resolve().then(() => fn.call(this)).catch(err => console.error(err));
    }
    start() {
        if (this.onFlag) this.run(this.onFlag);
        if (this.onClone) this.run(this.onClone);
    }
    onKey(key) {
        const fn = this._keys[key];
        if (fn) this.run(fn);
    }
    onBroadcast(msg) {
        const fn = this._msgs[msg];
        if (fn) this.run(fn);
    }
}

class FwApp {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.sprites = [];
        this.keys = {};
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseDown = false;
        window.addEventListener("keydown", e => {
            const key = e.key === " " ? "space" : e.key.toLowerCase();
            this.keys[key] = true;
            this.sprites.forEach(s => s.onKey(key));
            this.sprites.forEach(s => s.onKey(e.key.toLowerCase()));
        });
        window.addEventListener("keyup", e => {
            const key = e.key === " " ? "space" : e.key.toLowerCase();
            this.keys[key] = false;
        });
        canvas.addEventListener("mousemove", e => {
            const r = canvas.getBoundingClientRect();
            this.mouseX = e.clientX - r.left;
            this.mouseY = e.clientY - r.top;
        });
        canvas.addEventListener("mousedown", () => { this.mouseDown = true; });
        window.addEventListener("mouseup", () => { this.mouseDown = false; });
    }
    add(s) {
        this.sprites.push(s);
    }
    startAll() {
        this.sprites.forEach(s => s.start());
        const loop = () => {
            this.draw();
            requestAnimationFrame(loop);
        };
        loop();
    }
    broadcast(msg) {
        this.sprites.forEach(s => s.onBroadcast(msg));
    }
    draw() {
        this.ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
        this.sprites.forEach(s => {
            if (!s.visible) return;
            const px = SCREEN_W / 2 + s.x;
            const py = SCREEN_H / 2 - s.y;
            const r = Math.max(4, 20 * s.size / 100);
            this.ctx.fillStyle = s.color;
            this.ctx.beginPath();
            this.ctx.arc(px, py, r, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }
}`;

const jsExpr = (node, type) => {
    if (!node) return '0';
    if (node.kind === 'lit') {
        const t = String(node.text);
        if (isNumType(type)) return numOr(t, 0);
        if (isNumeric(t)) return String(Number(t));
        return jsString(t);
    }
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => jsExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_xposition': return 'this.x';
    case 'motion_yposition': return 'this.y';
    case 'motion_direction': return 'this.direction';
    case 'looks_size': return 'this.size';
    case 'sensing_mousex': return 'this.mouseX()';
    case 'sensing_mousey': return 'this.mouseY()';
    case 'sensing_mousedown': return 'this.mouseDown()';
    case 'sensing_timer': return 'this.timer()';
    case 'sensing_answer': return 'this.answer';
    case 'sensing_username': return '"player"';
    case 'sensing_dayssince2000': return '(Date.now() / 1000 - 946684800) / 86400';
    case 'sensing_current': return `this.timePart(${jsString(String(fld('CURRENTMENU')).toUpperCase())})`;
    case 'sensing_keypressed': return `this.keyPressed(${jsString(unq(arg('KEY_OPTION')))})`;
    case 'operator_add': return `(${arg('NUM1')} + ${arg('NUM2')})`;
    case 'operator_subtract': return `(${arg('NUM1')} - ${arg('NUM2')})`;
    case 'operator_multiply': return `(${arg('NUM1')} * ${arg('NUM2')})`;
    case 'operator_divide': return `(${arg('NUM1')} / ${arg('NUM2')})`;
    case 'operator_mod': return `(${arg('NUM1')} % ${arg('NUM2')})`;
    case 'operator_round': return `Math.round(${arg('NUM')})`;
    case 'operator_random': return `(Number(${arg('FROM')}) + Math.random() * (Number(${arg('TO')}) - Number(${arg('FROM')})))`;
    case 'operator_mathop': {
        const op = String(fld('OPERATOR')).toLowerCase();
        const v = arg('NUM');
        const rad = `(${v} * Math.PI / 180)`;
        const map = {
            abs: `Math.abs(${v})`,
            floor: `Math.floor(${v})`,
            ceiling: `Math.ceil(${v})`,
            sqrt: `Math.sqrt(${v})`,
            sin: `Math.sin(${rad})`,
            cos: `Math.cos(${rad})`,
            tan: `Math.tan(${rad})`,
            asin: `(Math.asin(${v}) * 180 / Math.PI)`,
            acos: `(Math.acos(${v}) * 180 / Math.PI)`,
            atan: `(Math.atan(${v}) * 180 / Math.PI)`,
            ln: `Math.log(${v})`,
            log: `Math.log10(${v})`,
            'e ^': `Math.exp(${v})`,
            '10 ^': `(10 ** ${v})`
        };
        return map[op] || '0';
    }
    case 'operator_gt': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) > 0)`;
    case 'operator_lt': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) < 0)`;
    case 'operator_equals': return `(fwCmp(${arg('OPERAND1')}, ${arg('OPERAND2')}) === 0)`;
    case 'operator_and': return `(${arg('OPERAND1')} && ${arg('OPERAND2')})`;
    case 'operator_or': return `(${arg('OPERAND1')} || ${arg('OPERAND2')})`;
    case 'operator_not': return `(!(${arg('OPERAND')}))`;
    case 'operator_join': return `(String(${arg('STRING1')}) + String(${arg('STRING2')}))`;
    case 'operator_letter_of': return `String(${arg('STRING')}).charAt(Math.floor(${arg('LETTER')}) - 1)`;
    case 'operator_length': return `String(${arg('STRING')}).length`;
    case 'operator_contains': return `String(${arg('STRING1')}).includes(String(${arg('STRING2')}))`;
    case 'data_variable': return `(this.vars[${jsString(fld('VARIABLE'))}] ?? 0)`;
    case 'data_listcontents': return `(this.lists[${jsString(fld('LIST'))}] || []).join(" ")`;
    case 'data_itemoflist': return `(this.lists[${jsString(fld('LIST'))}] || [])[Math.floor(${arg('INDEX')}) - 1]`;
    case 'data_lengthoflist': return `(this.lists[${jsString(fld('LIST'))}] || []).length`;
    case 'data_itemnumoflist': return `((this.lists[${jsString(fld('LIST'))}] || []).indexOf(${arg('ITEM')}) + 1)`;
    case 'data_listcontainsitem': return `(this.lists[${jsString(fld('LIST'))}] || []).includes(${arg('ITEM')})`;
    default: return `0 /* 未支持的值积木 ${node.op} */`;
    }
};

const jsBody = (nodes, indent) => {
    const out = [];
    (nodes || []).forEach(node => jsStmt(node, indent, out));
    if (!out.length) out.push(`${indent}// 空`);
    return out;
};

const jsStmt = (node, ind, out) => {
    const spec = SPEC_BY_OP[node.op] || {inputs: {}};
    const arg = n => jsExpr(node.inputs ? node.inputs[n] : null, spec.inputs ? spec.inputs[n] : undefined);
    const fld = n => fieldOf(node, n);
    switch (node.op) {
    case 'motion_movesteps': out.push(`${ind}this.moveSteps(${arg('STEPS')});`); break;
    case 'motion_turnright': out.push(`${ind}this.turnRight(${arg('DEGREES')});`); break;
    case 'motion_turnleft': out.push(`${ind}this.turnLeft(${arg('DEGREES')});`); break;
    case 'motion_gotoxy': out.push(`${ind}this.goTo(${arg('X')}, ${arg('Y')});`); break;
    case 'motion_glidesecstoxy': out.push(`${ind}await this.glideTo(${arg('SECS')}, ${arg('X')}, ${arg('Y')});`); break;
    case 'motion_changexby': out.push(`${ind}this.goTo(this.x + ${arg('DX')}, this.y);`); break;
    case 'motion_setx': out.push(`${ind}this.goTo(${arg('X')}, this.y);`); break;
    case 'motion_changeyby': out.push(`${ind}this.goTo(this.x, this.y + ${arg('DY')});`); break;
    case 'motion_sety': out.push(`${ind}this.goTo(this.x, ${arg('Y')});`); break;
    case 'motion_pointindirection': out.push(`${ind}this.pointInDirection(${arg('DIRECTION')});`); break;
    case 'motion_pointtowards': out.push(`${ind}// 面向 ${unq(arg('TOWARDS'))}`); break;
    case 'motion_ifonedgebounce': out.push(`${ind}this.ifOnEdgeBounce();`); break;
    case 'motion_setrotationstyle': out.push(`${ind}// 旋转方式：${fld('STYLE')}`); break;
    case 'looks_say': out.push(`${ind}this.say(${arg('MESSAGE')});`); break;
    case 'looks_sayforsecs': out.push(`${ind}await this.sayForSecs(${arg('MESSAGE')}, ${arg('SECS')});`); break;
    case 'looks_think': out.push(`${ind}this.say(${arg('MESSAGE')});  // 思考`); break;
    case 'looks_thinkforsecs': out.push(`${ind}await this.sayForSecs(${arg('MESSAGE')}, ${arg('SECS')});  // 思考`); break;
    case 'looks_show': out.push(`${ind}this.visible = true;`); break;
    case 'looks_hide': out.push(`${ind}this.visible = false;`); break;
    case 'looks_switchcostumeto': out.push(`${ind}this.costume = String(${arg('COSTUME')});`); break;
    case 'looks_nextcostume': out.push(`${ind}// 下一个造型`); break;
    case 'looks_switchbackdropto': out.push(`${ind}// 换成背景 ${unq(arg('BACKDROP'))}`); break;
    case 'looks_nextbackdrop': out.push(`${ind}// 下一个背景`); break;
    case 'looks_changesizeby': out.push(`${ind}this.size += ${arg('CHANGE')};`); break;
    case 'looks_setsizeto': out.push(`${ind}this.size = ${arg('SIZE')};`); break;
    case 'looks_changeeffectby': out.push(`${ind}// 特效 ${fld('EFFECT')} += ${arg('CHANGE')}`); break;
    case 'looks_seteffectto': out.push(`${ind}// 特效 ${fld('EFFECT')} = ${arg('VALUE')}`); break;
    case 'looks_cleargraphiceffects': out.push(`${ind}// 清除图形特效`); break;
    case 'looks_gotofrontback': out.push(`${ind}// 移到${fld('FRONT_BACK') === 'front' ? '最前' : '最后'}`); break;
    case 'looks_goforwardbackwardlayers': out.push(`${ind}// 图层 ${fld('FORWARD_BACKWARD')} ${arg('NUM')}`); break;
    case 'sound_play': out.push(`${ind}console.log("[音效] ${unq(arg('SOUND'))}");`); break;
    case 'sound_playuntildone': out.push(`${ind}console.log("[音效] ${unq(arg('SOUND'))}"); await this.waitSecs(0.5);`); break;
    case 'sound_stopallsounds': out.push(`${ind}// 停止所有声音`); break;
    case 'sound_changevolumeby': out.push(`${ind}this.volume = Math.max(0, Math.min(100, this.volume + Number(${arg('VOLUME')})));`); break;
    case 'sound_setvolumeto': out.push(`${ind}this.volume = Math.max(0, Math.min(100, Number(${arg('VOLUME')})));`); break;
    case 'control_wait': out.push(`${ind}await this.waitSecs(${arg('DURATION')});`); break;
    case 'control_wait_until':
        out.push(`${ind}while (!(${jsExpr(node.inputs.CONDITION, 'bool')})) {`);
        out.push(`${ind}    await this.waitSecs(0.01);`);
        out.push(`${ind}}`);
        break;
    case 'control_repeat':
        out.push(`${ind}for (let _i = 0; _i < Math.floor(${arg('TIMES')}); _i++) {`);
        out.push(...jsBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_forever':
        out.push(`${ind}while (true) {`);
        out.push(...jsBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_repeat_until':
        out.push(`${ind}while (!(${jsExpr(node.inputs.CONDITION, 'bool')})) {`);
        out.push(...jsBody(node.sub, `${ind}    `));
        out.push(`${ind}}`);
        break;
    case 'control_if':
        out.push(`${ind}if (${jsExpr(node.inputs.CONDITION, 'bool')}) {`);
        out.push(...jsBody(node.sub, `${ind}    `));
        if (node.hasElse) {
            out.push(`${ind}} else {`);
            out.push(...jsBody(node.sub2, `${ind}    `));
        }
        out.push(`${ind}}`);
        break;
    case 'control_stop':
        if (String(fld('STOP_OPTION')) === 'this script') out.push(`${ind}return;`);
        else out.push(`${ind}this.app.sprites.forEach(s => { s.visible = true; });  // 停止全部脚本`);
        break;
    case 'control_create_clone_of': out.push(`${ind}// 克隆 ${unq(arg('CLONE_OPTION'))}`); break;
    case 'control_delete_this_clone': out.push(`${ind}this.visible = false;`); break;
    case 'event_broadcast': out.push(`${ind}this.broadcast(${jsString(unq(arg('BROADCAST_INPUT')))});`); break;
    case 'event_broadcastandwait':
        out.push(`${ind}this.broadcast(${jsString(unq(arg('BROADCAST_INPUT')))});`);
        out.push(`${ind}await this.waitSecs(0.1);`);
        break;
    case 'data_setvariableto': out.push(`${ind}this.vars[${jsString(fld('VARIABLE'))}] = ${arg('VALUE')};`); break;
    case 'data_changevariableby':
        out.push(`${ind}this.vars[${jsString(fld('VARIABLE'))}] = Number(this.vars[${jsString(fld('VARIABLE'))}] ?? 0) + Number(${arg('VALUE')});`);
        break;
    case 'data_showvariable':
    case 'data_hidevariable':
        out.push(`${ind}// ${node.op === 'data_showvariable' ? '显示' : '隐藏'}变量 ${fld('VARIABLE')}`); break;
    case 'data_addtolist':
        out.push(`${ind}if (!this.lists[${jsString(fld('LIST'))}]) this.lists[${jsString(fld('LIST'))}] = [];`);
        out.push(`${ind}this.lists[${jsString(fld('LIST'))}].push(${arg('ITEM')});`);
        break;
    case 'data_deleteoflist':
        out.push(`${ind}(this.lists[${jsString(fld('LIST'))}] || []).splice(Math.floor(${arg('INDEX')}) - 1, 1);`); break;
    case 'data_deletealloflist':
        out.push(`${ind}this.lists[${jsString(fld('LIST'))}] = [];`); break;
    case 'data_insertatlist':
        out.push(`${ind}if (!this.lists[${jsString(fld('LIST'))}]) this.lists[${jsString(fld('LIST'))}] = [];`);
        out.push(`${ind}this.lists[${jsString(fld('LIST'))}].splice(Math.floor(${arg('INDEX')}) - 1, 0, ${arg('ITEM')});`);
        break;
    case 'data_replaceitemoflist':
        out.push(`${ind}this.lists[${jsString(fld('LIST'))}][Math.floor(${arg('INDEX')}) - 1] = ${arg('ITEM')};`); break;
    case 'data_showlist':
    case 'data_hidelist':
        out.push(`${ind}// ${node.op === 'data_showlist' ? '显示' : '隐藏'}列表 ${fld('LIST')}`); break;
    case 'sensing_askandwait': out.push(`${ind}this.answer = this.ask(String(${arg('QUESTION')}));`); break;
    case 'sensing_resettimer': out.push(`${ind}this.resetTimer();`); break;
    case 'sensing_setdragmode': out.push(`${ind}// 拖动模式：${fld('DRAG_MODE')}`); break;
    default:
        out.push(`${ind}// 未支持的积木：${node.op}`);
    }
};

const keyMethod = (k, i) => ({name: `onKey_${i}`, key: String(k)});

const jsScriptPart = (spriteVar, tree, out) => {
    const keys = [];
    const msgs = [];
    tree.forEach(chain => chain.forEach(n => {
        if (n.op === 'event_whenkeypressed') keys.push(String(fieldOf(n, 'KEY_OPTION')));
        if (n.op === 'event_whenbroadcastreceived') msgs.push(String(fieldOf(n, 'BROADCAST_OPTION')));
    }));
    out.push(`    constructor(app) {`);
    out.push(`        super(app, ${jsString(spriteVar)});`);
    out.push(`        this.color = "#4c97ff";`);
    keys.forEach((k, i) => {
        const m = keyMethod(k, i + 1);
        out.push(`        this._keys[${jsString(m.key.toLowerCase())}] = this.${m.name};`);
    });
    msgs.forEach((m, i) => out.push(`        this._msgs[${jsString(m)}] = this.onBroadcast_${i + 1};`));
    out.push(`    }`);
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
        out.push(`    // ${comment}`);
        out.push(`    async ${fn}() {`);
        out.push(...jsBody(f.body, '        '));
        out.push(`    }`);
        out.push('');
    });
    if (stray.length) {
        out.push('    // 没有帽子积木的散积木');
        out.push('    async stray() {');
        out.push(...jsBody(stray, '        '));
        out.push('    }');
        out.push('');
    }
};

export const generateJavascript = project => {
    const sprites = project.filter(t => !t.isStage);
    const out = [];
    out.push('<!DOCTYPE html>');
    out.push('<html lang="zh-CN">');
    out.push('<head>');
    out.push('<meta charset="utf-8">');
    out.push('<title>FloorWarp · Ztodo 导出</title>');
    out.push('<style>');
    out.push('body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #1e1f26; }');
    out.push('canvas { border-radius: 10px; background: #ffffff; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); }');
    out.push('</style>');
    out.push('</head>');
    out.push('<body>');
    out.push('<canvas id="stage" width="480" height="360"></canvas>');
    out.push('<script>');
    out.push(RUNTIME);
    out.push('');
    if (!sprites.length) {
        out.push('// 项目里没有可转换的角色');
    } else {
        sprites.forEach((t, i) => {
            out.push(`// ---------- 角色：${t.name} ----------`);
            out.push(`class Sprite${i + 1} extends FwSprite {`);
            if (!t.tree.length) {
                out.push('    constructor(app) {');
                out.push(`        super(app, ${jsString(t.name)});`);
                out.push('    }');
            } else {
                jsScriptPart(t.name, t.tree, out);
            }
            out.push('}');
            out.push('');
        });
    }
    out.push('const app = new FwApp(document.getElementById("stage"));');
    sprites.forEach((t, i) => out.push(`app.add(new Sprite${i + 1}(app));`));
    out.push('app.startAll();');
    out.push('</script>');
    out.push('</body>');
    out.push('</html>');
    return out.join('\n') + '\n';
};
