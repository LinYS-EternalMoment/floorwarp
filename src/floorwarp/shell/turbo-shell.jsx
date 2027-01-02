import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {
    BLOCKS_TAB_INDEX,
    COSTUMES_TAB_INDEX,
    SOUNDS_TAB_INDEX
} from '../../reducers/editor-tab';
import FloorWarpModeler from '../modeler/modeler.jsx';
import Empty3DWorkspace from '../modeler/empty-workspace.jsx';
import WorkspaceWindows from './workspace-windows.jsx';
import NativeWorkspaceView from './native-workspace-view.jsx';
import {isDesktop} from '../desktop.js';
import {is3DTarget, notify} from '../engine.js';
import {createNode, getNodes, saveNodes} from '../nodes.js';
import FileProjectPanel from './file-project-panel.jsx';
import TopbarIcon from './topbar-icons.jsx';
import {commitProject} from './git-panel.jsx';
import {exportStandaloneHtml} from '../export-standalone.js';
import {createHistory} from './history.js';
import {registerSuperMenuHandlers} from '../super-menu/core.js';
import AnimationTimeline from './animation-timeline.jsx';
import ExtensionHub from './extension-hub.jsx';
import PluginSettingsWindow from './plugin-settings-window.jsx';
import {CommandPalette, ShortcutHelp, Toast} from './overlays.jsx';
import PerformancePanel from './performance.jsx';
import {combo, useShortcuts} from './shortcuts.js';
import TerminalPanel from './terminal.jsx';
import ThemeToggle from './theme-toggle.jsx';
import {BrandCube} from './title-bar.jsx';
import VersionStage from './version-stage.jsx';
import ZtodoPanel from '../ztodo/ztodo.jsx';
import SonarPanel from '../sonar/sonar.jsx';
import {loadVersions, removeVersion, saveVersion} from './versions.js';
import WindowControls from './window-controls.jsx';
import {
    Canvas2D,
    Inspector,
    NodePalette,
    StageView,
    SceneTree,
    StorePanel,
    create2DSprite,
    create3DSpriteOfShape,
    getEditingTarget,
    getTargets,
    round2,
    useVmEvents,
    SiteLinks
} from './shell-common.jsx';
import styles from './shell.css';

const LAYOUT_KEY = 'fw.turbowarp.layout.v1';

const readLayout = () => {
    try {
        const raw = window.localStorage.getItem(LAYOUT_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
        return {};
    }
};

const WORKBENCH_TABS = [
    {id: 'canvas', label: '2D 画布'},
    {id: 'modeler', label: '3D 建模'},
    {id: 'anim', label: '动画'},
    {id: 'versions', label: '版本舞台'},
    {id: 'vcs', label: '文件项目管理'},
    {id: 'ztodo', label: '转码'},
    {id: 'sonar', label: 'Sonar'},
    {id: 'store', label: '扩展'}
];

/**
 * TurboWarp 原版外壳。
 * 保留 TurboWarp 的菜单栏、积木 / 造型 / 声音标签与舞台布局，
 * 顶部补一条和 Godot / VS Code 模式一致的统一顶栏（项目名 + 窗口按钮 + 快捷操作），
 * 并把后加的「工作台」（2D 画布 / 3D 建模 / 版本控制 / 扩展）、命令面板、
 * 快捷键速查、终端、性能设置等能力全部接进来，三种模式的功能保持一致。
 */
const TurboShell = props => {
    const {
        vm,
        onExtensionButtonClick,
        onActivateTab,
        onSwitchMode,
        children
    } = props;

    const initialLayout = React.useMemo(readLayout, []);
    const [workbenchOpen, setWorkbenchOpen] = React.useState(initialLayout.workbenchOpen === true);
    const [workbenchTab, setWorkbenchTab] = React.useState(() => (
        WORKBENCH_TABS.some(item => item.id === initialLayout.workbenchTab) ?
            initialLayout.workbenchTab : 'canvas'
    ));
    const [selectedNodeId, setSelectedNodeId] = React.useState(null);
    const [versions, setVersions] = React.useState(() => loadVersions());
    const [stageTabId, setStageTabId] = React.useState('live');
    const [paletteOpen, setPaletteOpen] = React.useState(false);
    const [commandOpen, setCommandOpen] = React.useState(false);
    const [helpOpen, setHelpOpen] = React.useState(false);
    const [terminalOpen, setTerminalOpen] = React.useState(false);
    const [perfOpen, setPerfOpen] = React.useState(false);
    const [hubOpen, setHubOpen] = React.useState(false);
    const [pluginOpen, setPluginOpen] = React.useState(false);
    const [workspace, setWorkspace] = React.useState([]);
    const nativeRoot = React.useRef(null);
    const [toast, setToast] = React.useState(null);
    const historyRef = React.useRef(null);
    if (!historyRef.current) historyRef.current = createHistory();
    const [, setHistoryTick] = React.useState(0);
    const toastTimer = React.useRef(0);

    const showToast = (text, type = 'info') => {
        if (!text) return;
        setToast({text, type});
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 2600);
    };

    React.useEffect(() => () => window.clearTimeout(toastTimer.current), []);
    React.useEffect(() => {
        const openHub = () => setHubOpen(true);
        window.__fwHubAvailable = true;
        window.addEventListener('fw:open-extension-hub', openHub);
        window.__fwPluginsAvailable = true;
        const openPlugins = () => setPluginOpen(true);
        window.addEventListener('fw:open-plugins', openPlugins);
        return () => {
            window.__fwHubAvailable = false;
            window.removeEventListener('fw:open-extension-hub', openHub);
            window.__fwPluginsAvailable = false;
            window.removeEventListener('fw:open-plugins', openPlugins);
        };
    }, []);

    React.useEffect(() => {
        const openWorkspace = () => {
            setWorkbenchOpen(false);
            if (onActivateTab) onActivateTab(BLOCKS_TAB_INDEX);
            setWorkspace([{id: 'tw-stage-window', view: 'stage'}, {id: 'tw-code-window', view: 'code'}]);
        };
        window.addEventListener('fw:open-workspace', openWorkspace);
        return () => window.removeEventListener('fw:open-workspace', openWorkspace);
    }, [onActivateTab]);

    React.useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({
                    workbenchOpen,
                    workbenchTab
                }));
            } catch (e) {
                // 隐私模式下写入失败可以忽略
            }
        }, 240);
        return () => window.clearTimeout(timer);
    }, [workbenchOpen, workbenchTab]);

    useVmEvents(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);

    // 工作台打开 / 切换标签 / 关闭时，让舞台与画布重新量一次尺寸
    React.useEffect(() => {
        const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
        return () => clearTimeout(timer);
    }, [workbenchOpen, workbenchTab]);

    const editing = getEditingTarget(vm);
    const editingIs3D = Boolean(editing && is3DTarget(editing));
    const editingName = editing ? (editing.isStage ? '舞台' : editing.getName()) : '—';
    const nodes = getNodes(vm);
    const selectedNode = selectedNodeId ? (nodes.find(node => node.id === selectedNodeId) || null) : null;

    const commitNodes = (next, options = {}) => {
        historyRef.current.record(getNodes(vm), options.coalesceKey);
        saveNodes(vm, next, {projectChanged: true});
        notify(vm);
        setHistoryTick(tick => tick + 1);
    };
    const applySnapshot = (snapshot, label) => {
        saveNodes(vm, snapshot, {projectChanged: true});
        notify(vm);
        setHistoryTick(tick => tick + 1);
        if (selectedNodeId && !snapshot.some(node => node.id === selectedNodeId)) {
            setSelectedNodeId(null);
        }
        showToast(label);
    };
    const handleUndo = () => {
        const snapshot = historyRef.current.undo(getNodes(vm));
        if (!snapshot) {
            showToast('没有可撤销的操作', 'warn');
            return;
        }
        applySnapshot(snapshot, '已撤销');
    };
    const handleRedo = () => {
        const snapshot = historyRef.current.redo(getNodes(vm));
        if (!snapshot) {
            showToast('没有可重做的操作', 'warn');
            return;
        }
        applySnapshot(snapshot, '已重做');
    };
    const handleAddNode = (kind, at) => {
        const current = getNodes(vm);
        const node = createNode(kind, {index: current.length});
        if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
            node.x = round2(at.x);
            node.y = round2(at.y);
        } else {
            node.x = round2(((current.length % 4) - 1.5) * 70);
            node.y = round2(-Math.floor(current.length / 4) * 55);
        }
        commitNodes([...current, node]);
        setSelectedNodeId(node.id);
        setWorkbenchOpen(true);
        setWorkbenchTab('canvas');
        showToast(`已添加 ${node.name}`, 'ok');
    };
    const handleNodeChange = patch => {
        if (!selectedNodeId) return;
        commitNodes(getNodes(vm).map(node => (
            node.id === selectedNodeId ? {...node, ...patch} : node
        )), {coalesceKey: `${selectedNodeId}:${Object.keys(patch).join(',')}`});
    };
    const handleNodeMove = (id, x, y) => {
        commitNodes(getNodes(vm).map(node => (node.id === id ? {...node, x, y} : node)));
    };
    const handleNodeDelete = () => {
        if (!selectedNodeId) return;
        commitNodes(getNodes(vm).filter(node => node.id !== selectedNodeId));
        setSelectedNodeId(null);
        showToast('已删除节点，可按 Ctrl+Z 撤销');
    };
    const deleteTargetById = id => {
        const target = getTargets(vm).find(item => item.id === id);
        if (!target || target.isStage) return;
        const name = target.getName();
        if (!window.confirm(`删除角色「${name}」？挂在这个角色下的节点会一起删掉，此操作不可撤销。`)) return;
        const all = getNodes(vm);
        const removed = new Set(all.filter(node => node.parent === id).map(node => node.id));
        let grew = true;
        while (grew) {
            grew = false;
            all.forEach(node => {
                if (!removed.has(node.id) && node.parent && removed.has(node.parent)) {
                    removed.add(node.id);
                    grew = true;
                }
            });
        }
        commitNodes(all.filter(node => !removed.has(node.id)));
        vm.deleteSprite(id);
        vm.emitTargetsUpdate();
        if (selectedNodeId && removed.has(selectedNodeId)) setSelectedNodeId(null);
        showToast(`已删除角色「${name}」`, 'warn');
    };
    const handleNodeDuplicate = () => {
        if (!selectedNodeId) return;
        const current = getNodes(vm);
        const source = current.find(node => node.id === selectedNodeId);
        if (!source) return;
        const copy = createNode(source.kind, {index: current.length});
        Object.assign(copy, {
            ...source,
            id: copy.id,
            name: `${source.name} 副本`,
            x: round2(source.x + 16),
            y: round2(source.y - 16)
        });
        commitNodes([...current, copy]);
        setSelectedNodeId(copy.id);
        showToast('已复制节点', 'ok');
    };
    const nudgeNode = (dx, dy) => {
        if (!selectedNodeId) return;
        const current = getNodes(vm);
        const node = current.find(item => item.id === selectedNodeId);
        if (!node) return;
        commitNodes(current.map(item => (item.id === node.id ? {
            ...item,
            x: round2(item.x + dx),
            y: round2(item.y + dy)
        } : item)), {coalesceKey: `nudge:${node.id}`});
    };

    const handleRun = () => {
        try {
            vm.greenFlag();
        } catch (e) {
            // ignore
        }
    };
    const handleStop = () => {
        try {
            vm.stopAll();
        } catch (e) {
            // ignore
        }
    };
    const handleQuickSave = async () => {
        if (!isDesktop()) {
            setWorkbenchOpen(true);
            setWorkbenchTab('vcs');
            showToast('版本控制需要桌面版（FloorWarp.exe）', 'warn');
            return;
        }
        showToast('正在保存版本…');
        try {
            const res = await commitProject(vm, '');
            if (!res || res.ok === false) {
                showToast((res && res.message) || '提交失败', 'warn');
                return;
            }
            showToast(res.message || '已提交新版本', res.skipped ? 'info' : 'ok');
        } catch (e) {
            showToast(e.message || '提交失败', 'warn');
        }
    };
    const handleCreate2D = () => {
        create2DSprite(vm).then(() => showToast('已新建 2D 角色', 'ok')).catch(() => {});
    };
    const handleCreate3D = () => {
        create3DSpriteOfShape(vm, 'cube')
            .then(() => {
                setWorkbenchOpen(true);
                setWorkbenchTab('modeler');
                showToast('已新建 3D 角色', 'ok');
            })
            .catch(() => {});
    };

    const switchMainTab = index => {
        if (onActivateTab) onActivateTab(index);
    };
    const openWorkbench = tab => {
        setWorkbenchOpen(true);
        if (tab) setWorkbenchTab(tab);
    };
    // 切模式前先收起浮层：工作台 / 命令面板这些浮层和主编辑器一起被卸载时，
    // 浏览器会在移除 DOM 的先后顺序上打架（removeChild 报错），先关再切最稳。
    const leaveMode = () => {
        const hadOverlay = workbenchOpen || paletteOpen || commandOpen || helpOpen || terminalOpen ||
            perfOpen || hubOpen || workspace.length > 0;
        if (!hadOverlay) {
            onSwitchMode();
            return;
        }
        setWorkbenchOpen(false);
        setPaletteOpen(false);
        setCommandOpen(false);
        setHelpOpen(false);
        setTerminalOpen(false);
        setPerfOpen(false);
        setHubOpen(false);
        window.setTimeout(() => onSwitchMode(), 80);
    };
    const handleSaveMachine = () => {
        try {
            const res = saveVersion(vm);
            setVersions(res.list);
            setStageTabId(res.version.id);
            setWorkbenchOpen(true);
            setWorkbenchTab('versions');
            showToast(
                res.duplicate ? '当前机器码已是最新版本' : `已保存机器码 · ${res.version.name}`,
                res.duplicate ? 'info' : 'ok'
            );
        } catch (e) {
            showToast('保存机器码失败', 'warn');
        }
    };
    const handleRemoveVersion = id => {
        setVersions(removeVersion(id));
        if (stageTabId === id) setStageTabId('live');
    };

    React.useEffect(() => registerSuperMenuHandlers({
        getVersions: () => loadVersions(),
        onVersionsChanged: () => setVersions(loadVersions()),
        manageVersions: () => {
            setWorkbenchOpen(true);
            setWorkbenchTab('versions');
        },
        openExtensionHub: () => setHubOpen(true),
        openSettings: () => setPerfOpen(true),
        openTerminal: () => setTerminalOpen(true),
        openSonar: () => {
            setWorkbenchOpen(true);
            setWorkbenchTab('sonar');
        },
        openCommand: () => setCommandOpen(true),
        exportHtml: handleExportHtml,
        saveProject: () => {
            if (typeof vm.saveProjectSb3 === 'function') {
                vm.saveProjectSb3().then(() => showToast('项目已保存', 'ok'))
                    .catch(() => showToast('保存项目失败', 'warn'));
            }
        },
        toggleTurbo: () => {
            const next = !(vm.runtime && vm.runtime.turboMode);
            vm.setTurboMode(next);
            showToast(`Turbo 模式：${next ? '开' : '关'}`, 'ok');
        },
        toggleFramerate: () => {
            const current = vm.runtime && vm.runtime.frameLoop && vm.runtime.frameLoop.framerate;
            const next = current === 30 ? 60 : 30;
            vm.setFramerate(next);
            showToast(`帧率：${next} FPS`, 'ok');
        }
    }), [vm]);

    const handleExportHtml = async () => {
        showToast('正在生成单文件作品…');
        const res = await exportStandaloneHtml(vm, '');
        if (res.ok) {
            showToast(`已导出 ${res.name}（${Math.round(res.size / 1024 / 1024 * 10) / 10} MB），双击即可游玩`, 'ok');
        } else {
            showToast(`导出失败：${res.error}`, 'warn');
        }
    };

    const renderWorkspaceView = (view, id) => {
        if (view === 'code' || view === 'stage') return <NativeWorkspaceView kind={view} sourceRef={nativeRoot} />;
        if (view === 'inspector') return (
            <Inspector
                node={selectedNode}
                vm={vm}
                nodes={nodes}
                sprites={getTargets(vm).filter(target => !target.isStage).map(target => ({id: target.id, name: target.getName()}))}
                onNodeChange={handleNodeChange}
                onNodeDelete={handleNodeDelete}
                onNodeDuplicate={handleNodeDuplicate}
                onSelectNode={setSelectedNodeId}
            />
        );
        if (view === '2d') return (
            <Canvas2D
                selectedNodeId={selectedNodeId}
                vm={vm}
                onAfterDrag={() => window.dispatchEvent(new Event('resize'))}
                onCreateNode={handleAddNode}
                onMoveNode={handleNodeMove}
                onSelectNode={setSelectedNodeId}
            />
        );
        if (view === '3d') {
            const target = editingIs3D ? editing : getTargets(vm).find(item => !item.isStage && is3DTarget(item));
            return target ? <FloorWarpModeler key={target.id} targetId={target.id} vm={vm} /> : <Empty3DWorkspace vm={vm} />;
        }
        if (view === 'anim') return <AnimationTimeline key={`tw-window-anim-${id}`} targetId={editing ? editing.id : ''} vm={vm} />;
        return null;
    };

    const commands = [
        {id: 'run', group: '运行', title: '运行项目', combo: [combo('space'), combo('f5')], run: handleRun, allowInModeler: true},
        {id: 'exporthtml', group: '版本控制', title: '导出单文件 HTML 作品（可分享）', run: () => handleExportHtml(), allowInInput: true},
        {id: 'stop', group: '运行', title: '停止项目', combo: combo('f5', {shift: true}), run: handleStop, allowInModeler: true},
        {id: 'add2d', group: '角色', title: '新建 2D 角色', combo: combo('2', {ctrl: true, shift: true}), run: handleCreate2D},
        {id: 'add3d', group: '角色', title: '新建 3D 角色（立方体）', combo: combo('3', {ctrl: true, shift: true}), run: handleCreate3D},
        {id: 'addnode', group: '节点', title: '添加节点…（打开节点面板）', combo: combo('a', {ctrl: true, shift: true}), run: () => {
            openWorkbench('canvas');
            setPaletteOpen(true);
        }},
        {id: 'dupnode', group: '节点', title: '复制选中节点', combo: combo('d', {ctrl: true}), run: handleNodeDuplicate, when: () => Boolean(selectedNodeId)},
        {id: 'delnode', group: '节点', title: '删除选中节点', combo: [combo('delete'), combo('backspace')], run: handleNodeDelete, when: () => Boolean(selectedNodeId)},
        {id: 'nudge-left', group: '节点', title: '选中节点左移 1px', combo: combo('left'), run: () => nudgeNode(-1, 0), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-right', group: '节点', title: '选中节点右移 1px', combo: combo('right'), run: () => nudgeNode(1, 0), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-up', group: '节点', title: '选中节点上移 1px', combo: combo('up'), run: () => nudgeNode(0, 1), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-down', group: '节点', title: '选中节点下移 1px', combo: combo('down'), run: () => nudgeNode(0, -1), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-left-10', group: '节点', title: '选中节点左移 10px', combo: combo('left', {shift: true}), run: () => nudgeNode(-10, 0), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-right-10', group: '节点', title: '选中节点右移 10px', combo: combo('right', {shift: true}), run: () => nudgeNode(10, 0), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-up-10', group: '节点', title: '选中节点上移 10px', combo: combo('up', {shift: true}), run: () => nudgeNode(0, 10), when: () => Boolean(selectedNodeId)},
        {id: 'nudge-down-10', group: '节点', title: '选中节点下移 10px', combo: combo('down', {shift: true}), run: () => nudgeNode(0, -10), when: () => Boolean(selectedNodeId)},
        {id: 'undo', group: '编辑', title: '撤销', combo: combo('z', {ctrl: true}), run: handleUndo},
        {id: 'redo', group: '编辑', title: '重做', combo: [combo('z', {ctrl: true, shift: true}), combo('y', {ctrl: true})], run: handleRedo},
        {id: 'deselect', group: '编辑', title: '取消选择 / 关闭浮层', combo: combo('esc'), run: () => {
            if (selectedNodeId) setSelectedNodeId(null);
            else if (workbenchOpen) setWorkbenchOpen(false);
        }},
        {id: 'tab-code', group: '视图切换', title: '切换到积木标签', combo: combo('1', {ctrl: true}), run: () => switchMainTab(BLOCKS_TAB_INDEX)},
        {id: 'tab-costumes', group: '视图切换', title: '切换到造型标签', combo: combo('2', {ctrl: true}), run: () => switchMainTab(COSTUMES_TAB_INDEX)},
        {id: 'tab-sounds', group: '视图切换', title: '切换到声音标签', combo: combo('3', {ctrl: true}), run: () => switchMainTab(SOUNDS_TAB_INDEX)},
        {id: 'workbench', group: '视图切换', title: workbenchOpen ? '关闭工作台' : '打开工作台（2D 画布 / 3D 建模）', combo: combo('b', {ctrl: true}), run: () => setWorkbenchOpen(open => !open)},
        {id: 'wb-canvas', group: '视图切换', title: '工作台：2D 画布', run: () => openWorkbench('canvas')},
        {id: 'wb-modeler', group: '视图切换', title: '工作台：3D 建模', run: () => openWorkbench('modeler')},
        {id: 'wb-anim', group: '视图切换', title: '工作台：3D 动画时间轴', run: () => openWorkbench('anim')},
        {id: 'wb-vcs', group: '视图切换', title: '工作台：版本控制', combo: combo('g', {ctrl: true, shift: true}), run: () => openWorkbench('vcs')},
        {id: 'wb-versions', group: '视图切换', title: '工作台：版本舞台（机器码版本）', combo: combo('5', {ctrl: true}), run: () => openWorkbench('versions')},
        {id: 'machine', group: '版本控制', title: '保存机器码（新建版本标签页）', combo: combo('m', {ctrl: true, shift: true}), run: handleSaveMachine, allowInInput: true},
        {id: 'wb-store', group: '视图切换', title: '工作台：扩展与资源', combo: combo('6', {ctrl: true}), run: () => openWorkbench('store')},
        {id: 'save', group: '版本控制', title: '保存版本并提交（Git）', combo: combo('s', {ctrl: true}), run: handleQuickSave, allowInInput: true},
        {id: 'palette', group: '全局', title: '打开命令面板', combo: combo('k', {ctrl: true}), run: () => setCommandOpen(true), allowInInput: true},
        {id: 'help', group: '全局', title: '键盘快捷键速查', combo: [combo('f1'), combo('?', {shift: true})], run: () => setHelpOpen(true), allowInInput: true},
        {id: 'terminal', group: '全局', title: terminalOpen ? '关闭终端' : '打开终端（后端命令）', combo: combo('f2'), run: () => setTerminalOpen(open => !open), allowInInput: true},
        {id: 'perf', group: '全局', title: '设置中心（帧率 / 画质 / 编辑器）', combo: combo('p', {ctrl: true, shift: true}), run: () => setPerfOpen(true), allowInInput: true},
        {id: 'hub', group: '全局', title: '扩展中心（内置扩展合集）', combo: combo('e', {ctrl: true}), run: () => setHubOpen(true), allowInInput: true},
        {id: 'mode', group: '全局', title: '切换界面模式（返回选择页）', run: leaveMode}
    ];
    // 注册给设置中心的快捷键栏目（与 F1 速查共用同一份命令表）
    React.useEffect(() => {
        window.__fwCommands = commands;
        return () => {
            if (window.__fwCommands === commands) window.__fwCommands = null;
        };
    }, [commands]);
    useShortcuts(commands);

    const renderWorkbench = () => {
        if (workbenchTab === 'canvas') {
            return (
                <div className={styles.wbBody}>
                    <aside className={styles.wbScene}>
                        <div className={styles.dockHeader}>
                            <span className={styles.dockTitle}>场景树</span>
                        </div>
                        <div className={styles.sceneTreeScroll}>
                            <SceneTree
                                selectedNodeId={selectedNodeId}
                                vm={vm}
                                onAddNode={handleAddNode}
                                onCreated2D={() => setWorkbenchTab('canvas')}
                                onCreated3D={() => setWorkbenchTab('modeler')}
                                onRemoveNode={id => {
                                    if (id === selectedNodeId) setSelectedNodeId(null);
                                    commitNodes(getNodes(vm).filter(node => node.id !== id));
                                }}
                                onRemoveTarget={deleteTargetById}
                                onSelectNode={setSelectedNodeId}
                            />
                        </div>
                    </aside>
                    <div className={styles.wbMain}>
                        <Canvas2D
                            selectedNodeId={selectedNodeId}
                            vm={vm}
                            onAfterDrag={() => window.dispatchEvent(new Event('resize'))}
                            onCreateNode={handleAddNode}
                            onMoveNode={handleNodeMove}
                            onSelectNode={setSelectedNodeId}
                        />
                    </div>
                    <aside className={styles.wbInspector}>
                        <div className={styles.dockHeader}>
                            <span className={styles.dockTitle}>检查器</span>
                            <span className={styles.dockSpacer} />
                        </div>
                        <div className={styles.inspectorScroll}>
                            <Inspector
                                node={selectedNode}
                                vm={vm}
                                nodes={nodes}
                                sprites={getTargets(vm).filter(target => !target.isStage).map(target => ({
                                    id: target.id,
                                    name: target.getName()
                                }))}
                                onNodeChange={handleNodeChange}
                                onNodeDelete={handleNodeDelete}
                                onNodeDuplicate={handleNodeDuplicate}
                                onSelectNode={setSelectedNodeId}
                            />
                        </div>
                    </aside>
                </div>
            );
        }
        if (workbenchTab === 'modeler') {
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        {editingIs3D ? (
                            <div className={styles.modelerHost}>
                                <FloorWarpModeler
                                    key={editing.id}
                                    targetId={editing.id}
                                    vm={vm}
                                />
                            </div>
                        ) : (
                            <Empty3DWorkspace vm={vm} />
                        )}
                    </div>
                </div>
            );
        }
        if (workbenchTab === 'anim') {
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        <AnimationTimeline
                            targetId={editing ? editing.id : ''}
                            vm={vm}
                        />
                    </div>
                </div>
            );
        }
        if (workbenchTab === 'versions') {
            const current = stageTabId === 'live' ? null : (
                versions.find(item => item.id === stageTabId) || versions[versions.length - 1] || null
            );
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        <div className={styles.stageArea}>
                            <div className={styles.stageTabsRow}>
                                <button
                                    className={classNames(styles.subTab, stageTabId === 'live' && styles.subTabActive)}
                                    title="当前代码的实时舞台"
                                    type="button"
                                    onClick={() => setStageTabId('live')}
                                >当前版本</button>
                                {versions.map(version => (
                                    <button
                                        className={classNames(
                                            styles.subTab,
                                            stageTabId === version.id && styles.subTabActive
                                        )}
                                        key={version.id}
                                        title={`${version.name} · ${version.time} 保存`}
                                        type="button"
                                        onClick={() => setStageTabId(version.id)}
                                    >{version.name}</button>
                                ))}
                                <span className={styles.subTabSpacer} />
                                <button
                                    className={styles.subTabAdd}
                                    title="把当前代码保存成机器码版本"
                                    type="button"
                                    onClick={handleSaveMachine}
                                ><TopbarIcon name="extensions" /></button>
                            </div>
                            <div className={styles.stageFullView}>
                                {current ? (
                                    <VersionStage
                                        active
                                        key={current.id}
                                        onRemove={handleRemoveVersion}
                                        project={current.json}
                                        version={current}
                                    />
                                ) : (
                                    <StageView hud mode="fill" vm={vm} />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            );
        }
        if (workbenchTab === 'ztodo') {
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        <ZtodoPanel vm={vm} />
                    </div>
                </div>
            );
        }
        if (workbenchTab === 'sonar') {
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        <SonarPanel vm={vm} />
                    </div>
                </div>
            );
        }
        if (workbenchTab === 'vcs') {
            return (
                <div className={styles.wbBody}>
                    <div className={styles.wbMain}>
                        <FileProjectPanel
                            vm={vm}
                            onAskSonar={() => {
                                setWorkbenchOpen(true);
                                setWorkbenchTab('sonar');
                            }}
                        />
                    </div>
                </div>
            );
        }
        return (
            <div className={styles.wbBody}>
                <div className={styles.wbMain}>
                    <StorePanel
                        vm={vm}
                        onOpenLibrary={() => {
                            setWorkbenchOpen(false);
                            if (onExtensionButtonClick) onExtensionButtonClick();
                        }}
                    />
                </div>
            </div>
        );
    };

    return (
        <div className={styles.twShell}>
            <div className={styles.twTopbar}>
                <div className={styles.twBrand}>
                    <BrandCube className={styles.twBrandCube} />
                    <span className={styles.twBrandName}>FloorWarp</span>
                </div>
                <span className={styles.titleDivider} />
                <span className={styles.godotTopSpacer} />
                <div className={styles.twTopActions}>
                    <SiteLinks className={styles.switchModeBtn} />
                    <ThemeToggle />
                    <WindowControls />
                </div>
            </div>
            <div className={styles.twTabTools}>
                <div className={styles.shellToolGroup}>
                    <button
                        className={classNames(styles.shellToolBtn, workbenchOpen && styles.shellToolBtnActive)}
                        title="工作台：2D 画布 / 3D 建模 / 文件项目管理 / 扩展（Ctrl+B）"
                        type="button"
                        onClick={() => setWorkbenchOpen(open => !open)}
                    ><TopbarIcon name="extensions" /></button>
                    <button
                        className={classNames(styles.shellToolBtn, workspace.length > 0 && styles.shellToolBtnActive)}
                        title="多窗口工作台：原版舞台、代码与其他视图自由组合"
                        type="button"
                        onClick={() => {
                            setWorkbenchOpen(false);
                            if (onActivateTab) onActivateTab(BLOCKS_TAB_INDEX);
                            setWorkspace(prev => prev.length ? [] : [
                                {id: 'tw-stage-window', view: 'stage'}, {id: 'tw-code-window', view: 'code'}
                            ]);
                        }}
                    ><TopbarIcon name="command" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="命令面板（Ctrl+K）"
                        type="button"
                        onClick={() => setCommandOpen(true)}
                    ><TopbarIcon name="command" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="键盘快捷键速查（F1）"
                        type="button"
                        onClick={() => setHelpOpen(true)}
                    ><TopbarIcon name="help" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="设置中心（Ctrl+Shift+P）"
                        type="button"
                        onClick={() => setPerfOpen(true)}
                    ><TopbarIcon name="settings" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="扩展中心（Ctrl+E）"
                        type="button"
                        onClick={() => setHubOpen(true)}
                    ><TopbarIcon name="extensions" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="终端（F2）"
                        type="button"
                        onClick={() => setTerminalOpen(true)}
                    ><TopbarIcon name="terminal" /></button>
                    <button
                        className={styles.shellToolBtn}
                        title="返回模式选择"
                        type="button"
                        onClick={leaveMode}
                    ><TopbarIcon name="switch" /></button>
                </div>
            </div>
            <div className={styles.twContent} ref={nativeRoot}>{children}</div>
            {workbenchOpen ? (
                <div className={styles.wbBackdrop} onPointerDown={() => setWorkbenchOpen(false)}>
                    <div className={styles.wbPanel} onPointerDown={event => event.stopPropagation()}>
                        <div className={styles.wbHeader}>
                            <span className={styles.wbTitle}>工作台</span>
                            <div className={styles.wbTabs} role="tablist">
                                {WORKBENCH_TABS.map(item => (
                                    <button
                                        key={item.id}
                                        className={classNames(
                                            styles.wbTab,
                                            workbenchTab === item.id && styles.wbTabActive
                                        )}
                                        role="tab"
                                        type="button"
                                        aria-selected={workbenchTab === item.id}
                                        onClick={() => setWorkbenchTab(item.id)}
                                    >{item.label}</button>
                                ))}
                            </div>
                            <span className={styles.dockSpacer} />
                            <button
                                className={styles.tabActionBtn}
                                disabled={!historyRef.current.canUndo}
                                title="撤销（Ctrl+Z）"
                                type="button"
                                onClick={handleUndo}
                            >↶</button>
                            <button
                                className={styles.tabActionBtn}
                                disabled={!historyRef.current.canRedo}
                                title="重做（Ctrl+Shift+Z）"
                                type="button"
                                onClick={handleRedo}
                            >↷</button>
                            <button
                                className={styles.wbClose}
                                title="关闭工作台（Esc）"
                                type="button"
                                onClick={() => setWorkbenchOpen(false)}
                            >✕</button>
                        </div>
                        {renderWorkbench()}
                        <div className={styles.wbFooter}>
                            <span>{editingName}</span>
                            <span>节点 {nodes.length} 个</span>
                        </div>
                    </div>
                </div>
            ) : null}
            {paletteOpen ? (
                <NodePalette
                    onClose={() => setPaletteOpen(false)}
                    onPick={kind => {
                        setPaletteOpen(false);
                        handleAddNode(kind);
                    }}
                />
            ) : null}
            {commandOpen ? (
                <CommandPalette commands={commands} onClose={() => setCommandOpen(false)} />
            ) : null}
            {helpOpen ? (
                <ShortcutHelp commands={commands} onClose={() => setHelpOpen(false)} />
            ) : null}
            {terminalOpen ? (
                <TerminalPanel onClose={() => setTerminalOpen(false)} />
            ) : null}
            {perfOpen ? (
                <PerformancePanel vm={vm} onClose={() => setPerfOpen(false)} />
            ) : null}
            {hubOpen ? (
                <ExtensionHub vm={vm} onClose={() => setHubOpen(false)} />
            ) : null}
            {pluginOpen ? (
                <PluginSettingsWindow onClose={() => setPluginOpen(false)} />
            ) : null}
            {workspace.length ? (
                <WorkspaceWindows
                    windows={workspace}
                    renderView={renderWorkspaceView}
                    onChange={setWorkspace}
                    onClose={() => setWorkspace([])}
                />
            ) : null}
            <Toast toast={toast} />
        </div>
    );
};

TurboShell.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    onExtensionButtonClick: PropTypes.func,
    onActivateTab: PropTypes.func,
    onSwitchMode: PropTypes.func,
    children: PropTypes.node
};

TurboShell.defaultProps = {
    onSwitchMode: () => {}
};

export default TurboShell;
