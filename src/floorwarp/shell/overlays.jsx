import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import {formatCombo, groupShortcuts, searchCommands} from './shortcuts.js';
import styles from './shell.css';

/** 浮层统一用 Esc 关闭，焦点在哪都能关掉 */
export const useEscapeClose = onClose => {
    React.useEffect(() => {
        const onKeyDown = event => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);
};

/**
 * Ctrl+K 命令面板：搜索并执行任意命令。
 * 列表里的顺序来自命令表的分组，键盘上下选择、Enter 执行、Esc 关闭。
 */
export const CommandPalette = ({commands, onClose}) => {
    const [query, setQuery] = React.useState('');
    const [index, setIndex] = React.useState(0);
    const list = React.useMemo(() => searchCommands(commands, query), [commands, query]);

    useEscapeClose(onClose);

    React.useEffect(() => {
        setIndex(0);
    }, [query]);

    const run = command => {
        if (!command) return;
        onClose();
        if (command.run) command.run();
    };

    const handleKeyDown = event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
        }
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setIndex(prev => (list.length ? (prev + 1) % list.length : 0));
            return;
        }
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            setIndex(prev => (list.length ? (prev - 1 + list.length) % list.length : 0));
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            run(list[index]);
        }
    };

    let lastGroup = '';
    return (
        <div className={styles.cmdBackdrop} onPointerDown={onClose}>
            <div
                className={styles.cmdPanel}
                role="dialog"
                onPointerDown={event => event.stopPropagation()}
            >
                <input
                    autoFocus
                    className={styles.cmdSearch}
                    placeholder="输入命令名称或快捷键，例如：新建节点 / Ctrl+Z"
                    type="text"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <div className={styles.cmdList} onWheel={event => event.stopPropagation()}>
                    {list.map((command, i) => {
                        const header = command.group && command.group !== lastGroup ? command.group : '';
                        lastGroup = command.group || '';
                        return (
                            <React.Fragment key={command.id}>
                                {header ? <div className={styles.cmdGroupTitle}>{header}</div> : null}
                                <button
                                    className={classNames(styles.cmdItem, i === index && styles.cmdItemActive)}
                                    type="button"
                                    onMouseEnter={() => setIndex(i)}
                                    onClick={() => run(command)}
                                >
                                    <span className={styles.cmdItemTitle}>{command.title}</span>
                                    {command.combo ? (
                                        <span className={styles.cmdItemCombo}>{formatCombo(command.combo)}</span>
                                    ) : null}
                                </button>
                            </React.Fragment>
                        );
                    })}
                    {!list.length ? <div className={styles.cmdEmpty}>没有匹配的命令</div> : null}
                </div>
                <div className={styles.cmdFooter}>
                    <span>↑↓ 选择</span>
                    <span>Enter 执行</span>
                    <span>Esc 关闭</span>
                </div>
            </div>
        </div>
    );
};

CommandPalette.propTypes = {
    commands: PropTypes.array.isRequired,
    onClose: PropTypes.func.isRequired
};

/** 快捷键速查内容体：F1 弹窗与设置中心共用同一份代码 */
export const ShortcutHelpBody = ({commands}) => {
    const groups = React.useMemo(() => groupShortcuts(commands), [commands]);
    if (!groups.length) {
        return <div className={styles.helpBody}>当前界面没有已注册的快捷键。</div>;
    }
    return (
        <React.Fragment>
            {groups.map(group => (
                <div key={group.group} className={styles.helpGroup}>
                    <div className={styles.helpGroupTitle}>{group.group}</div>
                    {group.items.map(command => (
                        <div key={command.id} className={styles.helpRow}>
                            <span className={styles.helpRowTitle}>{command.title}</span>
                            <kbd className={styles.helpCombo}>{formatCombo(command.combo)}</kbd>
                        </div>
                    ))}
                </div>
            ))}
        </React.Fragment>
    );
};

ShortcutHelpBody.propTypes = {
    commands: PropTypes.array.isRequired
};

/** F1 快捷键速查表，内容与命令表同源（设置中心的快捷键栏目共用 ShortcutHelpBody） */
export const ShortcutHelp = ({commands, onClose}) => {
    useEscapeClose(onClose);
    return (
        <div className={styles.cmdBackdrop} onPointerDown={onClose}>
            <div
                className={styles.helpPanel}
                role="dialog"
                onPointerDown={event => event.stopPropagation()}
            >
                <div className={styles.helpHeader}>
                    <span className={styles.helpTitle}>键盘快捷键</span>
                    <span className={styles.helpSub}>按 Ctrl+K 可以搜索所有命令</span>
                    <button className={styles.helpClose} title="关闭（Esc）" type="button" onClick={onClose}>×</button>
                </div>
                <div className={styles.helpBody}>
                    <ShortcutHelpBody commands={commands} />
                </div>
            </div>
        </div>
    );
};

ShortcutHelp.propTypes = {
    commands: PropTypes.array.isRequired,
    onClose: PropTypes.func.isRequired
};

/** 轻量提示条：保存版本、撤销、误操作反馈都用它，避免弹窗打断操作 */
export const Toast = ({toast}) => {
    if (!toast) return null;
    return (
        <div className={classNames(
            styles.fwToast,
            toast.type === 'ok' && styles.fwToastOk,
            toast.type === 'warn' && styles.fwToastWarn
        )}>
            {toast.text}
        </div>
    );
};

Toast.propTypes = {
    toast: PropTypes.shape({
        text: PropTypes.string,
        type: PropTypes.string
    })
};

Toast.defaultProps = {
    toast: null
};
