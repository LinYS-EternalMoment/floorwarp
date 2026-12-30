import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import {desktopTerminal} from '../desktop.js';
import styles from './shell.css';

const MAX_LINES = 800;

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
                    placeholder={bridge ? '输入命令，回车执行（cd 切换目录，clear 清屏）' : '输入命令（由 server.js 执行）'}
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
