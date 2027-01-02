import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import styles from './shell.css';

/**
 * 右键菜单：视觉沿用 TurboWarp / Scratch 原生右键菜单（深色圆角、悬停高亮、分组分隔线）。
 * 用法：const menu = useContextMenu(); onContextMenu={e => menu.open(e, items)}。
 * 支持：separator 分隔线、section 分组标题、checked 勾选、hint 快捷键、items 子菜单。
 */

const normalize = items => (items || []).filter(Boolean);

export const ContextMenu = ({x, y, items, onClose, nested, parentRect}) => {
    const ref = React.useRef(null);
    const [pos, setPos] = React.useState({left: x, top: y, ready: false});
    const [openSub, setOpenSub] = React.useState(null);

    React.useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return undefined;
        const rect = node.getBoundingClientRect();
        const margin = 6;
        let left;
        if (nested && parentRect) {
            left = parentRect.right + 2;
            if (left + rect.width > window.innerWidth - margin) {
                left = parentRect.left - rect.width - 2;
            }
        } else {
            left = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin));
        }
        const top = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin));
        setPos({left, top, ready: true});
        return undefined;
    }, [x, y, items, nested, parentRect]);

    React.useEffect(() => {
        if (nested) return undefined;
        const onDown = event => {
            if (ref.current && ref.current.contains(event.target)) return;
            onClose();
        };
        const onKey = event => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onClose();
            }
        };
        const onAny = () => onClose();
        window.addEventListener('mousedown', onDown, true);
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('resize', onAny);
        window.addEventListener('blur', onAny);
        return () => {
            window.removeEventListener('mousedown', onDown, true);
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('resize', onAny);
            window.removeEventListener('blur', onAny);
        };
    }, [onClose, nested]);

    const list = normalize(items);
    const currentSub = openSub && list[openSub.index] && list[openSub.index].items
        ? list[openSub.index]
        : null;

    return (
        <div
            className={styles.ctxMenu}
            ref={ref}
            role="menu"
            style={{
                left: pos.left,
                top: pos.top,
                visibility: pos.ready ? 'visible' : 'hidden'
            }}
            onContextMenu={event => event.preventDefault()}
            onMouseLeave={() => {
                if (nested) setOpenSub(null);
            }}
        >
            {list.map((item, index) => {
                if (item.separator) {
                    return <div className={styles.ctxSeparator} key={`sep-${index}`} />;
                }
                if (item.section) {
                    return <div className={styles.ctxSection} key={`sec-${index}`}>{item.section}</div>;
                }
                const hasSub = Array.isArray(item.items) && item.items.length > 0;
                const subOpen = Boolean(currentSub && currentSub === item);
                return (
                    <div
                        className={styles.ctxItemWrap}
                        key={item.id || `${item.label}-${index}`}
                        onMouseEnter={event => setOpenSub(hasSub ? {
                            index,
                            rect: event.currentTarget.getBoundingClientRect()
                        } : null)}
                    >
                        <button
                            className={classNames(
                                styles.ctxItem,
                                item.danger && styles.ctxItemDanger,
                                item.disabled && styles.ctxItemDisabled,
                                subOpen && styles.ctxItemSubOpen
                            )}
                            disabled={Boolean(item.disabled)}
                            role="menuitem"
                            title={item.title || ''}
                            type="button"
                            onClick={event => {
                                if (item.disabled) return;
                                if (hasSub) {
                                    setOpenSub({index, rect: event.currentTarget.getBoundingClientRect()});
                                    return;
                                }
                                onClose();
                                if (item.onClick) item.onClick();
                            }}
                        >
                            <span className={styles.ctxCheck}>{item.checked ? '✓' : ''}</span>
                            <span className={styles.ctxLabel}>{item.label}</span>
                            {item.hint ? <span className={styles.ctxHint}>{item.hint}</span> : null}
                            {hasSub ? <span className={styles.ctxSubArrow}>›</span> : null}
                        </button>
                        {hasSub && subOpen ? (
                            <ContextMenu
                                items={item.items}
                                nested
                                onClose={onClose}
                                parentRect={openSub.rect}
                                x={pos.left}
                                y={pos.top}
                            />
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
};

ContextMenu.propTypes = {
    x: PropTypes.number.isRequired,
    y: PropTypes.number.isRequired,
    items: PropTypes.arrayOf(PropTypes.object),
    onClose: PropTypes.func.isRequired,
    nested: PropTypes.bool,
    parentRect: PropTypes.object
};

ContextMenu.defaultProps = {
    items: [],
    nested: false,
    parentRect: null
};

export const useContextMenu = () => {
    const [menu, setMenu] = React.useState(null);
    const close = React.useCallback(() => setMenu(null), []);
    const open = React.useCallback((event, items) => {
        // 高级菜单统一接管外壳旧菜单，不阻止冒泡，保证只显示选项更多的新菜单。
        if (window.__fwUseSuperContextMenu) return;
        const list = normalize(items);
        if (!list.length) return;
        if (event) {
            // 标记这套外壳旧菜单已经处理过；高级菜单在 document 冒泡阶段检查此标记。
            // 这样不会重复弹两套菜单，同时 Scratch 原生积木/输入菜单不受影响。
            const nativeEvent = event.nativeEvent || event;
            nativeEvent.__fwLegacyContextMenu = true;
            event.preventDefault();
            event.stopPropagation();
        }
        const x = event && Number.isFinite(event.clientX) ? event.clientX : Math.round(window.innerWidth / 2);
        const y = event && Number.isFinite(event.clientY) ? event.clientY : Math.round(window.innerHeight / 3);
        setMenu({x, y, items: list});
    }, []);
    const openAt = React.useCallback((x, y, items) => {
        const list = normalize(items);
        if (!list.length) return;
        setMenu({x, y, items: list});
    }, []);
    const node = menu ? (
        <ContextMenu items={menu.items} x={menu.x} y={menu.y} onClose={close} />
    ) : null;
    return {menu, open, openAt, close, node};
};

/** 简易输入弹窗：重命名项目 / 角色 / 节点 / 机器码版本时用，Electron 里没有原生 prompt */
export const PromptDialog = ({title, label, value, placeholder, onCancel, onConfirm}) => {
    const [text, setText] = React.useState(value || '');
    const inputRef = React.useRef(null);

    React.useEffect(() => {
        const timer = window.setTimeout(() => {
            if (inputRef.current) {
                inputRef.current.focus();
                inputRef.current.select();
            }
        }, 20);
        return () => window.clearTimeout(timer);
    }, []);

    const submit = () => {
        // 以输入框的真实值为准，避免受控组件在极端情况下状态还没回写
        const next = String((inputRef.current && inputRef.current.value) || text).trim();
        if (!next) return;
        onConfirm(next);
    };

    return (
        <div className={styles.promptBackdrop} onMouseDown={event => {
            if (event.target === event.currentTarget) onCancel();
        }}>
            <div className={styles.promptBox} onKeyDown={event => {
                if (event.key === 'Escape') onCancel();
            }}>
                <div className={styles.promptTitle}>{title}</div>
                {label ? <div className={styles.promptLabel}>{label}</div> : null}
                <input
                    className={styles.promptInput}
                    placeholder={placeholder || ''}
                    ref={inputRef}
                    value={text}
                    onChange={event => setText(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === 'Enter') submit();
                    }}
                />
                <div className={styles.promptActions}>
                    <button className={styles.promptBtn} type="button" onClick={onCancel}>取消</button>
                    <button className={styles.promptBtnPrimary} type="button" onClick={submit}>确定</button>
                </div>
            </div>
        </div>
    );
};

PromptDialog.propTypes = {
    title: PropTypes.string,
    label: PropTypes.string,
    value: PropTypes.string,
    placeholder: PropTypes.string,
    onCancel: PropTypes.func.isRequired,
    onConfirm: PropTypes.func.isRequired
};
