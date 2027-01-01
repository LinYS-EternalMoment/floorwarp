import PropTypes from 'prop-types';
import React from 'react';
import ReactDOM from 'react-dom';

import {applyDofloor, describeProject, DOFLOOR_HELP, SPECS} from './dofloor.js';
import {chat, isConfigured, loadConfig, REQUEST_TIMEOUT_MS, saveConfig} from './sonar-api.js';
import {
    appendMessage,
    createChat,
    deleteChat,
    ensureActiveChat,
    getActiveChat,
    getChatState,
    isSonarTabActive,
    removeMessage,
    renameChat,
    selectChat,
    setSonarTabActive,
    subscribeChats,
    subscribeSonarTab
} from './sonar-store.js';
import styles from './sonar.css';

const getVm = () => window.vm || null;

const POS_KEY = 'fw.sonar.pos';
const CONTEXT_KEY = 'fw.sonar.includeProject';
const BALL_SIZE = 52;

/** 把悬浮球位置限制在窗口内，避免拖出屏幕后找不回来 */
const clampPos = p => {
    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 800;
    return {
        x: Math.min(Math.max(4, Math.round(p.x)), Math.max(4, w - BALL_SIZE - 4)),
        y: Math.min(Math.max(4, Math.round(p.y)), Math.max(4, h - BALL_SIZE - 4))
    };
};

const readPos = () => {
    try {
        const raw = window.localStorage.getItem(POS_KEY);
        const p = raw ? JSON.parse(raw) : null;
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return clampPos(p);
    } catch (e) {
        // 忽略
    }
    return null;
};

const readIncludeProject = () => {
    try {
        return window.localStorage.getItem(CONTEXT_KEY) !== '0';
    } catch (e) {
        return true;
    }
};

/** Sonar 的 F 标记：FloorWarp 的 F，右下角多一颗小圆点（像信号灯） */
export const SonarMark = ({size = 26}) => (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path
            d="M9.5 5.5h13a2.2 2.2 0 0 1 0 4.4h-8.8v3.9h7.4a2.2 2.2 0 0 1 0 4.4h-7.4v8.3a2.2 2.2 0 0 1-4.4 0V7.7a2.2 2.2 0 0 1 2.2-2.2z"
            fill="#ffffff"
        />
        <circle cx="24.6" cy="24" r="3.1" fill="#ffffff" />
        <circle cx="24.6" cy="24" r="1.5" fill="#5b3df5" />
    </svg>
);

const useChatState = () => {
    const [state, setState] = React.useState(getChatState);
    React.useEffect(() => subscribeChats(setState), []);
    return state;
};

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

const buildSystemPrompt = includeProject => {
    const vm = getVm();
    const project = includeProject
        ? (vm ? describeProject(vm, {maxChars: 5000}) : '（当前没有打开的项目）')
        : '（本次没有附带项目代码；如果用户要求修改积木，请提醒他勾选「附带项目代码」后再发一次）';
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

const QUICK_PROMPTS = [
    {label: '让角色动起来', text: '给当前角色加一段脚本：点击绿旗后，重复执行「移动 10 步、碰到边缘就反弹」。'},
    {label: '加说话效果', text: '点击绿旗后，让当前角色说「你好，FloorWarp！」2 秒，然后换成下一个造型。'},
    {label: '帮我检查项目', text: '帮我看看当前项目的脚本有没有明显的问题或有奇怪的地方，先不要改代码。'}
];

const copyText = text => {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
    } catch (e) {
        // 落回下面的兜底方案
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch (e) {
        ok = false;
    }
    document.body.removeChild(area);
    return ok ? Promise.resolve() : Promise.reject(new Error('复制失败'));
};

/**
 * Sonar 的对话主体。
 * variant='popup' 时是悬浮球弹出来的小窗；variant='tab' 时是「Sonar」页签整页工作区。
 * 两种形态共用同一份对话存储（sonar-store），切换后对话还在。
 */
export const SonarChat = ({variant = 'popup', vm, onClose}) => {
    const state = useChatState();
    const active = getActiveChat(state);
    const isPopup = variant === 'popup';

    const [config, setConfig] = React.useState(loadConfig);
    const [view, setView] = React.useState(() => (isConfigured(loadConfig()) ? 'chat' : 'setup'));
    const [draft, setDraft] = React.useState(config);
    const [input, setInput] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [elapsed, setElapsed] = React.useState(0);
    const [status, setStatus] = React.useState({});
    const [expanded, setExpanded] = React.useState({});
    const [chatsOpen, setChatsOpen] = React.useState(false);
    const [renameId, setRenameId] = React.useState(null);
    const [renameText, setRenameText] = React.useState('');
    const [includeProject, setIncludeProject] = React.useState(readIncludeProject);
    const [copied, setCopied] = React.useState('');
    const listRef = React.useRef(null);
    const copiedTimer = React.useRef(0);
    const runSeq = React.useRef(0);
    const waitTimer = React.useRef(0);

    const configured = isConfigured(config);
    const current = active || {id: null, title: '新对话', messages: []};
    const messages = current.messages || [];
    const chatId = current.id;

    React.useEffect(() => {
        if (configured) ensureActiveChat();
    }, [configured]);

    React.useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages.length, busy, view, chatId]);

    React.useEffect(() => {
        setStatus({});
        setExpanded({});
    }, [chatId]);

    React.useEffect(() => () => {
        window.clearTimeout(copiedTimer.current);
        window.clearInterval(waitTimer.current);
        runSeq.current += 1;
    }, []);

    React.useEffect(() => {
        window.clearInterval(waitTimer.current);
        if (!busy) return undefined;
        setElapsed(0);
        const startedAt = Date.now();
        waitTimer.current = window.setInterval(() => {
            setElapsed(Math.floor((Date.now() - startedAt) / 1000));
        }, 500);
        return () => window.clearInterval(waitTimer.current);
    }, [busy]);

    const flashCopied = key => {
        setCopied(key);
        window.clearTimeout(copiedTimer.current);
        copiedTimer.current = window.setTimeout(() => setCopied(''), 1500);
    };

    const toggleIncludeProject = next => {
        setIncludeProject(next);
        try {
            window.localStorage.setItem(CONTEXT_KEY, next ? '1' : '0');
        } catch (e) {
            // 忽略
        }
    };

    const submitConfig = () => {
        const apiKey = String(draft.apiKey || '').replace(/\s+/g, '');
        const baseUrl = String(draft.baseUrl || '').trim() || 'https://api.openai.com/v1';
        const model = String(draft.model || '').trim() || 'gpt-4o-mini';
        if (!apiKey) {
            setStatus(s => Object.assign({}, s, {setup: {ok: false, text: '请填写 API 密钥'}}));
            return;
        }
        if (!/^https?:\/\//i.test(baseUrl)) {
            setStatus(s => Object.assign({}, s, {setup: {ok: false, text: 'API 网址要以 http:// 或 https:// 开头'}}));
            return;
        }
        const next = {apiKey, baseUrl, model};
        saveConfig(next);
        setConfig(next);
        setDraft(next);
        setStatus(s => Object.assign({}, s, {setup: null}));
        setView('chat');
        ensureActiveChat();
    };

    const request = async (id, history) => {
        const run = runSeq.current + 1;
        runSeq.current = run;
        setBusy(true);
        setElapsed(0);
        let res;
        let guardTimer = 0;
        try {
            const payload = [{role: 'system', content: buildSystemPrompt(includeProject)}].concat(
                history.filter(m => m.content && m.role).map(m => ({role: m.role, content: m.content}))
            );
            const timeoutRes = new Promise(resolve => {
                guardTimer = window.setTimeout(() => resolve({
                    ok: false,
                    error: `等了 ${Math.round(REQUEST_TIMEOUT_MS / 1000)} 秒没有回应，已自动停止。可以点「重试」，或换个更快的模型（如 glm-4-flash）`
                }), REQUEST_TIMEOUT_MS + 1500);
            });
            res = await Promise.race([chat(config, payload), timeoutRes]);
        } catch (e) {
            res = {ok: false, error: String((e && e.message) || e)};
        }
        window.clearTimeout(guardTimer);
        if (runSeq.current !== run) return;
        setBusy(false);
        if (res && res.ok) {
            appendMessage(id, {role: 'assistant', content: res.content});
        } else {
            appendMessage(id, {role: 'assistant', content: '', error: (res && res.error) || '请求失败'});
        }
    };

    const stop = () => {
        if (!busy) return;
        runSeq.current += 1;
        setBusy(false);
        const activeChat = getActiveChat();
        if (activeChat) {
            appendMessage(activeChat.id, {role: 'assistant', content: '', error: '已停止这次请求，可以点「重试」重新发送'});
        }
    };

    const send = async override => {
        const text = String(override !== undefined ? override : input).trim();
        if (!text || busy) return;
        if (!isConfigured(config)) {
            setView('setup');
            return;
        }
        let target = getActiveChat();
        if (!target) {
            createChat();
            target = getActiveChat();
        }
        appendMessage(target.id, {role: 'user', content: text});
        if (override === undefined) setInput('');
        await request(target.id, getActiveChat().messages);
    };

    const retry = async index => {
        const current = getActiveChat();
        if (!current || busy) return;
        const history = current.messages.slice(0, index);
        removeMessage(current.id, index);
        await request(current.id, history);
    };

    /** 最后一条是用户消息却没有回复（上次被关掉或中断）：一键重发 */
    const resendLast = async () => {
        const current = getActiveChat();
        if (!current || busy) return;
        await request(current.id, current.messages);
    };

    const applyCode = (key, block) => {
        const targetVm = vm || getVm();
        if (!targetVm) {
            setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: '现在还没有打开项目，Sonar 读不到积木'}}));
            return false;
        }
        try {
            const target = resolveTarget(targetVm, block.hint);
            if (!target) {
                setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: `找不到角色「${block.hint}」`}}));
                return false;
            }
            applyDofloor(targetVm, target.id, block.code);
            setStatus(s => Object.assign({}, s, {[key]: {ok: true, text: `已写入「${targetName(target)}」的积木`}}));
            return true;
        } catch (e) {
            setStatus(s => Object.assign({}, s, {[key]: {ok: false, text: String((e && e.message) || e)}}));
            return false;
        }
    };

    const codeBlocksOf = () => {
        const list = [];
        messages.forEach((m, i) => {
            if (m.role !== 'assistant' || !m.content) return;
            parseMessage(m.content).forEach((p, j) => {
                if (p.type === 'code') list.push({key: `${i}:${j}`, block: p});
            });
        });
        return list;
    };

    const applyAll = () => {
        codeBlocksOf().forEach(item => applyCode(item.key, item.block));
    };

    const copyMessage = (key, text) => {
        copyText(text).then(() => flashCopied(key)).catch(() => flashCopied('fail'));
    };

    const startRename = item => {
        setRenameId(item.id);
        setRenameText(item.title);
    };

    const commitRename = () => {
        if (renameId) renameChat(renameId, renameText);
        setRenameId(null);
    };

    const renderForm = () => (
        <form
            className={styles.form}
            onSubmit={e => {
                e.preventDefault();
                submitConfig();
            }}
        >
            <div className={styles.formTitle}>{configured ? 'API 设置' : '请输入 API 密钥'}</div>
            <div className={styles.formHint}>
                首次使用 Sonar 需要先连接一个 AI 服务：支持 OpenAI 兼容接口（OpenAI、DeepSeek、智谱、通义千问、Kimi 等）。
                密钥只保存在这台电脑上，粘贴时多带出的空格会自动去掉。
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
                <span className={styles.fieldHint}>
                    智谱推荐 glm-4-flash（响应快）；GLM-4.7-Flash 免费但高峰期容易排队或提示访问量过大。
                </span>
            </label>
            {status.setup ? (
                <div className={status.setup.ok ? styles.ok : styles.err}>{status.setup.text}</div>
            ) : null}
            <div className={styles.formActions}>
                <button className={styles.primaryBtn} type="submit">{configured ? '保存并返回对话' : '初始化并开始对话'}</button>
                {configured && view === 'setup' ? (
                    <button
                        className={styles.ghostBtn}
                        type="button"
                        onClick={() => {
                            setDraft(config);
                            setStatus(s => Object.assign({}, s, {setup: null}));
                            setView('chat');
                        }}
                    >返回对话</button>
                ) : null}
            </div>
        </form>
    );

    const renderChatItem = item => (
        <div
            key={item.id}
            className={item.id === chatId ? styles.chatItemActive : styles.chatItem}
        >
            {renameId === item.id ? (
                <input
                    autoFocus
                    className={styles.chatRename}
                    value={renameText}
                    onBlur={commitRename}
                    onChange={e => setRenameText(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') setRenameId(null);
                    }}
                />
            ) : (
                <button
                    className={styles.chatPick}
                    title={`${item.title}（双击重命名）`}
                    type="button"
                    onClick={() => {
                        selectChat(item.id);
                        setChatsOpen(false);
                    }}
                    onDoubleClick={() => startRename(item)}
                >
                    <span className={styles.chatPickTitle}>{item.title}</span>
                    <span className={styles.chatPickSub}>{item.messages.length} 条消息</span>
                </button>
            )}
            <button
                className={styles.chatIconBtn}
                title="重命名对话"
                type="button"
                onClick={() => startRename(item)}
            >✎</button>
            <button
                className={styles.chatIconBtn}
                title="删除对话"
                type="button"
                onClick={() => deleteChat(item.id)}
            >×</button>
        </div>
    );

    const renderSide = () => (
        <aside className={styles.side}>
            <div className={styles.brand}>
                <span className={styles.mark}><SonarMark size={22} /></span>
                <div className={styles.brandText}>
                    <div className={styles.brandTitle}>Sonar</div>
                    <div className={styles.brandSub}>AI 编程助手</div>
                </div>
            </div>
            <button
                className={styles.newChatBtn}
                type="button"
                onClick={() => {
                    createChat();
                    setView('chat');
                }}
            >＋ 新对话</button>
            <div className={styles.sideLabel}>历史对话</div>
            <div className={styles.sideScroll}>
                {state.chats.length ? state.chats.map(renderChatItem) : (
                    <div className={styles.sideEmpty}>还没有对话，点上面「新对话」开始。</div>
                )}
            </div>
            <div className={styles.sideFoot}>
                {configured ? `模型 · ${config.model || 'gpt-4o-mini'}` : '还没有配置 API'}
            </div>
        </aside>
    );

    const renderPopupTop = () => (
        <div className={styles.popTop}>
            <button
                className={styles.popChatsBtn}
                type="button"
                onClick={() => setChatsOpen(v => !v)}
            >对话{state.chats.length ? ` (${state.chats.length})` : ''} ▾</button>
            <span className={styles.popTitle} title={current.title}>{current.title}</span>
            <button
                className={styles.popNewBtn}
                type="button"
                onClick={() => {
                    createChat();
                    setChatsOpen(false);
                    setView('chat');
                }}
            >＋ 新对话</button>
            {chatsOpen ? (
                <div className={styles.popList}>
                    {state.chats.length ? state.chats.map(renderChatItem) : (
                        <div className={styles.sideEmpty}>还没有对话</div>
                    )}
                </div>
            ) : null}
        </div>
    );

    const renderNeedSetup = () => (
        <div className={styles.needSetup}>
            <div className={styles.needTitle}>先配置 API 密钥</div>
            <div className={styles.needText}>
                Sonar 还没有连接到 AI 服务。填好 API 密钥和 API 网址后，才能开始对话和修改积木。
            </div>
            <button
                className={styles.primaryBtn}
                type="button"
                onClick={() => {
                    setDraft(config);
                    setView('setup');
                }}
            >去填写</button>
        </div>
    );

    const renderMessages = () => (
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
                if (m.role === 'user') {
                    return (
                        <div key={i} className={styles.msgUser}>
                            <div className={styles.msgText}>{m.content}</div>
                        </div>
                    );
                }
                return (
                    <div key={i} className={styles.msgAi}>
                        {m.error ? (
                            <React.Fragment>
                                <div className={styles.err}>{m.error}</div>
                                <div className={styles.msgActions}>
                                    <button
                                        className={styles.linkBtn}
                                        disabled={busy}
                                        type="button"
                                        onClick={() => retry(i)}
                                    >重试</button>
                                </div>
                            </React.Fragment>
                        ) : null}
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
                                        >写入积木</button>
                                    </div>
                                    {expanded[codeKey] ? (
                                        <pre
                                            className={styles.code}
                                            onClick={() => setExpanded(e => Object.assign({}, e, {[codeKey]: false}))}
                                        >{p.code}</pre>
                                    ) : (
                                        <div
                                            className={styles.codeMore}
                                            onClick={() => setExpanded(e => Object.assign({}, e, {[codeKey]: true}))}
                                        >展开查看（{p.code.split('\n').length} 行）</div>
                                    )}
                                    {st ? (
                                        <div className={st.ok ? styles.ok : styles.err}>{st.text}</div>
                                    ) : null}
                                </div>
                            );
                        })}
                        {m.content ? (
                            <div className={styles.msgActions}>
                                <button
                                    className={styles.linkBtn}
                                    type="button"
                                    onClick={() => copyMessage(key, m.content)}
                                >{copied === key ? '已复制' : '复制'}</button>
                            </div>
                        ) : null}
                    </div>
                );
            })}
            {busy ? (
                <div className={styles.msgAi}>
                    <div className={styles.thinkingRow}>
                        <span className={styles.spinner} />
                        <span>Sonar 正在思考… {elapsed > 0 ? `${elapsed} 秒` : ''}</span>
                    </div>
                    <div className={styles.thinkHint}>
                        最多等 {Math.round(REQUEST_TIMEOUT_MS / 1000)} 秒会自动停止，也可以点输入框旁的「停止」
                    </div>
                </div>
            ) : null}
            {!busy && messages.length > 0 && messages[messages.length - 1].role === 'user' ? (
                <div className={styles.noticeBar}>
                    <span>最后一条消息还没有收到回复（可能上次被中断了）</span>
                    <button className={styles.linkBtn} type="button" onClick={resendLast}>重新发送</button>
                </div>
            ) : null}
        </div>
    );

    const renderComposer = () => (
        <div className={styles.composer}>
            <textarea
                className={styles.textarea}
                value={input}
                placeholder="告诉 Sonar 你想怎么改（Enter 发送，Shift+Enter 换行）"
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (busy) return;
                        send();
                    }
                }}
            />
            {busy ? (
                <button
                    className={`${styles.sendBtn} ${styles.stopBtn}`}
                    type="button"
                    onClick={stop}
                >停止</button>
            ) : (
                <button
                    className={styles.sendBtn}
                    disabled={!input.trim() || !configured}
                    type="button"
                    onClick={() => send()}
                >发送</button>
            )}
        </div>
    );

    const renderSuggestions = () => (
        <div className={styles.suggestRow}>
            {QUICK_PROMPTS.map(item => (
                <button
                    key={item.label}
                    className={styles.suggestChip}
                    disabled={busy}
                    title={item.text}
                    type="button"
                    onClick={() => send(item.text)}
                >{item.label}</button>
            ))}
        </div>
    );

    const renderChat = () => {
        if (!configured) return renderNeedSetup();
        const blocks = codeBlocksOf();
        return (
            <React.Fragment>
                {blocks.length > 1 ? (
                    <div className={styles.batchBar}>
                        <span className={styles.batchText}>回复里共有 {blocks.length} 段积木代码</span>
                        <button className={styles.batchBtn} type="button" onClick={applyAll}>全部写入积木</button>
                    </div>
                ) : null}
                {renderMessages()}
                {messages.length === 0 && !busy ? renderSuggestions() : null}
                {renderComposer()}
            </React.Fragment>
        );
    };

    if (isPopup) {
        return (
            <div className={styles.popupWrap}>
                <div className={styles.header}>
                    <span className={styles.headerMark}><SonarMark size={18} /></span>
                    <span className={styles.headerTitle}>Sonar</span>
                    <span className={styles.headerSub}>
                        {view === 'chat' ? 'AI 编程助手' : (configured ? 'API 设置' : '首次使用')}
                    </span>
                    {configured ? (
                        <button
                            className={styles.iconBtn}
                            type="button"
                            title={view === 'setup' ? '返回对话' : '设置'}
                            onClick={() => {
                                setDraft(config);
                                setView(view === 'setup' ? 'chat' : 'setup');
                            }}
                        >{view === 'setup' ? '←' : '⚙'}</button>
                    ) : null}
                    {onClose ? (
                        <button
                            className={styles.iconBtn}
                            type="button"
                            title="关闭"
                            onClick={onClose}
                        >×</button>
                    ) : null}
                </div>
                {view === 'chat' && configured ? renderPopupTop() : null}
                {view === 'chat' ? renderChat() : renderForm()}
            </div>
        );
    }

    return (
        <div className={styles.tabWrap}>
            {renderSide()}
            <section className={styles.main}>
                <div className={styles.topbar}>
                    <span className={styles.topTitle} title={current.title}>
                        {configured ? current.title : 'Sonar'}
                    </span>
                    {configured ? (
                        <span className={styles.topMeta}>模型 · {config.model || 'gpt-4o-mini'}</span>
                    ) : null}
                    <span className={styles.topSpacer} />
                    <label className={styles.toggle} title="发送时把当前项目里所有角色的积木代码一起带给 Sonar">
                        <input
                            checked={includeProject}
                            type="checkbox"
                            onChange={e => toggleIncludeProject(e.target.checked)}
                        />
                        <span>附带项目代码</span>
                    </label>
                    {view === 'chat' ? (
                        <button
                            className={styles.barBtn}
                            type="button"
                            onClick={() => {
                                setDraft(config);
                                setStatus(s => Object.assign({}, s, {setup: null}));
                                setView('setup');
                            }}
                        >{configured ? 'API 设置' : '填写 API 密钥'}</button>
                    ) : (
                        <button
                            className={styles.barBtn}
                            type="button"
                            onClick={() => {
                                setDraft(config);
                                setView('chat');
                            }}
                        >← 返回对话</button>
                    )}
                </div>
                {view === 'chat' ? renderChat() : renderForm()}
            </section>
        </div>
    );
};

SonarChat.propTypes = {
    variant: PropTypes.string,
    vm: PropTypes.object,
    onClose: PropTypes.func
};

/** 「Sonar」页签：像 Ztodo 一样嵌在工作区里；打开时隐藏悬浮球，关掉后恢复 */
export const SonarPanel = ({vm}) => {
    React.useEffect(() => {
        setSonarTabActive(true);
        return () => setSonarTabActive(false);
    }, []);
    return (
        <div className={styles.tabHost}>
            <SonarChat variant="tab" vm={vm} />
        </div>
    );
};

SonarPanel.propTypes = {
    vm: PropTypes.object
};

/** 悬浮球 + 弹出面板（挂在 body 上，不属于任何外壳布局） */
const SonarOverlay = () => {
    const [open, setOpen] = React.useState(false);
    const [pos, setPos] = React.useState(readPos);
    const [tabHidden, setTabHidden] = React.useState(isSonarTabActive);
    const dragRef = React.useRef(null);

    React.useEffect(() => subscribeSonarTab(active => {
        setTabHidden(active);
        if (active) setOpen(false);
    }), []);

    React.useEffect(() => {
        const onResize = () => setPos(prev => (prev ? clampPos(prev) : prev));
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    if (tabHidden) return null;

    const handleBallDown = e => {
        if (e.button !== undefined && e.button !== 0) return;
        const rect = e.currentTarget.getBoundingClientRect();
        dragRef.current = {
            sx: e.clientX,
            sy: e.clientY,
            ox: rect.left,
            oy: rect.top,
            moved: false,
            pid: e.pointerId
        };
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch (err) {
            // 忽略
        }
    };

    const handleBallMove = e => {
        const d = dragRef.current;
        if (!d) return;
        const dx = e.clientX - d.sx;
        const dy = e.clientY - d.sy;
        if (!d.moved && Math.sqrt(dx * dx + dy * dy) < 5) return;
        d.moved = true;
        setPos(clampPos({x: d.ox + dx, y: d.oy + dy}));
    };

    const handleBallUp = e => {
        const d = dragRef.current;
        dragRef.current = null;
        if (!d) return;
        try {
            e.currentTarget.releasePointerCapture(d.pid);
        } catch (err) {
            // 忽略
        }
        if (d.moved) {
            const rect = e.currentTarget.getBoundingClientRect();
            const next = clampPos({x: rect.left, y: rect.top});
            setPos(next);
            try {
                window.localStorage.setItem(POS_KEY, JSON.stringify(next));
            } catch (err) {
                // 忽略
            }
        } else {
            setOpen(prev => !prev);
        }
    };

    const rootStyle = pos ? {left: pos.x, top: pos.y, right: 'auto', bottom: 'auto'} : undefined;
    const panelStyle = {};
    if (pos) {
        if (pos.x < 420) {
            panelStyle.left = 0;
            panelStyle.right = 'auto';
        } else {
            panelStyle.right = 0;
            panelStyle.left = 'auto';
        }
        if (pos.y < 380) {
            panelStyle.top = 64;
            panelStyle.bottom = 'auto';
        }
    }

    return (
        <div className={styles.root} style={rootStyle}>
            {open ? (
                <div className={styles.panel} style={panelStyle}>
                    <SonarChat variant="popup" onClose={() => setOpen(false)} />
                </div>
            ) : null}
            <button
                className={styles.ball}
                type="button"
                title="Sonar AI 编程助手（可拖动）"
                onPointerDown={handleBallDown}
                onPointerMove={handleBallMove}
                onPointerUp={handleBallUp}
                onPointerCancel={() => {
                    dragRef.current = null;
                }}
            >
                <SonarMark size={26} />
            </button>
        </div>
    );
};

let mounted = false;

/** 把 Sonar 悬浮球挂到 body 上（独立 fixed 浮层，不嵌进任何外壳布局） */
export const mountSonar = () => {
    if (mounted || typeof document === 'undefined') return;
    mounted = true;
    const host = document.createElement('div');
    host.id = 'fw-sonar-host';
    document.body.appendChild(host);
    ReactDOM.render(<SonarOverlay />, host);
};

export default SonarPanel;
