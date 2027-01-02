import PropTypes from 'prop-types';
import React from 'react';
import ReactDOM from 'react-dom';

import {applyDofloor, describeProject, DOFLOOR_HELP, SPECS} from './dofloor.js';
import {chat, isConfigured, loadConfig, REQUEST_TIMEOUT_MS, saveConfig} from './sonar-api.js';
import {
    appendMessage,
    clearChatMessages,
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
import {
    buildWorkspaceContext,
    diffStat,
    extractMentions,
    parseMessageParts,
    workspaceAvailable,
    wsAppend,
    wsExec,
    wsInfo,
    wsList,
    wsMkdir,
    wsRead,
    wsRemove,
    wsWrite
} from './sonar-workspace.js';
import {createDemoProject, runFileTreeSelfTest} from './sonar-filetest.js';
import {fwFiles} from '../system-bridge.js';
import styles from './sonar.css';

const getVm = () => window.vm || null;

const POS_KEY = 'fw.sonar.pos';
const CONTEXT_KEY = 'fw.sonar.includeProject';
const MODE_KEY = 'fw.sonar.mode';
const BALL_SIZE = 52;

const API_PRESETS = [
    {name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash'},
    {name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat'},
    {name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini'},
    {name: 'Kimi', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k'},
    {name: '通义千问', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus'}
];

const MODES = [
    {id: 'agent', label: '执行', tip: '可以给积木代码、写入/删除文件、执行命令，由你点按钮应用'},
    {id: 'ask', label: '问答', tip: '只解释、分析和给建议，不输出可执行操作块'},
    {id: 'plan', label: '规划', tip: '先拆解步骤、文件清单与实现方案，不直接改代码'}
];

const readMode = () => {
    try {
        const m = window.localStorage.getItem(MODE_KEY);
        if (MODES.some(x => x.id === m)) return m;
    } catch (e) {
        // 忽略
    }
    return 'agent';
};

const saveMode = mode => {
    try {
        window.localStorage.setItem(MODE_KEY, mode);
    } catch (e) {
        // 忽略
    }
};

const slashHelp = [
    '可用斜杠命令：',
    '/help                    查看命令列表',
    '/new                     新建对话',
    '/clear                   清空当前对话的消息',
    '/rename <标题>           重命名当前对话',
    '/mode <agent|ask|plan>   切换工作模式',
    '/model <模型名>          切换模型（保存到 API 设置）',
    '/api                     打开 API 设置',
    '/files [目录]            列出工作区文件',
    '/tree [目录]             显示项目树',
    '/read <路径>             读取文件（并附加到上下文）',
    '/search <关键词>         在工作区中搜索内容',
    '/exec <命令>             在项目根目录运行终端命令',
    '/root [路径|reset|choose] 查看 / 设置项目根目录',
    '/export                  导出当前对话为 Markdown 文件',
    '',
    '输入 @ 可以引用工作区文件，例如 @src/main.gd，让 Sonar 读取后再回答。'
].join('\n');

/** 把文件路径列表折叠成树，供工作区浏览器渲染 */
const buildFileTree = paths => {
    const root = {name: '', path: '', type: 'dir', children: []};
    const dirMap = new Map([['', root]]);
    const ensureDir = dir => {
        if (dirMap.has(dir)) return dirMap.get(dir);
        const idx = dir.lastIndexOf('/');
        const parent = idx >= 0 ? dir.slice(0, idx) : '';
        const node = {name: idx >= 0 ? dir.slice(idx + 1) : dir, path: dir, type: 'dir', children: []};
        const parentNode = ensureDir(parent);
        parentNode.children.push(node);
        dirMap.set(dir, node);
        return node;
    };
    for (const raw of paths) {
        const path = String(raw || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        if (!path) continue;
        const idx = path.lastIndexOf('/');
        const parent = idx >= 0 ? path.slice(0, idx) : '';
        const parentNode = ensureDir(parent);
        parentNode.children.push({name: idx >= 0 ? path.slice(idx + 1) : path, path, type: 'file', children: []});
    }
    const sortNode = node => {
        node.children.sort((a, b) => {
            if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
            return a.name.localeCompare(b.name, 'zh-CN');
        });
        node.children.forEach(child => {
            if (child.type === 'dir') sortNode(child);
        });
        return node;
    };
    return sortNode(root);
};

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

const blockCache = new Map();
const parseMessage = content => {
    if (!content) return [];
    if (blockCache.has(content)) return blockCache.get(content);
    const parts = parseMessageParts(content);
    blockCache.set(content, parts);
    return parts;
};

const specList = kinds => SPECS.filter(s => kinds.indexOf(s.kind) !== -1).map(s => s.zh).join('\n');

const buildSystemPrompt = async ({includeProject, mode, refs = []}) => {
    const vm = getVm();
    const project = includeProject
        ? (vm ? describeProject(vm, {maxChars: 5000}) : '（当前没有打开的项目）')
        : '（本次没有附带项目代码；如果用户要求修改积木，请提醒他勾选「附带项目代码」后再发一次）';
    const workspace = await buildWorkspaceContext({refs, includeList: true});
    const modeInfo = MODES.find(m => m.id === mode) || MODES[0];
    const lines = [
        '你是 Sonar，FloorWarp（Scratch 3 的桌面改版）内置的 AI 编程助手，工作方式参考现代 AI IDE（Qoder / Trae / CodeBuddy）。',
        `当前工作模式：${modeInfo.label}（${modeInfo.tip}）`,
        '',
        '一、积木代码（dofloor）：你能读懂用户项目里的积木，并把它改写成积木写回去。项目代码用 dofloor 文本语言表示：',
        DOFLOOR_HELP,
        '',
        '修改积木的规则：',
        '1. 想修改某个角色的代码时，在回复里给出一个代码块，第一行写 ```dofloor 角色名，接着是这个角色“完整”的全部脚本，最后用 ``` 收尾。应用时会整体替换该角色现有的积木，所以没让改的脚本也要原样带上。',
        '2. 角色名必须和下面项目里出现的名字一模一样；不写角色名默认改当前选中的角色。每个「当…」帽子积木另起一段脚本；同一段脚本的积木连续写，段与段之间空一行。',
        '3. 只使用下面列出的积木写法，不要自创积木；不认识的积木不要用。',
        '',
        '可用的语句积木（帽子 / 普通 / 带子栈）：',
        specList(['hat', 'stack', 'cblock']),
        '',
        '可用的值积木（写在圆括号里）：',
        specList(['reporter', 'bool']),
        '',
        '二、工作区文件操作块（只有「执行」模式可使用）：',
        '要写入或整体修改项目树里的文件时，用 file 块，必须写相对路径：',
        '```file path=src/main.gd',
        '完整文件内容（覆盖写入）',
        '```',
        '要在文件末尾追加内容时：```append path=notes.txt',
        '追加内容',
        '```',
        '删除文件时：```delete path=temp.txt',
        '```',
        '要执行一条终端命令时：```exec',
        'npm test',
        '```',
        '规则：文件路径一律相对项目根目录；修改已有文件优先给完整 file 块；不要写路径穿越（..）或根目录之外的路径；一次可以给多个操作块，用户会在界面上逐个确认后应用，所以要在正文里先说清楚每个块改什么。',
        '',
        '三、模式要求：',
        '- 执行模式（agent）：可以输出 dofloor、file、append、delete、exec 操作块；用户要求改积木或文件时，直接给对应操作块，并用一两句中文说明改了什么。',
        '- 问答模式（ask）：只解释、分析、给建议，不要输出任何操作块。',
        '- 规划模式（plan）：先列分步计划、涉及文件和验收方式，不要输出可直接运行的代码块或操作块。',
        '',
        '四、回复风格（必须严格遵守）：',
        '- 直接说结论、直接回答问题、直接给操作块；不要用“已收到”“好的，已收到您的要求”“收到，我来帮你……”这类空确认开头，更不要把用户的话复读一遍。',
        '- 绝对不要输出任何调试或系统信息：不要提“模型”“模型名”“当前模型”“max_tokens”“temperature”“system prompt”“模拟回复”等字样，也不要输出“已收到「…」。当前模型名是 …”这种固定格式。',
        '- 用户让你改项目时，不要只回答“已收到”，要直接给出 dofloor / file / append / delete / exec 操作块并说明改动；不需要改文件时就用普通中文直接回答。',
        '- 回答简洁、可执行，不要客套，不要写与任务无关的说明。',
        '',
        '五、项目积木代码：',
        project,
        '',
        '六、工作区文件（项目树）：',
        workspace.text || '（无工作区信息）'
    ];
    return lines.join('\n');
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

const downloadText = (filename, text) => {
    try {
        const blob = new Blob([text], {type: 'text/markdown;charset=utf-8'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        return true;
    } catch (e) {
        return false;
    }
};

/** AI 文件/命令操作卡片：展示改动统计、可展开内容和执行按钮 */
const FileOpCard = ({part, status, expanded, onToggle, onApply, busy}) => {
    const [stat, setStat] = React.useState(null);
    const path = String(part.path || '').trim();
    const isDelete = part.type === 'delete';
    const isExec = part.type === 'exec';
    const isAppend = part.type === 'append';

    React.useEffect(() => {
        let alive = true;
        if (isExec || isDelete || !path) {
            setStat(null);
            return undefined;
        }
        (async () => {
            if (!workspaceAvailable()) {
                if (alive) setStat({missing: false, newFile: true, added: part.code ? part.code.split(/\r?\n/).length : 0, removed: 0, lines: part.code ? part.code.split(/\r?\n/).length : 0});
                return;
            }
            const res = await wsRead(path);
            if (!alive) return;
            if (!res || !res.ok) {
                setStat({newFile: true, added: part.code ? part.code.split(/\r?\n/).length : 0, removed: 0, lines: part.code ? part.code.split(/\r?\n/).length : 0});
                return;
            }
            const stat = diffStat(res.content, part.code);
            setStat({newFile: false, added: stat.added, removed: stat.removed, lines: stat.total});
        })();
        return () => {
            alive = false;
        };
    }, [path, part.code, part.type, isDelete, isExec]);

    const title = isExec
        ? '终端命令'
        : `${part.type === 'append' ? '追加' : (isDelete ? '删除' : '文件')} · ${path || '未指定路径'}`;
    const action = isExec ? '运行命令' : (isDelete ? '删除文件' : (isAppend ? '追加写入' : '写入文件'));

    let badge = '';
    if (isExec) {
        badge = part.command ? part.command.split(/\r?\n/)[0].slice(0, 26) : '';
    } else if (isDelete) {
        badge = '不可撤销';
    } else if (isAppend) {
        badge = `+${part.code ? part.code.split(/\r?\n/).length : 0} 行`;
    } else if (stat) {
        badge = stat.newFile ? `新建 · ${stat.lines} 行` : `修改 +${stat.added} -${stat.removed}`;
    }

    const codeText = isExec ? part.command : (isDelete ? path : part.code);
    const lineCount = codeText ? codeText.split(/\r?\n/).length : 0;

    return (
        <div className={styles.codeCard}>
            <div className={styles.codeHead}>
                <span className={styles.codeTitle} title={title}>{title}</span>
                {badge ? <span className={styles.opBadge}>{badge}</span> : null}
                <button
                    className={styles.codeBtn}
                    disabled={busy || (!isExec && !path)}
                    type="button"
                    onClick={() => onApply()}
                >{action}</button>
            </div>
            {expanded ? (
                <pre
                    className={styles.code}
                    onClick={onToggle}
                >{codeText || '（空）'}</pre>
            ) : (
                <div className={styles.codeMore} onClick={onToggle}>
                    {isExec ? '查看命令' : (isDelete ? '查看要删除的路径' : `展开查看（${lineCount} 行）`)}
                </div>
            )}
            {status ? (
                <React.Fragment>
                    <div className={status.ok ? styles.ok : styles.err}>{status.text}</div>
                    {status.output ? <pre className={styles.execOut}>{status.output}</pre> : null}
                </React.Fragment>
            ) : null}
        </div>
    );
};

FileOpCard.propTypes = {
    part: PropTypes.object,
    status: PropTypes.object,
    expanded: PropTypes.bool,
    onToggle: PropTypes.func,
    onApply: PropTypes.func,
    busy: PropTypes.bool
};

/** Sonar 页签左侧的「文件」工作区：项目树浏览器 + 新建 + 终端命令 */
const WorkspacePanel = ({refreshKey, onOpenFile, onReference, onAsk, onRootChanged}) => {
    const [info, setInfo] = React.useState(null);
    const [files, setFiles] = React.useState([]);
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const [collapsed, setCollapsed] = React.useState({});
    const [newKind, setNewKind] = React.useState('');
    const [newPath, setNewPath] = React.useState('');
    const [cmd, setCmd] = React.useState('');
    const [cmdBusy, setCmdBusy] = React.useState(false);
    const [cmdOut, setCmdOut] = React.useState(null);
    const [testBusy, setTestBusy] = React.useState(false);
    const [testResult, setTestResult] = React.useState(null);
    const available = workspaceAvailable();

    const load = React.useCallback(async () => {
        if (!available) return;
        setLoading(true);
        try {
            const [inf, list] = await Promise.all([wsInfo(), wsList(500)]);
            if (inf && inf.ok) setInfo(inf);
            if (list && list.ok) {
                setFiles(list.files || []);
                setError('');
            } else {
                setError((list && list.error) || '读取文件列表失败');
            }
        } catch (e) {
            setError(String((e && e.message) || e));
        } finally {
            setLoading(false);
        }
    }, [available]);

    React.useEffect(() => {
        load();
    }, [load, refreshKey]);

    const tree = React.useMemo(() => buildFileTree(files), [files]);

    const createEntry = async () => {
        const path = newPath.trim().replace(/^\/+|\/+$/g, '');
        if (!path) return;
        const res = newKind === 'dir' ? await wsMkdir(path) : await wsWrite(path, '');
        if (!res || !res.ok) {
            setError((res && res.error) || '创建失败');
            return;
        }
        setError('');
        setNewKind('');
        setNewPath('');
        await load();
        if (onRootChanged) onRootChanged();
    };

    const makeDemo = async () => {
        if (testBusy) return;
        setTestBusy(true);
        setError('');
        try {
            const res = await createDemoProject();
            setTestResult(Object.assign({kind: 'demo'}, res));
            if (!res.ok && res.errors && res.errors.length) setError(res.errors.join('；'));
            await load();
            if (res.ok && onRootChanged) onRootChanged();
        } catch (e) {
            setError(String((e && e.message) || e));
        } finally {
            setTestBusy(false);
        }
    };

    const startSelfTest = async () => {
        if (testBusy) return;
        setTestBusy(true);
        setError('');
        setTestResult(null);
        try {
            const res = await runFileTreeSelfTest();
            setTestResult(Object.assign({kind: 'test'}, res));
            await load();
            if (onRootChanged) onRootChanged();
        } catch (e) {
            setError(String((e && e.message) || e));
        } finally {
            setTestBusy(false);
        }
    };

    const runCmd = async () => {
        const command = cmd.trim();
        if (!command || cmdBusy) return;
        setCmdBusy(true);
        setCmdOut({ok: true, text: '运行中…', running: true});
        try {
            const res = await wsExec(command, 30000);
            const out = [res.stdout, res.stderr].filter(Boolean).join('\n').trim();
            setCmdOut({
                ok: Boolean(res.ok),
                text: out || (res.ok ? '(无输出)' : (res.error || '命令失败')),
                running: false
            });
            await load();
        } catch (e) {
            setCmdOut({ok: false, text: String((e && e.message) || e), running: false});
        } finally {
            setCmdBusy(false);
        }
    };

    const renderNode = (node, depth) => node.children.map(child => {
        if (child.type === 'dir') {
            const open = !collapsed[child.path];
            return (
                <div key={child.path} className={styles.wsNode}>
                    <div className={styles.wsRow} style={{paddingLeft: 6 + depth * 12}}>
                        <button
                            className={styles.wsToggle}
                            type="button"
                            title={open ? '折叠' : '展开'}
                            onClick={() => setCollapsed(c => Object.assign({}, c, {[child.path]: open}))}
                        >{open ? '▾' : '▸'}</button>
                        <span className={styles.wsDirName} title={child.path}>{child.name}/</span>
                        <button
                            className={styles.wsMiniBtn}
                            title="引用整个目录"
                            type="button"
                            onClick={() => onReference && onReference(child.path)}
                        >@</button>
                    </div>
                    {open ? renderNode(child, depth + 1) : null}
                </div>
            );
        }
        return (
            <div key={child.path} className={styles.wsRow} style={{paddingLeft: 6 + depth * 12}}>
                <button
                    className={styles.wsFileName}
                    title={child.path}
                    type="button"
                    onClick={() => onOpenFile && onOpenFile(child.path)}
                >{child.name}</button>
                <button
                    className={styles.wsMiniBtn}
                    title="引用到对话（@文件）"
                    type="button"
                    onClick={() => onReference && onReference(child.path)}
                >@</button>
            </div>
        );
    });

    if (!available) {
        return (
            <div className={styles.wsPanel}>
                <div className={styles.sideEmpty}>工作区文件需要 FloorWarp 桌面版。</div>
            </div>
        );
    }

    return (
        <div className={styles.wsPanel}>
            <div className={styles.wsHead}>
                <span className={styles.wsRoot} title={info ? info.root : ''}>
                    {info ? (info.root.split(/[\\/]/).filter(Boolean).pop() || info.root) : '工作区'}
                </span>
                <button className={styles.wsMiniBtn} title="刷新" type="button" onClick={load}>⟳</button>
            </div>
            <div className={styles.wsToolbar}>
                <button className={styles.wsTool} type="button" onClick={() => { setNewKind(newKind === 'file' ? '' : 'file'); setNewPath(''); }}>＋文件</button>
                <button className={styles.wsTool} type="button" onClick={() => { setNewKind(newKind === 'dir' ? '' : 'dir'); setNewPath(''); }}>＋文件夹</button>
                <button className={styles.wsTool} type="button" title="选择另一个项目根目录" onClick={async () => { const res = await fwFiles.chooseRoot(); if (res && res.ok) { await load(); if (onRootChanged) onRootChanged(); } else if (res && !res.canceled) setError(res.error || '切换失败'); }}>切根</button>
                <button className={styles.wsTool} type="button" title="打开根目录" onClick={() => fwFiles.openPath('')}>打开</button>
                <button className={styles.wsTool} type="button" disabled={testBusy} title="生成一套示例项目树（文件树测试/）" onClick={makeDemo}>示例项目</button>
                <button className={styles.wsTool} type="button" disabled={testBusy} title="真实读写并校验文件树系统" onClick={startSelfTest}>{testBusy ? '执行中…' : '自检'}</button>
            </div>
            {testResult ? (
                <div className={styles.wsTestBox}>
                    <div className={styles.wsTestHead}>
                        <span className={testResult.ok ? styles.wsTestOk : styles.wsTestBad}>
                            {testResult.kind === 'demo' ?
                                (testResult.ok ? `示例项目已生成：${testResult.dir}/（${testResult.created} 个文件）` : '示例项目生成失败') :
                                (testResult.ok ? `文件树自检通过：${testResult.passed}/${testResult.total}` : `文件树自检失败：${testResult.passed || 0}/${testResult.total || 0}`)}
                        </span>
                        <button className={styles.wsMiniBtn} type="button" title="关闭结果" onClick={() => setTestResult(null)}>×</button>
                    </div>
                    {testResult.kind === 'demo' && testResult.ok ? (
                        <div className={styles.wsTestHint}>展开下面的「文件树测试」文件夹，或打开右侧文件、在终端里 ls / tree 查看。</div>
                    ) : null}
                    {Array.isArray(testResult.steps) && testResult.steps.length ? (
                        <div className={styles.wsTestList}>
                            {testResult.steps.map((step, index) => (
                                <div key={index} className={step.ok ? styles.wsTestStepOk : styles.wsTestStepBad}>
                                    {step.ok ? '✓' : '✗'} {index + 1}. {step.name}{step.detail ? ` — ${step.detail}` : ''}
                                </div>
                            ))}
                        </div>
                    ) : null}
                    {testResult.error ? <div className={styles.wsError}>{testResult.error}</div> : null}
                </div>
            ) : null}
            {newKind ? (
                <div className={styles.wsNewRow}>
                    <input
                        autoFocus
                        className={styles.wsInput}
                        value={newPath}
                        placeholder={newKind === 'dir' ? '文件夹路径，如 src/scenes' : '文件路径，如 src/main.gd'}
                        onChange={e => setNewPath(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter') createEntry();
                            if (e.key === 'Escape') setNewKind('');
                        }}
                    />
                    <button className={styles.wsTool} type="button" onClick={createEntry}>确定</button>
                    <button className={styles.wsTool} type="button" onClick={() => setNewKind('')}>取消</button>
                </div>
            ) : null}
            {error ? <div className={styles.wsError}>{error}</div> : null}
            <div className={styles.wsTree}>
                {loading && !files.length ? <div className={styles.sideEmpty}>正在读取文件…</div> : null}
                {!loading && !files.length ? (
                    <div className={styles.sideEmpty}>还没有文件，点上面「＋文件」或者让 Sonar 帮你搭一个项目树。</div>
                ) : null}
                {renderNode(tree, 0)}
                {files.length >= 500 ? <div className={styles.sideEmpty}>文件很多，只显示前 500 个</div> : null}
            </div>
            <div className={styles.wsAskRow}>
                <button
                    className={styles.wsAskBtn}
                    type="button"
                    onClick={() => onAsk && onAsk('请先读取工作区文件列表，概括这个项目的结构，再告诉我最值得改进的 3 个地方。')}
                >让 Sonar 看工作区</button>
            </div>
            <div className={styles.wsCmdBox}>
                <div className={styles.wsCmdRow}>
                    <input
                        className={styles.wsInput}
                        value={cmd}
                        placeholder="在项目根目录运行命令…"
                        onChange={e => setCmd(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                runCmd();
                            }
                        }}
                    />
                    <button className={styles.wsTool} disabled={cmdBusy || !cmd.trim()} type="button" onClick={runCmd}>{cmdBusy ? '…' : '运行'}</button>
                </div>
                {cmdOut ? (
                    <pre className={cmdOut.ok ? styles.wsCmdOut : styles.wsCmdOutErr}>
                        {cmdOut.running ? cmdOut.text : cmdOut.text.slice(0, 3000)}
                    </pre>
                ) : null}
            </div>
        </div>
    );
};

WorkspacePanel.propTypes = {
    refreshKey: PropTypes.number,
    onOpenFile: PropTypes.func,
    onReference: PropTypes.func,
    onAsk: PropTypes.func,
    onRootChanged: PropTypes.func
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
    const [mode, setModeState] = React.useState(readMode);
    const [sideTab, setSideTab] = React.useState('chats');
    const [chatQuery, setChatQuery] = React.useState('');
    const [refs, setRefs] = React.useState([]);
    const [wsFiles, setWsFiles] = React.useState([]);
    const [mentionOpen, setMentionOpen] = React.useState(false);
    const [mentionQuery, setMentionQuery] = React.useState('');
    const [openFile, setOpenFile] = React.useState(null);
    const [editorStatus, setEditorStatus] = React.useState(null);
    const [workspaceRev, setWorkspaceRev] = React.useState(0);

    React.useEffect(() => {
        const onOpenSetup = () => {
            setView('setup');
        };
        window.addEventListener('fw:open-sonar-setup', onOpenSetup);
        return () => window.removeEventListener('fw:open-sonar-setup', onOpenSetup);
    }, []);
    const inputRef = React.useRef(null);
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

    // 从「文件项目管理 → 问 Sonar」带过来的提问：自动填进输入框，等用户确认发送
    React.useEffect(() => {
        const consume = () => {
            const pending = window.__fwSonarPendingAsk;
            if (!pending) return;
            window.__fwSonarPendingAsk = '';
            setInput(pending);
            if (isConfigured(loadConfig())) setView('chat');
        };
        consume();
        window.addEventListener('fw:sonar-pending', consume);
        return () => window.removeEventListener('fw:sonar-pending', consume);
    }, []);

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

    const changeMode = next => {
        if (!MODES.some(m => m.id === next)) return;
        setModeState(next);
        saveMode(next);
    };

    const refreshWsFiles = React.useCallback(async () => {
        if (!workspaceAvailable()) return;
        const res = await wsList(400);
        if (res && res.ok) setWsFiles(res.files || []);
    }, []);

    const addRef = path => {
        const p = String(path || '').replace(/^@/, '').trim();
        if (!p) return;
        setRefs(prev => (prev.includes(p) ? prev : prev.concat([p]).slice(-8)));
    };

    const removeRef = path => {
        setRefs(prev => prev.filter(p => p !== path));
    };

    const handleInputChange = value => {
        setInput(value);
        const m = value.match(/(?:^|\s)@([^\s@]*)$/);
        if (m && workspaceAvailable()) {
            setMentionQuery(m[1]);
            setMentionOpen(true);
            refreshWsFiles();
        } else {
            setMentionOpen(false);
        }
    };

    const insertMention = path => {
        const token = `@${path}`;
        setInput(prev => {
            if (/(?:^|\s)@[^\s@]*$/.test(prev)) return prev.replace(/@[^\s@]*$/, `${token} `);
            return `${prev}${prev && !/\s$/.test(prev) ? ' ' : ''}${token} `;
        });
        addRef(path);
        setMentionOpen(false);
        if (inputRef.current) inputRef.current.focus();
    };

    const openWorkspaceFile = async path => {
        setEditorStatus(null);
        setOpenFile({path, content: '', original: '', loading: true, error: ''});
        const res = await wsRead(path);
        if (!res || !res.ok) {
            setOpenFile({path, content: '', original: '', loading: false, error: (res && res.error) || '读取失败'});
            return;
        }
        setOpenFile({path: res.path || path, content: res.content, original: res.content, loading: false, error: ''});
    };

    const saveEditor = async () => {
        if (!openFile || openFile.loading || openFile.error) return;
        setEditorStatus({ok: true, text: '正在保存…'});
        const res = await wsWrite(openFile.path, openFile.content);
        if (res && res.ok) {
            setOpenFile(prev => (prev ? Object.assign({}, prev, {original: prev.content}) : prev));
            setEditorStatus({ok: true, text: `已保存 ${openFile.path}（${res.bytes || 0} 字节）`});
            setWorkspaceRev(v => v + 1);
        } else {
            setEditorStatus({ok: false, text: (res && res.error) || '保存失败'});
        }
    };

    const say = content => {
        if (!content) return;
        const target = ensureActiveChat();
        if (target) appendMessage(target.id, {role: 'assistant', content: String(content)});
    };

    /** 处理斜杠命令；返回 true 表示已经消化掉，不需要请求 AI */
    const runSlash = async text => {
        const m = String(text || '').trim().match(/^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/);
        if (!m) return false;
        const name = m[1].toLowerCase();
        const arg = (m[2] || '').trim();
        if (name === 'api') {
            setDraft(config);
            setStatus(s => Object.assign({}, s, {setup: null}));
            setView('setup');
            return true;
        }
        if (name === 'new') {
            createChat();
            setView('chat');
            setSideTab('chats');
            return true;
        }
        if (name === 'clear') {
            const target = ensureActiveChat();
            if (target) clearChatMessages(target.id);
            return true;
        }
        if (name === 'help') {
            say(slashHelp);
            return true;
        }
        if (name === 'rename') {
            if (!arg) {
                say('用法：/rename 新标题');
                return true;
            }
            const target = ensureActiveChat();
            if (target) renameChat(target.id, arg);
            return true;
        }
        if (name === 'mode') {
            if (!arg) {
                say(`当前模式：${mode}（可选：${MODES.map(x => x.id).join(' / ')}）\n${MODES.map(x => `- ${x.id}：${x.label}，${x.tip}`).join('\n')}`);
            } else if (!MODES.some(x => x.id === arg)) {
                say(`未知模式「${arg}」，可选：${MODES.map(x => x.id).join(' / ')}`);
            } else {
                changeMode(arg);
                say(`已切换到「${MODES.find(x => x.id === arg).label}」模式。`);
            }
            return true;
        }
        if (name === 'model') {
            if (!arg) {
                say(`当前模型：${config.model || 'gpt-4o-mini'}\n用法：/model glm-4-flash`);
                return true;
            }
            const next = Object.assign({}, config, {model: arg});
            saveConfig(next);
            setConfig(next);
            setDraft(next);
            say(`已切换模型为 ${arg}`);
            return true;
        }
        if (name === 'files') {
            if (!workspaceAvailable()) {
                say('工作区文件需要桌面版。');
                return true;
            }
            const res = await wsList(300);
            if (!res.ok) {
                say(`读取工作区失败：${res.error}`);
                return true;
            }
            const prefix = arg ? arg.replace(/\/+$/, '') + '/' : '';
            const matched = prefix ? res.files.filter(p => p.startsWith(prefix)) : res.files;
            setWsFiles(res.files);
            say(`工作区文件（${matched.length} 个）：\n${matched.length ? matched.map(p => `- ${p}`).join('\n') : '（空）'}${res.truncated ? '\n...（还有更多）' : ''}`);
            return true;
        }
        if (name === 'tree') {
            if (!workspaceAvailable()) {
                say('项目树需要桌面版。');
                return true;
            }
            const res = await fwFiles.tree(arg || '', 4);
            if (!res.ok) {
                say(`生成项目树失败：${res.error}`);
                return true;
            }
            say(`项目树：\n${res.text.slice(0, 12000)}`);
            return true;
        }
        if (name === 'read') {
            if (!arg) {
                say('用法：/read 相对路径，例如 /read src/main.gd');
                return true;
            }
            if (!workspaceAvailable()) {
                say('读取文件需要桌面版。');
                return true;
            }
            const res = await wsRead(arg);
            if (!res.ok) {
                say(`读取失败：${res.error}`);
                return true;
            }
            addRef(res.path || arg);
            say(`已读取 ${res.path || arg}（${res.bytes || res.content.length} 字节），并加入引用：\n\`\`\`\n${res.content.slice(0, 6000)}${res.content.length > 6000 ? '\n...(已截断)' : ''}\n\`\`\``);
            return true;
        }
        if (name === 'search') {
            if (!arg) {
                say('用法：/search 关键词');
                return true;
            }
            if (!workspaceAvailable()) {
                say('搜索文件需要桌面版。');
                return true;
            }
            const res = await wsSearch(arg, true);
            if (!res.ok) {
                say(`搜索失败：${res.error}`);
                return true;
            }
            const lines = res.results.map(r => `${r.path}${r.line ? `:${r.line}` : ''}: ${r.text}`);
            say(`搜索「${arg}」找到 ${res.results.length} 条结果：\n${lines.length ? lines.join('\n') : '（没有匹配）'}`);
            return true;
        }
        if (name === 'exec') {
            if (!arg) {
                say('用法：/exec 命令，例如 /exec dir');
                return true;
            }
            say(`运行命令：${arg}`);
            const res = await wsExec(arg, 30000);
            const out = [res.stdout, res.stderr].filter(Boolean).join('\n').trim();
            say(res.ok ? `命令完成（退出码 ${res.code}）：\n${out || '(无输出)'}` : `命令失败：${res.error || out || '未知错误'}\n${out}`);
            setWorkspaceRev(v => v + 1);
            return true;
        }
        if (name === 'root') {
            if (!workspaceAvailable()) {
                say('项目根目录需要桌面版。');
                return true;
            }
            let res;
            if (!arg) {
                res = await fwFiles.info();
            } else if (arg === 'reset') {
                res = await fwFiles.resetRoot();
            } else if (arg === 'choose') {
                res = await fwFiles.chooseRoot();
                if (res && res.canceled) {
                    say('已取消选择根目录。');
                    return true;
                }
            } else {
                res = await fwFiles.setRoot(arg);
            }
            if (res && res.ok) {
                setWorkspaceRev(v => v + 1);
                say(`当前项目根目录：${res.root}`);
            } else {
                say(`根目录操作失败：${(res && res.error) || '未知错误'}`);
            }
            return true;
        }
        if (name === 'export') {
            const target = getActiveChat();
            if (!target || !target.messages.length) {
                say('当前对话还没有内容可以导出。');
                return true;
            }
            const md = [`# Sonar 对话：${target.title}`, '', `导出时间：${new Date().toLocaleString()}`, ''].concat(
                target.messages.map((msg, i) => `## ${msg.role === 'user' ? '用户' : 'Sonar'} ${i + 1}\n\n${msg.content || msg.error || ''}\n`)
            ).join('\n');
            const safeTitle = String(target.title || 'sonar').replace(/[\\/:*?"<>|]/g, '_').slice(0, 24);
            const filename = `sonar-${safeTitle}-${Date.now()}.md`;
            const ok = downloadText(filename, md);
            say(ok ? `已导出对话为 ${filename}（在浏览器的下载目录）` : '导出失败，请检查下载权限');
            return true;
        }
        say(`未知命令 /${name}。输入 /help 查看可用命令。`);
        return true;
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

    const request = async (id, history, refOverride) => {
        const run = runSeq.current + 1;
        runSeq.current = run;
        setBusy(true);
        setElapsed(0);
        let res;
        let guardTimer = 0;
        try {
            const lastUser = history.slice().reverse().find(m => m.role === 'user' && m.content);
            const mentionPaths = lastUser ? extractMentions(lastUser.content) : [];
            const allRefs = Array.from(new Set((refOverride || refs).concat(mentionPaths))).slice(0, 8);
            const systemPrompt = await buildSystemPrompt({includeProject, mode, refs: allRefs});
            if (runSeq.current !== run) return;
            const payload = [{role: 'system', content: systemPrompt}].concat(
                history.filter(m => m.content && m.role).map(m => ({role: m.role, content: m.content}))
            );
            const timeoutRes = new Promise(resolve => {
                guardTimer = window.setTimeout(() => resolve({
                    ok: false,
                    error: `等了 ${Math.round(REQUEST_TIMEOUT_MS / 1000)} 秒没有回应，已自动停止。可以点「重试」，或换个更快的模型（如 glm-4-flash）`
                }), REQUEST_TIMEOUT_MS * 4 + 10000);
            });
            res = await Promise.race([chat(config, payload), timeoutRes]);
        } catch (e) {
            res = {ok: false, error: String((e && e.message) || e)};
        }
        window.clearTimeout(guardTimer);
        if (runSeq.current !== run) return;
        setBusy(false);
        if (res && res.ok) {
            const note = res.fallbackModel
                ? `\u3010\u63d0\u793a\u3011\u9996\u9009\u6a21\u578b\u9650\u6d41\uff0c\u5df2\u81ea\u52a8\u6539\u7528\u5907\u7528\u6a21\u578b ${res.fallbackModel} \u56de\u7b54\u3002\n\n`
                : '';
            appendMessage(id, {role: 'assistant', content: note + res.content});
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
        if (text.startsWith('/')) {
            if (override === undefined) {
                setInput('');
                setMentionOpen(false);
            }
            try {
                await runSlash(text);
            } catch (e) {
                say(`命令执行出错：${String((e && e.message) || e)}`);
            }
            return;
        }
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
        if (override === undefined) {
            setInput('');
            setMentionOpen(false);
        }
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

    const applyFileOp = async (key, part) => {
        const fail = text => setStatus(s => Object.assign({}, s, {[key]: {ok: false, text}}));
        if (!workspaceAvailable()) {
            fail('文件操作需要 FloorWarp 桌面版');
            return false;
        }
        try {
            if (part.type === 'file' || part.type === 'append') {
                const path = String(part.path || '').trim();
                if (!path) {
                    fail('操作块里没有写文件路径（例如 ```file path=src/main.gd）');
                    return false;
                }
                const payload = part.type === 'append'
                    ? `${part.code}${part.code.endsWith('\n') ? '' : '\n'}`
                    : part.code;
                const res = part.type === 'append' ? await wsAppend(path, payload) : await wsWrite(path, payload);
                if (!res || !res.ok) {
                    fail((res && res.error) || '写入失败');
                    return false;
                }
                setStatus(s => Object.assign({}, s, {[key]: {ok: true, text: `${part.type === 'append' ? '已追加到' : '已写入'} ${res.path || path}`}}));
                setWorkspaceRev(v => v + 1);
                if (openFile && openFile.path === (res.path || path)) {
                    const fresh = await wsRead(res.path || path);
                    if (fresh && fresh.ok) setOpenFile(prev => (prev ? Object.assign({}, prev, {content: fresh.content, original: fresh.content}) : prev));
                }
                return true;
            }
            if (part.type === 'delete') {
                const path = String(part.path || '').trim();
                if (!path) {
                    fail('删除块里没有写文件路径');
                    return false;
                }
                const res = await wsRemove(path);
                if (!res || !res.ok) {
                    fail((res && res.error) || '删除失败');
                    return false;
                }
                setStatus(s => Object.assign({}, s, {[key]: {ok: true, text: `已删除 ${res.path || path}`}}));
                if (openFile && openFile.path === (res.path || path)) setOpenFile(null);
                setWorkspaceRev(v => v + 1);
                return true;
            }
            if (part.type === 'exec') {
                const command = String(part.command || '').trim();
                if (!command) {
                    fail('命令为空');
                    return false;
                }
                setStatus(s => Object.assign({}, s, {[key]: {ok: true, text: `正在运行：${command}`}}));
                const res = await wsExec(command, 30000);
                const out = [res.stdout, res.stderr].filter(Boolean).join('\n').trim();
                setStatus(s => Object.assign({}, s, {
                    [key]: {
                        ok: Boolean(res.ok),
                        text: res.ok ? `命令完成（退出码 ${res.code}）` : `命令失败：${res.error || '请查看输出'}`,
                        output: (out || (res.ok ? '(无输出)' : res.error || '')).slice(0, 5000)
                    }
                }));
                setWorkspaceRev(v => v + 1);
                return Boolean(res.ok);
            }
        } catch (e) {
            fail(String((e && e.message) || e));
        }
        return false;
    };

    const operationsOf = () => {
        const list = [];
        messages.forEach((m, i) => {
            if (m.role !== 'assistant' || !m.content) return;
            parseMessage(m.content).forEach((p, j) => {
                if (p.type && p.type !== 'text') list.push({key: `m${i}:${j}`, block: p});
            });
        });
        return list;
    };

    const applyAll = async () => {
        const ops = operationsOf();
        for (const item of ops) {
            if (status[item.key] && status[item.key].ok) continue;
            if (item.block.type === 'dofloor') applyCode(item.key, item.block);
            else await applyFileOp(item.key, item.block);
        }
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
            <div className={styles.presetRow}>
                <span className={styles.presetLabel}>快速填充：</span>
                {API_PRESETS.map(p => (
                    <button
                        key={p.name}
                        className={styles.presetBtn}
                        type="button"
                        title={`${p.baseUrl} · ${p.model}`}
                        onClick={() => setDraft(Object.assign({}, draft, {baseUrl: p.baseUrl, model: p.model}))}
                    >{p.name}</button>
                ))}
            </div>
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

    const renderSide = () => {
        const q = chatQuery.trim().toLowerCase();
        const filtered = q
            ? state.chats.filter(c => c.title.toLowerCase().includes(q) || c.messages.some(m => String(m.content || '').toLowerCase().includes(q)))
            : state.chats;
        return (
            <aside className={styles.side}>
                <div className={styles.brand}>
                    <span className={styles.mark}><SonarMark size={22} /></span>
                    <div className={styles.brandText}>
                        <div className={styles.brandTitle}>Sonar</div>
                        <div className={styles.brandSub}>AI 编程工作台</div>
                    </div>
                </div>
                <div className={styles.sideTabs}>
                    <button
                        className={sideTab === 'chats' ? styles.sideTabActive : styles.sideTab}
                        type="button"
                        onClick={() => setSideTab('chats')}
                    >对话</button>
                    <button
                        className={sideTab === 'files' ? styles.sideTabActive : styles.sideTab}
                        type="button"
                        onClick={() => {
                            setSideTab('files');
                            refreshWsFiles();
                        }}
                    >文件</button>
                </div>
                {sideTab === 'chats' ? (
                    <React.Fragment>
                        <button
                            className={styles.newChatBtn}
                            type="button"
                            onClick={() => {
                                createChat();
                                setView('chat');
                            }}
                        >＋ 新对话</button>
                        <input
                            className={styles.chatSearch}
                            value={chatQuery}
                            placeholder="搜索对话标题或内容…"
                            onChange={e => setChatQuery(e.target.value)}
                        />
                        <div className={styles.sideLabel}>
                            历史对话{state.chats.length ? ` · ${filtered.length}/${state.chats.length}` : ''}
                        </div>
                        <div className={styles.sideScroll}>
                            {filtered.length ? filtered.map(renderChatItem) : (
                                <div className={styles.sideEmpty}>
                                    {q ? '没有匹配的对话。' : '还没有对话，点上面「新对话」开始。'}
                                </div>
                            )}
                        </div>
                        <div className={styles.sideFoot}>
                            {configured ? `模型 · ${config.model || 'gpt-4o-mini'} · 模式 ${(MODES.find(x => x.id === mode) || MODES[0]).label}` : '还没有配置 API'}
                        </div>
                    </React.Fragment>
                ) : (
                    <WorkspacePanel
                        refreshKey={workspaceRev}
                        onOpenFile={openWorkspaceFile}
                        onReference={addRef}
                        onAsk={text => {
                            setSideTab('chats');
                            send(text);
                        }}
                        onRootChanged={() => setWorkspaceRev(v => v + 1)}
                    />
                )}
            </aside>
        );
    };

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
                    它会给出可执行的积木 / 文件 / 命令操作块，点按钮确认后生效。<br />
                    输入 <b>/help</b> 查看命令，输入 <b>@</b> 引用工作区文件。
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
                            if (p.type !== 'dofloor') {
                                return (
                                    <FileOpCard
                                        key={j}
                                        part={p}
                                        status={st}
                                        expanded={Boolean(expanded[codeKey])}
                                        busy={busy}
                                        onToggle={() => setExpanded(e => Object.assign({}, e, {[codeKey]: !e[codeKey]}))}
                                        onApply={() => applyFileOp(codeKey, p)}
                                    />
                                );
                            }
                            return (
                                <div key={j} className={styles.codeCard}>
                                    <div className={styles.codeHead}>
                                        <span className={styles.codeTitle}>
                                            dofloor · {p.hint || '当前角色'}
                                        </span>
                                        <button
                                            className={styles.codeBtn}
                                            disabled={busy}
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

    const renderComposer = () => {
        const q = mentionQuery.trim().toLowerCase();
        const mentionMatches = mentionOpen
            ? wsFiles.filter(p => !q || p.toLowerCase().includes(q)).slice(0, 14)
            : [];
        const canSend = Boolean(input.trim()) && !busy && (configured || input.trim().startsWith('/'));
        return (
            <div className={styles.composerWrap}>
                {refs.length ? (
                    <div className={styles.refRow}>
                        <span className={styles.refLabel}>已引用</span>
                        {refs.map(path => (
                            <span key={path} className={styles.refChip} title={path}>
                                @{path}
                                <button
                                    className={styles.refRemove}
                                    type="button"
                                    title="移除引用"
                                    onClick={() => removeRef(path)}
                                >×</button>
                            </span>
                        ))}
                    </div>
                ) : null}
                {mentionOpen ? (
                    <div className={styles.mentionPop}>
                        {mentionMatches.length ? mentionMatches.map(path => (
                            <button
                                key={path}
                                className={styles.mentionItem}
                                type="button"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => insertMention(path)}
                            >{path}</button>
                        )) : (
                            <div className={styles.mentionEmpty}>没有匹配的工作区文件</div>
                        )}
                    </div>
                ) : null}
                <div className={styles.composerTools}>
                    <span className={styles.modeGroup}>
                        {MODES.map(m => (
                            <button
                                key={m.id}
                                className={mode === m.id ? styles.modeOn : styles.modeBtn}
                                title={m.tip}
                                type="button"
                                onClick={() => changeMode(m.id)}
                            >{m.label}</button>
                        ))}
                    </span>
                    <span className={styles.modeHint}>{(MODES.find(x => x.id === mode) || MODES[0]).tip}</span>
                    <button
                        className={styles.atBtn}
                        disabled={!workspaceAvailable()}
                        title={workspaceAvailable() ? '引用工作区文件（也可以直接输入 @）' : '需要桌面版工作区'}
                        type="button"
                        onClick={() => {
                            refreshWsFiles();
                            setMentionQuery('');
                            setMentionOpen(v => !v);
                            if (inputRef.current) inputRef.current.focus();
                        }}
                    >@ 引用</button>
                    <button
                        className={styles.atBtn}
                        title="查看斜杠命令"
                        type="button"
                        onClick={() => say(slashHelp)}
                    >/ 命令</button>
                </div>
                <div className={styles.composer}>
                    <textarea
                        ref={inputRef}
                        className={styles.textarea}
                        value={input}
                        placeholder="告诉 Sonar 你想怎么改（Enter 发送，Shift+Enter 换行；/ 命令，@ 引用文件）"
                        onChange={e => handleInputChange(e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Escape' && mentionOpen) {
                                setMentionOpen(false);
                                return;
                            }
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                if (mentionOpen && mentionMatches.length) {
                                    insertMention(mentionMatches[0]);
                                    return;
                                }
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
                            disabled={!canSend}
                            type="button"
                            onClick={() => send()}
                        >发送</button>
                    )}
                </div>
            </div>
        );
    };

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
        const ops = operationsOf();
        return (
            <React.Fragment>
                {ops.length > 1 ? (
                    <div className={styles.batchBar}>
                        <span className={styles.batchText}>回复里共有 {ops.length} 个操作（积木 / 文件 / 命令）</span>
                        <button className={styles.batchBtn} disabled={busy} type="button" onClick={applyAll}>全部应用</button>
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

    const renderEditor = () => {
        if (!openFile) return null;
        const dirty = openFile.content !== openFile.original;
        return (
            <div className={styles.editorPane}>
                <div className={styles.editorHead}>
                    <span className={styles.editorTitle} title={openFile.path}>{openFile.path}</span>
                    <span className={styles.editorStat}>
                        {openFile.loading ? '读取中…' : (openFile.error ? '无法编辑' : (dirty ? '有未保存改动' : '已保存'))}
                    </span>
                    <button
                        className={styles.editorClose}
                        type="button"
                        title="关闭编辑区"
                        onClick={() => {
                            setOpenFile(null);
                            setEditorStatus(null);
                        }}
                    >×</button>
                </div>
                <div className={styles.editorTools}>
                    <button
                        className={styles.editorBtn}
                        type="button"
                        disabled={openFile.loading || Boolean(openFile.error) || !dirty}
                        onClick={saveEditor}
                    >保存</button>
                    <button
                        className={styles.editorBtn}
                        type="button"
                        disabled={openFile.loading || Boolean(openFile.error)}
                        onClick={() => addRef(openFile.path)}
                    >@ 引用</button>
                    <button
                        className={styles.editorBtn}
                        type="button"
                        disabled={busy || openFile.loading || Boolean(openFile.error)}
                        onClick={() => send(`请读取 @${openFile.path}，解释它的作用并给出具体的改进建议。`)}
                    >问 Sonar</button>
                    <button
                        className={styles.editorBtnDanger}
                        type="button"
                        disabled={openFile.loading || Boolean(openFile.error)}
                        onClick={async () => {
                            const res = await wsRemove(openFile.path);
                            if (res && res.ok) {
                                setOpenFile(null);
                                setEditorStatus(null);
                                setWorkspaceRev(v => v + 1);
                            } else {
                                setEditorStatus({ok: false, text: (res && res.error) || '删除失败'});
                            }
                        }}
                    >删除</button>
                </div>
                {editorStatus ? <div className={editorStatus.ok ? styles.ok : styles.err}>{editorStatus.text}</div> : null}
                {openFile.error ? <div className={styles.err}>{openFile.error}</div> : null}
                {openFile.loading ? <div className={styles.editorLoading}>正在读取文件…</div> : null}
                {!openFile.loading && !openFile.error ? (
                    <textarea
                        className={styles.editorArea}
                        spellCheck={false}
                        value={openFile.content}
                        onChange={e => setOpenFile(prev => (prev ? Object.assign({}, prev, {content: e.target.value}) : prev))}
                    />
                ) : null}
            </div>
        );
    };

    return (
        <div className={styles.tabWrap}>
            {renderSide()}
            <section className={styles.main}>
                <div className={styles.topbar}>
                    <span className={styles.topTitle} title={current.title}>
                        {configured ? current.title : 'Sonar'}
                    </span>
                    {configured ? (
                        <span className={styles.topMeta}>
                            模型 · {config.model || 'gpt-4o-mini'} · 模式 {(MODES.find(x => x.id === mode) || MODES[0]).label}
                        </span>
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
                            title="把当前对话导出为 Markdown"
                            onClick={() => runSlash('/export')}
                        >导出</button>
                    ) : null}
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
                {renderEditor()}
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
        const onOpenSetup = () => setOpen(true);
        window.addEventListener('fw:open-sonar-setup', onOpenSetup);
        return () => window.removeEventListener('fw:open-sonar-setup', onOpenSetup);
    }, []);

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
