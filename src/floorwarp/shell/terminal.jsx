import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import {desktopTerminal} from '../desktop.js';
import {fwFiles, fwSystem, formatBytes} from '../system-bridge.js';
import styles from './shell.css';

const MAX_LINES = 800;

const BUILTIN_HELP = [
    'FloorWarp 终端内置命令：',
    '  help / ?                        显示这份帮助',
    '  clear / cls                     清屏',
    '  pwd                             显示当前目录',
    '  root                            显示项目根目录',
    '  cd [目录]                       切换目录（限制在项目根目录内）',
    '  ls / dir [路径]                 列出目录内容',
    '  tree [路径] [深度]              显示目录树',
    '  cat / type <文件>               查看文本文件',
    '  echo <文本> [> 文件 | >> 文件]   输出文本，或写入 / 追加到文件',
    '  mkdir / md <目录…>              新建文件夹（可多级）',
    '  touch <文件…>                   新建空文件（已存在则不改动）',
    '  rm / del <路径…>                删除文件或文件夹',
    '  cp / copy <源> <目标>           复制文件或文件夹',
    '  mv / move <源> <目标>           移动 / 重命名',
    '  find <关键词>                   按文件名搜索工作区',
    '  grep <关键词>                   按文件内容搜索工作区',
    '  stat <路径>                     查看路径类型与大小',
    '  open <路径>                     用系统程序打开',
    '  reveal <路径>                   在资源管理器中显示',
    '  info / sysinfo                  显示系统与 FloorWarp 信息',
    '  date                            显示当前日期时间',
    '  history                         查看本次命令历史',
    '  version                         显示 FloorWarp 版本',
    '',
    '其余命令会交给系统 Shell 执行（例如 npm、git、node、python、pip、powershell 等）。',
    '提示：上下方向键翻历史，Ctrl+L 清屏，Esc 关闭终端。'
].join('\n');

/** 简单命令分词：支持单双引号，例如 cat "my file.txt" */
const tokenize = line => {
    const out = [];
    let cur = '';
    let quote = null;
    let has = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (quote) {
            if (ch === quote) quote = null;
            else cur += ch;
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            has = true;
            continue;
        }
        if (/\s/.test(ch)) {
            if (cur || has) {
                out.push(cur);
                cur = '';
                has = false;
            }
        } else {
            cur += ch;
        }
    }
    if (cur || has) out.push(cur);
    return out;
};

const stripQuotes = value => String(value || '').replace(/^["']|["']$/g, '');

const webRun = async (command, cwd) => {
    const response = await fetch('/api/terminal', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({command, cwd})
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
};

const Line = ({line}) => (
    <div className={classNames(
        styles.fwTerminalLine,
        line.type === 'cmd' && styles.fwTerminalLineCmd,
        line.type === 'err' && styles.fwTerminalLineErr,
        line.type === 'info' && styles.fwTerminalLineInfo
    )}
    >
        {line.text}
    </div>
);

Line.propTypes = {
    line: PropTypes.shape({
        type: PropTypes.string,
        text: PropTypes.string
    }).isRequired
};

/**
 * 终端面板：直接调用本机后端（桌面版走 Electron IPC，网页版走 server.js 的 /api/terminal）。
 * 用来做后端输入输出：跑脚本、读写文件、启动本地服务。
 */
const TerminalPanel = props => {
    const {onClose} = props;
    const bridge = React.useMemo(() => desktopTerminal(), []);
    const [lines, setLines] = React.useState([{
        type: 'info',
        text: bridge ?
            'FloorWarp 终端（桌面版）· 命令在本机执行，输出实时回传' :
            'FloorWarp 终端（网页版）· 命令由 server.js 所在机器执行'
    }]);
    const [input, setInput] = React.useState('');
    const [cwd, setCwd] = React.useState('');
    const [rootPath, setRootPath] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [history, setHistory] = React.useState([]);
    const historyIndex = React.useRef(-1);
    const bodyRef = React.useRef(null);
    const inputRef = React.useRef(null);
    const activeId = React.useRef(null);

    const push = React.useCallback(chunk => {
        setLines(current => {
            const next = current.concat(chunk);
            return next.length > MAX_LINES ? next.slice(next.length - MAX_LINES) : next;
        });
    }, []);

    React.useEffect(() => {
        if (!bridge) {
            setCwd('server.js 所在目录');
            return;
        }
        if (fwFiles.available()) {
            fwFiles.info().then(info => {
                if (info && info.ok && info.root) {
                    setRootPath(info.root);
                    setCwd(info.root);
                    return;
                }
                bridge.info().then(d => {
                    if (d && d.cwd) setCwd(d.cwd);
                });
            }).catch(() => {
                bridge.info().then(d => {
                    if (d && d.cwd) setCwd(d.cwd);
                });
            });
            return;
        }
        bridge.info().then(info => {
            if (info && info.cwd) setCwd(info.cwd);
        });
    }, [bridge]);

    React.useEffect(() => {
        if (!bridge) return undefined;
        return bridge.onEvent(event => {
            if (event.id !== activeId.current) return;
            if (event.type === 'data') {
                push({type: event.stream === 'stderr' ? 'err' : 'out', text: event.text});
            } else if (event.type === 'exit') {
                setBusy(false);
                activeId.current = null;
                push({
                    type: event.code === 0 ? 'info' : 'err',
                    text: `退出码 ${event.code}${event.error ? ` · ${event.error}` : ''}`
                });
            }
        });
    }, [bridge, push]);

    React.useEffect(() => {
        if (!bodyRef.current) return;
        bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }, [lines]);

    React.useEffect(() => {
        if (inputRef.current) inputRef.current.focus();
    }, []);

    const pushText = React.useCallback((text, type = 'out') => {
        const value = String(text == null ? '' : text);
        if (!value) return;
        const parts = value.replace(/\r\n/g, '\n').split('\n');
        push(parts.map(line => ({type, text: line})));
    }, [push]);

    /** 当前终端目录相对项目树根目录的路径；在根目录外时返回 null */
    const relCwd = () => {
        if (!rootPath) return '.';
        const root = rootPath.replace(/[\\/]+$/, '');
        const cur = String(cwd || root).replace(/[\\/]+$/, '');
        if (!cur || cur.toLowerCase() === root.toLowerCase()) return '.';
        const prefix = root + (root.includes('\\') ? '\\' : '/');
        if (cur.toLowerCase().startsWith(prefix.toLowerCase())) {
            return cur.slice(prefix.length).replace(/\\/g, '/') || '.';
        }
        return null;
    };

    const joinAbs = rel => {
        if (!rootPath) return rel;
        if (!rel || rel === '.') return rootPath;
        const sep = rootPath.includes('\\') ? '\\' : '/';
        return rootPath.replace(/[\\/]+$/, '') + sep + rel.replace(/[\\/]+/g, sep).replace(/^[\\/]+/, '');
    };

    /** 把用户输入转换为相对项目根的路径（绝对路径原样交给主进程校验） */
    const resolveArg = arg => {
        const rel = relCwd();
        if (rel === null) return null;
        const raw = String(arg == null ? '' : arg).trim();
        if (!raw || raw === '.') return rel;
        if (/^[a-zA-Z]:[\\/]/.test(raw) || raw.startsWith('\\\\') || raw.startsWith('/')) return raw;
        return rel === '.' ? raw : `${rel}/${raw}`;
    };

    /** 终端内置命令：返回 {handled:true} 表示已处理，false 交给系统 Shell */
    const runBuiltin = async raw => {
        const tokens = tokenize(raw);
        const name = (tokens.shift() || '').toLowerCase();
        const args = tokens;
        const plainArgs = args.filter(a => !a.startsWith('-'));
        const handled = extra => Object.assign({handled: true}, extra || {});
        const fail = msg => {
            push({type: 'err', text: msg});
            return handled();
        };
        const inside = () => {
            const rel = relCwd();
            if (rel === null) {
                push({type: 'err', text: '当前目录在项目根目录之外，内置命令不可用；请先 cd 回项目根目录。'});
                return null;
            }
            return rel;
        };
        const joinArg = arg => {
            const target = resolveArg(arg);
            if (target === null) {
                push({type: 'err', text: '当前目录在项目根目录之外；请先 cd 回项目根目录。'});
                return null;
            }
            return target;
        };

        switch (name) {
        case 'help':
        case '?':
            pushText(BUILTIN_HELP, 'info');
            return handled();
        case 'pwd':
            push({type: 'out', text: cwd || rootPath || '~'});
            return handled();
        case 'root': {
            const sub = (plainArgs[0] || '').toLowerCase();
            if (sub === 'open' || sub === '打开') {
                const res = await fwFiles.openPath('.');
                if (!res || !res.ok) return fail((res && res.error) || '打开失败');
                push({type: 'info', text: `已打开项目根目录：${rootPath}`});
                return handled();
            }
            if (sub === 'reveal' || sub === '定位') {
                const res = await fwFiles.revealPath('.');
                if (!res || !res.ok) return fail((res && res.error) || '定位失败');
                return handled();
            }
            push({type: 'out', text: rootPath || '（尚未取得项目根目录）'});
            return handled();
        }
        case 'cd': {
            const target = plainArgs[0] || '.';
            const res = await fwFiles.stat(target);
            if (!res || !res.ok) return fail((res && res.error) || `无法访问：${target}`);
            if (!res.exists) return fail(`目录不存在：${target}`);
            if (!res.isDir) return fail(`不是目录：${target}`);
            setCwd(joinAbs(res.path || '.'));
            return handled();
        }
        case 'ls':
        case 'dir': {
            const rel = inside();
            if (rel === null) return handled();
            const target = plainArgs[0] || '.';
            const res = await fwFiles.readDir(target);
            if (!res || !res.ok) return fail((res && res.error) || `无法读取目录：${target}`);
            const entries = res.entries || [];
            if (!entries.length) {
                push({type: 'info', text: '（空目录）'});
                return handled();
            }
            entries.forEach(entry => {
                const text = entry.isDir ?
                    `[目录]  ${entry.name}/` :
                    `[文件]  ${entry.name}  (${formatBytes(entry.size)})`;
                push({type: entry.isDir ? 'info' : 'out', text});
            });
            if (res.path && res.path !== '.') push({type: 'info', text: `共 ${entries.length} 项 · ${res.path}`});
            return handled();
        }
        case 'tree': {
            const rel = inside();
            if (rel === null) return handled();
            let target = '.';
            let depth = 4;
            plainArgs.forEach(arg => {
                if (/^\d+$/.test(arg) && depth === 4) depth = Number(arg);
                else target = arg;
            });
            const res = await fwFiles.tree(target, depth);
            if (!res || !res.ok) return fail((res && res.error) || `无法读取目录树：${target}`);
            pushText(res.text || '(空)', 'out');
            return handled();
        }
        case 'cat':
        case 'type': {
            const rel = inside();
            if (rel === null) return handled();
            if (!plainArgs.length) return fail('用法：cat <文件>');
            let hadError = false;
            for (const arg of plainArgs) {
                const target = joinArg(arg);
                if (target === null) return handled();
                const res = await fwFiles.readFile(target);
                if (!res || !res.ok) {
                    hadError = true;
                    push({type: 'err', text: (res && res.error) || `读取失败：${arg}`});
                    continue;
                }
                if (plainArgs.length > 1) push({type: 'info', text: `--- ${res.path || arg} ---`});
                const content = String(res.content == null ? '' : res.content);
                pushText(content.length > 30000 ? `${content.slice(0, 30000)}\n…（内容过长，仅显示前 30000 字符）` : content, 'out');
            }
            return handled({error: hadError});
        }
        case 'echo': {
            const m = raw.match(/^echo(?:\s+([\s\S]*))?$/i);
            let body = (m && m[1]) || '';
            const redirect = body.match(/(>>?)\s*("([^"]*)"|'([^']*)'|([^\s"']+))\s*$/);
            if (redirect) {
                const op = redirect[1];
                const fileName = redirect[3] || redirect[4] || redirect[5] || '';
                body = body.slice(0, redirect.index).trim();
                if (/^["'][\s\S]*["']$/.test(body)) body = body.slice(1, -1);
                const target = joinArg(fileName);
                if (target === null) return handled();
                const res = op === '>>' ?
                    await fwFiles.appendFile(target, `${body}\n`) :
                    await fwFiles.writeFile(target, `${body}\n`);
                if (!res || !res.ok) return fail((res && res.error) || `写入失败：${fileName}`);
                push({type: 'info', text: `${op === '>>' ? '已追加' : '已写入'} ${res.path || fileName}`});
                return handled();
            }
            if (/^["'][\s\S]*["']$/.test(body)) body = body.slice(1, -1);
            push({type: 'out', text: body});
            return handled();
        }
        case 'mkdir':
        case 'md': {
            if (!plainArgs.length) return fail('用法：mkdir <目录…>');
            let hadError = false;
            for (const arg of plainArgs) {
                const target = joinArg(arg);
                if (target === null) return handled();
                const res = await fwFiles.mkdir(target);
                if (!res || !res.ok) {
                    hadError = true;
                    push({type: 'err', text: (res && res.error) || `创建失败：${arg}`});
                } else push({type: 'info', text: `已创建目录：${res.path || arg}`});
            }
            return handled({error: hadError});
        }
        case 'touch': {
            if (!plainArgs.length) return fail('用法：touch <文件…>');
            let hadError = false;
            for (const arg of plainArgs) {
                const target = joinArg(arg);
                if (target === null) return handled();
                const exists = await fwFiles.exists(target);
                if (!exists || !exists.ok) {
                    hadError = true;
                    push({type: 'err', text: (exists && exists.error) || `检查失败：${arg}`});
                    continue;
                }
                if (exists.exists) {
                    push({type: 'info', text: `已存在：${exists.path || arg}`});
                    continue;
                }
                const res = await fwFiles.writeFile(target, '');
                if (!res || !res.ok) {
                    hadError = true;
                    push({type: 'err', text: (res && res.error) || `创建失败：${arg}`});
                } else push({type: 'info', text: `已创建文件：${res.path || arg}`});
            }
            return handled({error: hadError});
        }
        case 'rm':
        case 'del': {
            if (!plainArgs.length) return fail('用法：rm <路径…>');
            let hadError = false;
            for (const arg of plainArgs) {
                const target = joinArg(arg);
                if (target === null) return handled();
                const res = await fwFiles.remove(target);
                if (!res || !res.ok) {
                    hadError = true;
                    push({type: 'err', text: (res && res.error) || `删除失败：${arg}`});
                } else push({type: 'info', text: `已删除：${res.path || arg}`});
            }
            return handled({error: hadError});
        }
        case 'cp':
        case 'copy': {
            if (plainArgs.length < 2) return fail('用法：cp <源> <目标>');
            const from = joinArg(plainArgs[0]);
            const to = from === null ? null : joinArg(plainArgs[1]);
            if (from === null || to === null) return handled();
            const res = await fwFiles.copy(from, to);
            if (!res || !res.ok) return fail((res && res.error) || '复制失败');
            push({type: 'info', text: `已复制：${res.from} -> ${res.to}`});
            return handled();
        }
        case 'mv':
        case 'move':
        case 'ren': {
            if (plainArgs.length < 2) return fail('用法：mv <源> <目标>');
            const from = joinArg(plainArgs[0]);
            const to = from === null ? null : joinArg(plainArgs[1]);
            if (from === null || to === null) return handled();
            const res = await fwFiles.move(from, to);
            if (!res || !res.ok) return fail((res && res.error) || '移动失败');
            push({type: 'info', text: `已移动：${res.from} -> ${res.to}`});
            return handled();
        }
        case 'find':
        case 'grep': {
            const rel = inside();
            if (rel === null) return handled();
            const keyword = plainArgs.join(' ').trim();
            if (!keyword) return fail(`用法：${name} <关键词>`);
            const list = args.filter(a => !a.startsWith('-'));
            const res = await fwFiles.search(rel, keyword, name === 'grep');
            if (!res || !res.ok) return fail((res && res.error) || '搜索失败');
            const results = res.results || [];
            if (!results.length) {
                push({type: 'info', text: `没有匹配「${keyword}」的结果`});
                return handled();
            }
            results.forEach(item => {
                push({
                    type: 'out',
                    text: item.line ? `${item.path}:${item.line}  ${item.text}` : item.path
                });
            });
            push({type: 'info', text: `共 ${results.length} 条${res.truncated ? '（已截断）' : ''}`});
            return handled();
        }
        case 'stat': {
            if (!plainArgs.length) return fail('用法：stat <路径>');
            const target = joinArg(plainArgs[0]);
            if (target === null) return handled();
            const res = await fwFiles.stat(target);
            if (!res || !res.ok) return fail((res && res.error) || '读取失败');
            if (!res.exists) return fail(`路径不存在：${res.path || plainArgs[0]}`);
            push({
                type: 'out',
                text: `路径：${res.path}\n类型：${res.isDir ? '目录' : '文件'}\n大小：${formatBytes(res.size)}`
            });
            return handled();
        }
        case 'open': {
            if (!plainArgs.length) return fail('用法：open <路径>');
            const target = joinArg(plainArgs[0]);
            if (target === null) return handled();
            const res = await fwFiles.openPath(target);
            if (!res || !res.ok) return fail((res && res.error) || '打开失败');
            push({type: 'info', text: `已打开：${res.path || plainArgs[0]}`});
            return handled();
        }
        case 'reveal': {
            if (!plainArgs.length) return fail('用法：reveal <路径>');
            const target = joinArg(plainArgs[0]);
            if (target === null) return handled();
            const res = await fwFiles.revealPath(target);
            if (!res || !res.ok) return fail((res && res.error) || '定位失败');
            push({type: 'info', text: `已在资源管理器中显示：${res.path || plainArgs[0]}`});
            return handled();
        }
        case 'info':
        case 'sysinfo': {
            const res = await fwSystem.info();
            if (!res || !res.ok) return fail((res && res.error) || '无法读取系统信息');
            pushText([
                `FloorWarp ${res.appVersion || ''}`,
                `系统：${res.osVersion || res.platform}（${res.platform}/${res.arch}）`,
                `用户：${res.username || ''}@${res.hostname || ''}`,
                `CPU：${res.cpuModel || ''} × ${res.cpuCount || 0}`,
                `内存：${formatBytes(res.freeMem)} 可用 / ${formatBytes(res.totalMem)} 总计`,
                `Electron ${res.electron || ''} · Chrome ${res.chrome || ''} · Node ${res.node || ''}`,
                `项目根目录：${res.root || rootPath}`
            ].join('\n'), 'out');
            return handled();
        }
        case 'date': {
            const now = new Date();
            push({type: 'out', text: `${now.toLocaleString()}（${now.toISOString()}）`});
            return handled();
        }
        case 'history':
            if (!history.length) {
                push({type: 'info', text: '暂无历史命令'});
                return handled();
            }
            history.forEach((item, index) => {
                push({type: 'out', text: `${String(index + 1).padStart(3, ' ')}  ${item}`});
            });
            return handled();
        case 'version':
        case 'ver': {
            const res = await fwSystem.info();
            const version = res && res.ok && res.appVersion ? res.appVersion : '';
            push({type: 'out', text: version ? `FloorWarp ${version}` : 'FloorWarp'});
            return handled();
        }
        default:
            return {handled: false};
        }
    };

    const runCommand = async raw => {
        const command = raw.trim();
        if (!command) return;
        if (command === 'clear' || command === 'cls') {
            setLines([]);
            return;
        }
        setHistory(current => current.concat(command));
        historyIndex.current = -1;
        push({type: 'cmd', text: `${cwd || '~'}> ${command}`});
        setBusy(true);
        if (bridge) {
            if (fwFiles.available()) {
                let builtin = null;
                try {
                    builtin = await runBuiltin(command);
                } catch (error) {
                    push({type: 'err', text: `内置命令执行失败：${error && error.message ? error.message : error}`});
                    builtin = {handled: true};
                }
                if (builtin && builtin.handled) {
                    setBusy(false);
                    return;
                }
            }
            const result = await bridge.run({command, cwd});
            if (result && result.handled) {
                setBusy(false);
                if (result.error) push({type: 'err', text: result.error});
                if (result.cwd) setCwd(result.cwd);
                return;
            }
            if (!result || !result.ok) {
                setBusy(false);
                push({type: 'err', text: (result && result.message) || '命令启动失败'});
                return;
            }
            activeId.current = result.id;
            if (result.cwd) setCwd(result.cwd);
            return;
        }
        try {
            const result = await webRun(command, cwd);
            if (result.stdout) push({type: 'out', text: result.stdout});
            if (result.stderr) push({type: 'err', text: result.stderr});
            push({type: result.ok ? 'info' : 'err', text: `退出码 ${result.code}`});
        } catch (error) {
            push({type: 'err', text: `调用后端失败：${error.message}`});
        } finally {
            setBusy(false);
        }
    };

    const handleSubmit = event => {
        event.preventDefault();
        const value = input;
        setInput('');
        runCommand(value);
    };

    const handleKeyDown = event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (!history.length) return;
            const next = historyIndex.current < 0 ?
                history.length - 1 : Math.max(0, historyIndex.current - 1);
            historyIndex.current = next;
            setInput(history[next]);
            return;
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (historyIndex.current < 0) return;
            const next = historyIndex.current + 1;
            if (next >= history.length) {
                historyIndex.current = -1;
                setInput('');
            } else {
                historyIndex.current = next;
                setInput(history[next]);
            }
            return;
        }
        if (event.key === 'l' && event.ctrlKey) {
            event.preventDefault();
            setLines([]);
        }
    };

    const handleStop = () => {
        if (!bridge || !activeId.current) return;
        bridge.kill(activeId.current);
        activeId.current = null;
        setBusy(false);
    };

    return (
        <div className={styles.fwTerminal} role="dialog">
            <div className={styles.fwTerminalHeader}>
                <span className={styles.fwTerminalDot} />
                <span className={styles.fwTerminalTitle}>终端</span>
                <span className={styles.fwTerminalCwd} title={cwd}>{cwd}</span>
                {busy ? (
                    <button
                        className={styles.fwTerminalAction}
                        type="button"
                        onClick={handleStop}
                    >中断</button>
                ) : null}
                <button
                    className={styles.fwTerminalAction}
                    type="button"
                    onClick={() => setLines([])}
                >清屏</button>
                <button
                    className={styles.fwTerminalAction}
                    title="关闭"
                    aria-label="关闭"
                    type="button"
                    onClick={onClose}
                >×</button>
            </div>
            <div className={styles.fwTerminalBody} ref={bodyRef}>
                {lines.map((line, index) => (
                    <Line key={index} line={line} />
                ))}
                {busy ? <div className={styles.fwTerminalCursor}>▌</div> : null}
            </div>
            <form className={styles.fwTerminalInputRow} onSubmit={handleSubmit}>
                <span className={styles.fwTerminalPrompt}>&gt;</span>
                <input
                    className={styles.fwTerminalInput}
                    placeholder={bridge ? '输入命令，回车执行（输入 help 查看内置命令，clear 清屏）' : '输入命令（由 server.js 执行）'}
                    ref={inputRef}
                    spellCheck={false}
                    value={input}
                    onChange={event => setInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
            </form>
        </div>
    );
};

TerminalPanel.propTypes = {
    onClose: PropTypes.func.isRequired
};

export default TerminalPanel;
