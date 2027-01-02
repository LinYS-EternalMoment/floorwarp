import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {
    ACTIONS,
    buildSuperMenu,
    classifyContext,
    clearCompileErrors,
    isNativeMenuZone,
    readErrors,
    recordCompileError,
    getSuperMenuHandlers
} from '../super-menu/core.js';
import {
    askSonar,
    attachErrorTracker,
    compileMachine,
    getExtensionExamples,
    getExtensionMeta,
    getExtensionSource,
    listMachineVersions,
    rerunMachine,
    runMachine,
    runVersion,
    selectiveCompile,
    softCompile,
    stopProject,
    switchVersion,
    uninstallExtension
} from '../super-menu/engine.js';
import {ContextMenu} from './context-menu.jsx';
import styles from './shell.css';

const copyText = text => {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = String(text || '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (e) {
            // 旧浏览器不支持 execCommand 时返回 false
        }
        document.body.removeChild(ta);
        return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(String(text || '')).then(() => true).catch(fallback);
    }
    return Promise.resolve(fallback());
};

/**
 * 超级右键菜单：
 *  - 绿旗 / 运行按钮 → 编译、运行、版本切换、软编译、选择编译；
 *  - 扩展分类 / 扩展卡片 → 卸载、查看源代码、查看事例、问 Soner；
 *  - 其它区域 → 全区域通用超级菜单（输入框 / 代码编辑器 / Blockly 积木保留原生菜单）。
 * 全局只挂载一次，任何外壳与模式选择页都生效。
 */
const SuperContextMenu = ({vm}) => {
    const [menu, setMenu] = React.useState(null);
    const [toast, setToast] = React.useState('');
    const [viewer, setViewer] = React.useState(null);
    const [confirm, setConfirm] = React.useState(null);
    const [versions, setVersions] = React.useState(() => listMachineVersions());
    const [errors, setErrors] = React.useState(() => readErrors());
    const menuRef = React.useRef(null);
    const toastTimer = React.useRef(null);

    const showToast = React.useCallback(text => {
        setToast(String(text || ''));
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(''), 3200);
    }, []);

    const refresh = React.useCallback(() => {
        setVersions(listMachineVersions());
        setErrors(readErrors());
        const handlers = getSuperMenuHandlers();
        if (handlers && typeof handlers.getVersions === 'function') {
            const next = handlers.getVersions();
            if (Array.isArray(next)) setVersions(next);
        }
    }, []);

    React.useEffect(() => {
        const detach = attachErrorTracker(vm);
        window.__fwUseSuperContextMenu = true;
        window.addEventListener('fw:machine-versions-changed', refresh);
        window.addEventListener('fw:super-menu-refresh', refresh);
        return () => {
            detach();
            window.removeEventListener('fw:machine-versions-changed', refresh);
            window.removeEventListener('fw:super-menu-refresh', refresh);
            if (toastTimer.current) clearTimeout(toastTimer.current);
        };
    }, [vm, refresh]);

    const openAt = React.useCallback((x, y, context) => {
        refresh();
        const selection = typeof window !== 'undefined' && window.getSelection
            ? String(window.getSelection().toString() || '').trim().slice(0, 400)
            : '';
        setMenu({x, y, context, selection});
    }, [refresh]);

    React.useEffect(() => {
        const shouldOpen = node => {
            if (isNativeMenuZone(node)) return false;
            const context = classifyContext(node, vm);
            // 无特定内容的普通区域：不弹超级菜单，放行原生（浏览器/Electron 默认无菜单）
            if (context.zone === 'global') {
                const selection = typeof window !== 'undefined' && window.getSelection
                    ? String(window.getSelection().toString() || '').trim()
                    : '';
                if (!selection) return false;
            }
            return context;
        };
        const onCapture = event => {
            const context = shouldOpen(event.target);
            if (!context) return;
            // 在 document 捕获阶段统一接管，避免 React 旧菜单先生成后再重复叠加。
            event.preventDefault();
            event.stopPropagation();
            openAt(event.clientX, event.clientY, context);
        };
        const onBubble = event => {
            if (event.defaultPrevented || event.__fwLegacyContextMenu) return;
            const context = shouldOpen(event.target);
            if (!context) return;
            if (menuRef.current && menuRef.current.contains(event.target)) return;
            event.preventDefault();
            event.stopPropagation();
            openAt(event.clientX, event.clientY, context);
        };
        document.addEventListener('contextmenu', onCapture, true);
        document.addEventListener('contextmenu', onBubble, false);
        return () => {
            document.removeEventListener('contextmenu', onCapture, true);
            document.removeEventListener('contextmenu', onBubble, false);
            window.__fwUseSuperContextMenu = false;
        };
    }, [vm, openAt]);

    const shellAction = (name, ...args) => {
        const handlers = getSuperMenuHandlers();
        if (handlers && typeof handlers[name] === 'function') {
            handlers[name](...args);
            return true;
        }
        window.dispatchEvent(new CustomEvent('fw:super-menu-command', {detail: {command: name, args}}));
        return false;
    };

    const handleAction = (action, payload, context) => {
        switch (action) {
        case ACTIONS.COMPILE: {
            const res = compileMachine(vm);
            if (!res.ok) return showToast(`编译失败：${res.error}`);
            showToast(res.duplicate ? '当前机器码已是最新版本' : `已编译 · ${res.version.name}`);
            refresh();
            shellAction('onVersionsChanged');
            return undefined;
        }
        case ACTIONS.RUN: {
            const res = runMachine(vm);
            return showToast(res.ok ? '已运行项目' : `运行失败：${res.error}`);
        }
        case ACTIONS.COMPILE_RUN: {
            const res = compileMachine(vm);
            if (!res.ok) return showToast(`编译失败：${res.error}`);
            const runRes = runMachine(vm);
            refresh();
            shellAction('onVersionsChanged');
            return showToast(runRes.ok ? `已编译并运行 · ${res.version.name}` : `运行失败：${runRes.error}`);
        }
        case ACTIONS.RECOMPILE: {
            const res = compileMachine(vm, {force: true});
            if (!res.ok) return showToast(`重新编译失败：${res.error}`);
            refresh();
            shellAction('onVersionsChanged');
            return showToast(`已重新编译 · ${res.version.name}`);
        }
        case ACTIONS.RERUN: {
            const res = rerunMachine(vm);
            return showToast(res.ok ? '已重新运行' : `重新运行失败：${res.error}`);
        }
        case ACTIONS.SOFT_COMPILE: {
            const res = softCompile(vm);
            return showToast(res.ok
                ? `软编译通过（${res.size} B），已立即删除编译结果`
                : `软编译失败：${res.error}`);
        }
        case ACTIONS.SELECTIVE_COMPILE: {
            const res = selectiveCompile(vm, errors);
            if (!res.ok) return showToast(res.error || '选择编译失败');
            // 编译成功的报错点移出列表，仍然失败的保留以便下次继续编译
            const remaining = (Array.isArray(errors) ? errors : []).filter(err => {
                const hit = (res.results || []).find(r => r.targetId === err.targetId && r.topBlockId === err.topBlockId);
                return hit && !hit.ok;
            });
            clearCompileErrors();
            remaining.forEach(err => recordCompileError(err));
            refresh();
            return showToast(`选择编译完成：成功 ${res.compiled} / 失败 ${res.failed}（仅编译报错脚本）`);
        }
        case ACTIONS.CLEAR_ERRORS: {
            clearCompileErrors();
            refresh();
            return showToast('已清空报错记录');
        }
        case ACTIONS.SWITCH_VERSION: {
            return switchVersion(vm, payload).then(res => {
                if (!res.ok) return showToast(`切换失败：${res.error}`);
                shellAction('onVersionsChanged');
                return showToast(`已切换到机器码 · ${res.version.name}`);
            });
        }
        case ACTIONS.RUN_VERSION: {
            return runVersion(vm, payload).then(res => {
                if (!res.ok) return showToast(`运行失败：${res.error}`);
                return showToast(`已重新运行机器码 · ${res.version.name}`);
            });
        }
        case ACTIONS.MANAGE_VERSIONS:
            shellAction('manageVersions');
            return undefined;
        case ACTIONS.EXT_UNINSTALL: {
            const meta = getExtensionMeta(vm, context.extensionId);
            setConfirm({
                title: '卸载扩展',
                text: `确定要卸载「${meta.name}」（${context.extensionId}）吗？项目里属于这个扩展的积木会一起移除。`,
                onConfirm: () => {
                    const res = uninstallExtension(vm, context.extensionId);
                    setConfirm(null);
                    showToast(res.ok
                        ? `已卸载扩展「${meta.name}」，移除 ${res.removedBlocks} 个积木`
                        : `卸载失败：${res.error}`);
                    refresh();
                }
            });
            return undefined;
        }
        case ACTIONS.EXT_SOURCE: {
            const res = getExtensionSource(vm, context.extensionId);
            if (!res.ok) return showToast(res.error);
            setViewer({
                title: `扩展源代码 · ${res.filename}`,
                code: res.code,
                url: res.kind === 'url' ? res.filename : ''
            });
            return undefined;
        }
        case ACTIONS.EXT_EXAMPLES: {
            const res = getExtensionExamples(vm, context.extensionId);
            if (!res.ok) return showToast(res.error);
            setViewer({title: `扩展事例 · ${res.name}`, code: res.text, url: ''});
            return undefined;
        }
        case ACTIONS.EXT_ASK_SONAR: {
            const meta = getExtensionMeta(vm, context.extensionId);
            const question = `请帮我看看 FloorWarp 扩展「${meta.name}」（${context.extensionId}）：介绍它的主要积木，并给出一个可以直接照着搭的示例脚本。`;
            askSonar(question);
            const opened = shellAction('openSonar');
            return showToast(opened ? '已把扩展问题发给 Soner' : '已把问题预填进 Sonar，打开 Sonar 页签即可继续');
        }
        case ACTIONS.EXT_COPY_ID:
            copyText(context.extensionId).then(ok => showToast(ok ? '已复制扩展 ID' : '复制失败'));
            return undefined;
        case ACTIONS.STOP: {
            const res = stopProject(vm);
            return showToast(res.ok ? '已停止项目' : `停止失败：${res.error}`);
        }
        case ACTIONS.COPY_TEXT:
            copyText(payload).then(ok => showToast(ok ? '已复制选中文本' : '复制失败'));
            return undefined;
        case ACTIONS.COPY_LINK:
            copyText(payload).then(ok => showToast(ok ? '已复制链接' : '复制失败'));
            return undefined;
        case ACTIONS.OPEN_LINK:
            window.open(payload, '_blank', 'noopener,noreferrer');
            return undefined;
        case ACTIONS.OPEN_EXTENSION_HUB:
            shellAction('openExtensionHub');
            return undefined;
        case ACTIONS.OPEN_SETTINGS:
            shellAction('openSettings');
            return undefined;
        case ACTIONS.OPEN_TERMINAL:
            shellAction('openTerminal');
            return undefined;
        case ACTIONS.OPEN_SONAR:
            shellAction('openSonar');
            return undefined;
        case ACTIONS.OPEN_COMMAND:
            shellAction('openCommand');
            return undefined;
        case ACTIONS.EXPORT_HTML:
            shellAction('exportHtml');
            return undefined;
        case ACTIONS.SAVE_PROJECT:
            shellAction('saveProject');
            return undefined;
        case ACTIONS.RESET_LAYOUT:
            shellAction('resetLayout');
            return undefined;
        case ACTIONS.ADD_NODE:
            shellAction('addNode');
            return undefined;
        case ACTIONS.NEW_SPRITE_2D:
            shellAction('newSprite2D');
            return undefined;
        case ACTIONS.NEW_SPRITE_3D:
            shellAction('newSprite3D');
            return undefined;
        case ACTIONS.ZOOM_STAGE:
            shellAction('zoomStage');
            return undefined;
        case ACTIONS.TOGGLE_TURBO:
            shellAction('toggleTurbo');
            return undefined;
        case ACTIONS.TOGGLE_FRAMERATE:
            shellAction('toggleFramerate');
            return undefined;
        default:
            return undefined;
        }
    };

    const decorate = items => (items || []).map(entry => {
        if (entry.separator || entry.section) return {...entry};
        if (Array.isArray(entry.items) && entry.items.length) {
            return {...entry, items: decorate(entry.items)};
        }
        return {
            ...entry,
            onClick: () => handleAction(entry.action, entry.payload, menu ? menu.context : {})
        };
    });

    const rendered = menu ? decorate(buildSuperMenu(menu.context, {
        versions,
        errors,
        selection: menu.selection
    })) : [];

    return (
        <div ref={menuRef}>
            {menu ? (
                <ContextMenu
                    x={menu.x}
                    y={menu.y}
                    items={rendered}
                    onClose={() => setMenu(null)}
                />
            ) : null}
            {toast ? <div className={styles.superMenuToast}>{toast}</div> : null}
            {viewer ? (
                <div
                    className={styles.promptBackdrop}
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) setViewer(null);
                    }}
                >
                    <div className={styles.superMenuViewer}>
                        <div className={styles.promptTitle}>{viewer.title}</div>
                        <pre className={styles.superMenuCode}>{viewer.code}</pre>
                        <div className={styles.promptActions}>
                            {viewer.url ? (
                                <button
                                    className={styles.promptBtn}
                                    type="button"
                                    onClick={() => window.open(viewer.url, '_blank', 'noopener,noreferrer')}
                                >打开源码地址</button>
                            ) : null}
                            <button
                                className={styles.promptBtn}
                                type="button"
                                onClick={() => copyText(viewer.code).then(ok => showToast(ok ? '已复制' : '复制失败'))}
                            >复制</button>
                            <button
                                className={styles.promptBtnPrimary}
                                type="button"
                                onClick={() => setViewer(null)}
                            >关闭</button>
                        </div>
                    </div>
                </div>
            ) : null}
            {confirm ? (
                <div
                    className={styles.promptBackdrop}
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) setConfirm(null);
                    }}
                >
                    <div className={styles.promptBox}>
                        <div className={styles.promptTitle}>{confirm.title}</div>
                        <div className={styles.promptLabel}>{confirm.text}</div>
                        <div className={styles.promptActions}>
                            <button className={styles.promptBtn} type="button" onClick={() => setConfirm(null)}>取消</button>
                            <button className={styles.promptBtnPrimary} type="button" onClick={confirm.onConfirm}>确定</button>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
};

SuperContextMenu.propTypes = {
    vm: PropTypes.instanceOf(VM)
};

export default SuperContextMenu;
