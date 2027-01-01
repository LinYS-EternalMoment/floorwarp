import React from 'react';
import ReactDOM from 'react-dom';

import {applyDofloor, describeProject, DOFLOOR_HELP, SPECS} from './dofloor.js';
import {chat, isConfigured, loadConfig, saveConfig} from './sonar-api.js';
import styles from './sonar.css';

const getVm = () => window.vm || null;

/** Sonar 的 F 标记：FloorWarp 的 F，右下角多一颗小圆点（像信号灯） */
const SonarMark = ({size = 26}) => (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path
            d="M9.5 5.5h13a2.2 2.2 0 0 1 0 4.4h-8.8v3.9h7.4a2.2 2.2 0 0 1 0 4.4h-7.4v8.3a2.2 2.2 0 0 1-4.4 0V7.7a2.2 2.2 0 0 1 2.2-2.2z"
            fill="#ffffff"
        />
        <circle cx="24.6" cy="24" r="3.1" fill="#ffffff" />
        <circle cx="24.6" cy="24" r="1.5" fill="#5b3df5" />
    </svg>
);

const bubbleText = content => {
    // 中文全角引号不参与匹配，直接按英文代码围栏切块
    const blocks = [];
    const re = /```dofloor[ \t]*([^\n`]*)\n([\s\S]*?)```/g;
    let last = 0;
    let m = re.exec(content);
    while (m) {
        if (m.index > last) blocks.push({type: 'text', text: content.slice(last, m.index)});
        blocks.push({type: 'code', hint: m[1].trim(), code: m[2].replace(/\s+$/, '')});
        last = m.index + m[0].length;
        m = re.exec(content);
    }
    if (last < content.length) blocks.push({type: 'text', text: content.slice(last)});
    return blocks;
};

const blockCache = new Map();
const parseMessage = content => {
    if (!content) return [];
    if (blockCache.has(content)) return blockCache.get(content);
    const parts = bubbleText(content);
    blockCache.set(content, parts);
    return parts;
};

const specList = kinds => SPECS.filter(s => kinds.indexOf(s.kind) !== -1).map(s => s.zh).join('\n');

const buildSystemPrompt = () => {
    const vm = getVm();
    const project = vm ? describeProject(vm, {maxChars: 16000}) : '（当前没有打开的项目）';
    return [
        '你是 Sonar，FloorWarp（Scratch 3 的桌面改版）内置的 AI 编程助手。',
        '你能读懂用户项目里的积木，并把它改写成积木写回去。项目代码用 dofloor 文本语言表示：',
        DOFLOOR_HELP,
        '',
        '规则：',
        '1. 想修改某个角色的代码时，在回复里给出一个代码块，第一行写 ```dofloor 角色名，接着是这个角色“完整”的全部脚本，最后用 ``` 收尾。应用时会整体替换该角色现有的积木，所以没让改的脚本也要原样带上。',
        '2. 角色名必须和下面项目里出现的名字一模一样；不写角色名默认改当前选中的角色。',
        '2.1. 每个「当…」帽子积木另起一段脚本；同一段脚本的积木连续写，段与段之间空一行。',
        '3. 只使用下面列出的积木写法，不要自创积木；不认识的积木不要用。',
        '4. 回答用简洁的中文，先说要改什么，再给代码块。',
        '',
        '可用的语句积木（帽子 / 普通 / 带子栈）：',
        specList(['hat', 'stack', 'cblock']),
        '',
        '可用的值积木（写在圆括号里）：',
        specList(['reporter', 'bool']),
        '',
        '项目代码：',
        project
    ].join('\n');
};

const resolveTarget = (vm, hint) => {
    const raw = String(hint || '').trim().replace(/^[\[（(【]|[\]）)】]$/g, '').trim();
    if (!raw || raw === '当前角色' || raw === 'current' || raw === '当前') return vm.editingTarget;
    const stage = vm.runtime.getTargetForStage();
    if (raw === '舞台' || raw.toLowerCase() === 'stage') return stage;
    const targets = vm.runtime.targets;
    const exact = targets.find(t => t.sprite && t.sprite.name === raw);
    if (exact) return exact;
    return targets.find(t => t.sprite && t.sprite.name && t.sprite.name.toLowerCase() === raw.toLowerCase());
};

const targetName = target => (target.isStage ? '舞台' : (target.sprite ? target.sprite.name : '角色'));

const Sonar = () => {
    const [open, setOpen] = React.useState(false);
    const [config, setConfig] = React.useState(loadConfig);
    const [draft, setDraft] = React.useState(config);
    const [view, setView] = React.useState(() => (isConfigured(loadConfig()) ? 'chat' : 'setup'));
    const [messages, setMessages] = React.useState([]);
    const [input, setInput] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [status, setStatus] = React.useState({});
    const [expanded, setExpanded] = React.useState({});
    const listRef = React.useRef(null);

    React.useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages, busy, open, view]);

    const toggleBall = () => {
        setOpen(prev => {
            const next = !prev;
            if (next) {
                const cfg = loadConfig();
                setConfig(cfg);
                setDraft(cfg);
                if (!isConfigured(cfg)) setView('setup');
            }
            return next;
        });
    };

    const submitConfig = () => {
        const next = {
            apiKey: String(draft.apiKey || '').trim(),
            baseUrl: String(draft.baseUrl || '').trim(),
            model: String(draft.model || '').trim() || 'gpt-4o-mini'
        };
        if (!next.apiKey || !next.baseUrl) {
            setStatus(s => Object.assign({}, s, {setup: {ok: false, text: '请输入 API 密钥'}}));
            return;
        }
        saveConfig(next);
        setConfig(next);
        setDraft(next);
        setStatus(s => Object.assign({}, s, {setup: null}));
        setView('chat');
        if (!messages.length) {
            setMessages([{
                role: 'assistant',
                content: 'Sonar 已初始化。我能读当前项目的积木代码，也能把改好的代码写回积木——用 dofloor 文本写。\n想加什么、改什么，直接说。'
            }]);
        }
    };

    const send = async () => {
        const text = input.trim();
        if (!text || busy) return;
        const history = messages.concat([{role: 'user', content: text}]);
        setMessages(history);
        setInput('');
        setBusy(true);
        const payload = [{role: 'system', content: buildSystemPrompt()}].concat(
            history.filter(m => m.content).map(m => ({role: m.role, content: m.content}))
        );
        const res = await chat(config, payload);
        setBusy(false);
        if (res.ok) {
            setMessages(prev => prev.concat([{role: 'assistant', content: res.content}]));
        } else {
            setMessages(prev => prev.concat([{role: 'assistant', content: '', error: res.error}]));
        }
    };

    const applyCode = (key, block) => {
        const vm = getVm();
        if (!vm) {
            setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: '现在还没有打开项目，Sonar 读不到积木'}}));
            return;
        }
        try {
            const target = resolveTarget(vm, block.hint);
            if (!target) {
                setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: `找不到角色「${block.hint}」`}}));
                return;
            }
            applyDofloor(vm, target.id, block.code);
            setStatus(s => Object.assign({}, s, {[key]: {ok: true, text: `已写入「${targetName(target)}」的积木`}}));
        } catch (e) {
            setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: String((e && e.message) || e)}}));
        }
    };

    const renderForm = () => (
        <form
            className={styles.form}
            onSubmit={e => {
                e.preventDefault();
                submitConfig();
            }}
        >
            <div className={styles.formTitle}>请输入 API 密钥</div>
            <div className={styles.formHint}>
                支持 OpenAI 兼容接口（OpenAI、DeepSeek、通义千问、Kimi 等）。密钥只保存在这台电脑上。
            </div>
            <label className={styles.field}>
                <span className={styles.fieldLabel}>API 密钥</span>
                <input
                    className={styles.input}
                    type="password"
                    value={draft.apiKey}
                    placeholder="sk-..."
                    autoComplete="off"
                    onChange={e => setDraft(Object.assign({}, draft, {apiKey: e.target.value}))}
                />
            </label>
            <label className={styles.field}>
                <span className={styles.fieldLabel}>API 网址</span>
                <input
                    className={styles.input}
                    type="text"
                    value={draft.baseUrl}
                    placeholder="https://api.openai.com/v1"
                    autoComplete="off"
                    onChange={e => setDraft(Object.assign({}, draft, {baseUrl: e.target.value}))}
                />
            </label>
            <label className={styles.field}>
                <span className={styles.fieldLabel}>模型</span>
                <input
                    className={styles.input}
                    type="text"
                    value={draft.model}
                    placeholder="gpt-4o-mini"
                    autoComplete="off"
                    onChange={e => setDraft(Object.assign({}, draft, {model: e.target.value}))}
                />
            </label>
            {status.setup ? (
                <div className={status.setup.ok ? styles.ok : styles.err}>{status.setup.text}</div>
            ) : null}
            <button className={styles.primaryBtn} type="submit">初始化</button>
        </form>
    );

    const renderChat = () => (
        <React.Fragment>
            <div className={styles.messages} ref={listRef}>
                {messages.length === 0 ? (
                    <div className={styles.empty}>
                        告诉 Sonar 你想让哪个角色做什么，<br />
                        它会把改好的积木代码写回来，你点「写入积木」就生效。
                    </div>
                ) : null}
                {messages.map((m, i) => {
                    const key = `m${i}`;
                    const parts = m.content ? parseMessage(m.content) : [];
                    return (
                        <div key={i} className={m.role === 'user' ? styles.msgUser : styles.msgAi}>
                            {m.error ? <div className={styles.err}>{m.error}</div> : null}
                            {!m.content && !m.error ? <div className={styles.msgText}>…</div> : null}
                            {parts.map((p, j) => {
                                if (p.type === 'text') {
                                    return (
                                        <div key={j} className={styles.msgText}>{p.text.trim()}</div>
                                    );
                                }
                                const codeKey = `${key}:${j}`;
                                const st = status[codeKey];
                                return (
                                    <div key={j} className={styles.codeCard}>
                                        <div className={styles.codeHead}>
                                            <span className={styles.codeTitle}>
                                                dofloor · {p.hint || '当前角色'}
                                            </span>
                                            <button
                                                className={styles.codeBtn}
                                                type="button"
                                                onClick={() => applyCode(codeKey, p)}
                                            >
                                                写入积木
                                            </button>
                                        </div>
                                        {expanded[codeKey] ? (
                                            <pre
                                                className={styles.code}
                                                onClick={() => setExpanded(e => Object.assign({}, e, {[codeKey]: false}))}
                                            >
                                                {p.code}
                                            </pre>
                                        ) : (
                                            <div
                                                className={styles.codeMore}
                                                onClick={() => setExpanded(e => Object.assign({}, e, {[codeKey]: true}))}
                                            >
                                                展开查看（{p.code.split('\n').length} 行）
                                            </div>
                                        )}
                                        {st ? (
                                            <div className={st.ok ? styles.ok : styles.err}>{st.text}</div>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    );
                })}
                {busy ? (
                    <div className={styles.msgAi}>
                        <div className={styles.msgText}>Sonar 正在思考…</div>
                    </div>
                ) : null}
            </div>
            <div className={styles.composer}>
                <textarea
                    className={styles.textarea}
                    value={input}
                    placeholder="告诉 Sonar 你想怎么改（Enter 发送，Shift+Enter 换行）"
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            send();
                        }
                    }}
                />
                <button
                    className={styles.sendBtn}
                    type="button"
                    disabled={busy || !input.trim()}
                    onClick={send}
                >
                    发送
                </button>
            </div>
        </React.Fragment>
    );

    return (
        <div className={styles.root}>
            {open ? (
                <div className={styles.panel}>
                    <div className={styles.header}>
                        <span className={styles.headerMark}><SonarMark size={18} /></span>
                        <span className={styles.headerTitle}>Sonar</span>
                        <span className={styles.headerSub}>
                            {view === 'chat' ? 'AI 编程助手' : '首次使用'}
                        </span>
                        {isConfigured(config) ? (
                            <button
                                className={styles.iconBtn}
                                type="button"
                                title="设置"
                                onClick={() => {
                                    setDraft(config);
                                    setView(view === 'setup' ? 'chat' : 'setup');
                                }}
                            >
                                ⚙
                            </button>
                        ) : null}
                        <button
                            className={styles.iconBtn}
                            type="button"
                            title="关闭"
                            onClick={() => setOpen(false)}
                        >
                            ×
                        </button>
                    </div>
                    {view === 'chat' ? renderChat() : renderForm()}
                </div>
            ) : null}
            <button
                className={styles.ball}
                type="button"
                title="Sonar AI 编程助手"
                onClick={toggleBall}
            >
                <SonarMark size={26} />
            </button>
        </div>
    );
};

let mounted = false;

/** 把 Sonar 挂到 body 上（独立 fixed 浮层，不嵌进任何外壳布局） */
export const mountSonar = () => {
    if (mounted || typeof document === 'undefined') return;
    mounted = true;
    const host = document.createElement('div');
    host.id = 'fw-sonar-host';
    document.body.appendChild(host);
    ReactDOM.render(<Sonar />, host);
};

export default Sonar;
