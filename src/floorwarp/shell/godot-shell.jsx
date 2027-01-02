import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import Blocks from '../../containers/blocks.jsx';
import {BLOCKS_TAB_INDEX} from '../../reducers/editor-tab';
import {Theme} from '../../lib/themes';
import FloorWarpModeler from '../modeler/modeler.jsx';
import Empty3DWorkspace from '../modeler/empty-workspace.jsx';
import {PRIMITIVE_DEFINITIONS} from '../model.js';
import {isDesktop} from '../desktop.js';
import {is3DTarget, notify} from '../engine.js';
import {createNode, getNodeKindDef, getNodeWorld, getNodes, getSpriteWorldMap, nextNodePosition, removeNodeCascade, reparentNode, saveNodes} from '../nodes.js';
import FileProjectPanel from './file-project-panel.jsx';
import TopbarIcon from './topbar-icons.jsx';
import {commitProject} from './git-panel.jsx';
import {exportStandaloneHtml} from '../export-standalone.js';
import {PromptDialog, useContextMenu} from './context-menu.jsx';
import {registerSuperMenuHandlers} from '../super-menu/core.js';
import {createHistory} from './history.js';
import ExtensionHub from './extension-hub.jsx';
import PluginSettingsWindow from './plugin-settings-window.jsx';
import AnimationTimeline from './animation-timeline.jsx';
import {getSetting} from './settings.js';
import {CommandPalette, ShortcutHelp, Toast} from './overlays.jsx';
import PerformancePanel from './performance.jsx';
import {combo, useShortcuts} from './shortcuts.js';
import TerminalPanel from './terminal.jsx';
import ThemeToggle from './theme-toggle.jsx';
import VersionStage from './version-stage.jsx';
import ZtodoPanel from '../ztodo/ztodo.jsx';
import SonarPanel from '../sonar/sonar.jsx';
import {loadVersions, removeVersion, renameVersion, saveVersion} from './versions.js';
import WindowControls from './window-controls.jsx';
import WorkspaceWindows from './workspace-windows.jsx';
import WaterPanel from './water-panel.jsx';
import {
    Canvas2D,
    CubeGlyph,
    Inspector,
    NodeGlyph,
    NodePalette,
    StageView,
    SceneTree,
    ShapeGlyph,
    StorePanel,
    create2DSprite,
    create3DSpriteOfShape,
    countTargetBlocks,
    getEditingTarget,
    getTargets,
    round2,
    useVmEvents,
    SiteLinks
} from './shell-common.jsx';
import styles from './shell.css';

const LAYOUT_KEY = 'fw.godot.layout.v1';

/** 记住上次的工作区布局，重新打开时直接回到上次编辑的位置 */
const readLayout = () => {
    try {
        const raw = window.localStorage.getItem(LAYOUT_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
        return {};
    }
};

const TABS = [
    {id: '2d', label: '2D'},
    {id: '3d', label: '3D'},
    {id: 'anim', label: '动画'},
    {id: 'code', label: '代码'},
    {id: 'ztodo', label: '转码'},
    {id: 'sonar', label: 'Sonar'},
    {id: 'git', label: '文件项目管理'},
    {id: 'stage', label: '舞台'},
    {id: 'store', label: '扩展'}
];

const TabIcon = ({id}) => {
    const common = {width: 16, height: 16, viewBox: '0 0 20 20', className: styles.godotTabIcon};
    switch (id) {
    case '2d':
        return (
            <svg {...common}>
                <rect fill="none" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" width="15" x="2.5" y="4" />
                <rect fill="currentColor" height="3.4" rx="1" width="3.4" x="5.2" y="7" />
                <circle cx="12.6" cy="8.7" fill="currentColor" r="1.9" />
            </svg>
        );
    case '3d':
        return (
            <svg {...common}>
                <path d="M10 2 17 6v8l-7 4-7-4V6z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6" />
                <path d="M10 2v8m0 0 7-4m-7 4-7-4m7 4v8" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
        );
    case 'code':
        return (
            <svg {...common}>
                <path d="M7 5 2.5 10 7 15M13 5l4.5 5L13 15" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
            </svg>
        );
    case 'anim':
        return (
            <svg {...common}>
                <path d="M10 2.6 17.4 10 10 17.4 2.6 10z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6" />
                <path d="M10 6.6 13.4 10 10 13.4 6.6 10z" fill="currentColor" />
            </svg>
        );
    case 'stage':
        return (
            <svg {...common}>
                <circle cx="10" cy="10" fill="none" r="7.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M8.2 6.8v6.4l5.2-3.2z" fill="currentColor" />
            </svg>
        );
    case 'git':
        return (
            <svg {...common}>
                <circle cx="6.2" cy="4.6" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="6.2" cy="15.4" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="14" cy="9.8" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M6.2 6.6v6.8M6.2 9.4c0 2 7.8-1.4 7.8 1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
        );
    case 'ztodo':
        return (
            <svg {...common}>
                <path d="M7.6 4.8 4 10l3.6 5.2M12.4 4.8 16 10l-3.6 5.2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
            </svg>
        );
    case 'sonar':
        return (
            <svg {...common}>
                <path d="M6.4 3.6h7.4a1.5 1.5 0 0 1 0 3h-4.9v2.3h4a1.5 1.5 0 0 1 0 3h-4v4.7a1.5 1.5 0 0 1-3 0V5.2a1.6 1.6 0 0 1 .5-1.6z" fill="currentColor" />
                <circle cx="15.2" cy="15.4" fill="currentColor" r="2.2" />
            </svg>
        );
    default:
        return (
            <svg {...common}>
                <path d="M3.5 6.5h13l-1 9.5h-11z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.6" />
                <path d="M7 8.5V5.5a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
        );
    }
};

TabIcon.propTypes = {id: PropTypes.string.isRequired};

const GodotShell = props => {
    const {
        vm,
        basePath,
        theme,
        canUseCloud,
        menuBar,
        onOpenCustomExtensionModal,
        onExtensionButtonClick,
        onActivateTab,
        onSwitchMode
    } = props;

    const initialLayout = React.useMemo(readLayout, []);
    const [tab, setTab] = React.useState(() => (
        TABS.some(item => item.id === initialLayout.tab) ? initialLayout.tab : '2d'
    ));
    const [selectedNodeId, setSelectedNodeId] = React.useState(null);
    const [bottomHeight, setBottomHeight] = React.useState(() => (
        Number.isFinite(initialLayout.bottomHeight) ? initialLayout.bottomHeight : 280
    ));
    const [rightWidth, setRightWidth] = React.useState(() => (
        Number.isFinite(initialLayout.rightWidth) ? initialLayout.rightWidth : 352
    ));
    const [running, setRunning] = React.useState(false);
    // 默认不把代码区压在 2D/3D 下面：需要同屏时从标签右键菜单里打开
    const [bottomOpen, setBottomOpen] = React.useState(initialLayout.bottomOpen === true);
    const [splitView, setSplitView] = React.useState(false);
    const [paletteOpen, setPaletteOpen] = React.useState(false);
    const [commandOpen, setCommandOpen] = React.useState(false);
    const [helpOpen, setHelpOpen] = React.useState(false);
    const [terminalOpen, setTerminalOpen] = React.useState(false);
    const [perfOpen, setPerfOpen] = React.useState(false);
    const [hubOpen, setHubOpen] = React.useState(false);
    const [pluginOpen, setPluginOpen] = React.useState(false);
    const [waterOpen, setWaterOpen] = React.useState(false);
    const [workspace, setWorkspace] = React.useState([]);
    const [toast, setToast] = React.useState(null);
    const [focusCategory, setFocusCategory] = React.useState({id: '', nonce: 0});
    const [paletteParentId, setPaletteParentId] = React.useState(null);
    const [openCodeTabs, setOpenCodeTabs] = React.useState([]);
    const [versions, setVersions] = React.useState(() => loadVersions());
    const [stageTabId, setStageTabId] = React.useState('live');
    const [renameState, setRenameState] = React.useState(null);
    // 网格吸附：8px 一格，和 Godot 默认的吸附步长接近
    const [snap, setSnap] = React.useState(() => (
        typeof localStorage !== 'undefined' && localStorage.getItem('fw.editor.snap') === '1'
    ));
    const [showGrid, setShowGrid] = React.useState(() => (
        typeof localStorage !== 'undefined' && localStorage.getItem('fw.editor.grid') === '1'
    ));
    const snapStep = 8;
    const ctxMenu = useContextMenu();
    // 先收起所有浮层再切模式，避免浮层和主界面一起卸载时浏览器报 removeChild 错误
    const leaveMode = () => {
        const hadOverlay = paletteOpen || commandOpen || helpOpen || terminalOpen || perfOpen || hubOpen ||
            Boolean(ctxMenu.menu) || Boolean(renameState);
        ctxMenu.close();
        setRenameState(null);
        setPaletteOpen(false);
        setCommandOpen(false);
        setHelpOpen(false);
        setTerminalOpen(false);
        setPerfOpen(false);
        setHubOpen(false);
        if (!hadOverlay) {
            onSwitchMode();
            return;
        }
        window.setTimeout(() => onSwitchMode(), 80);
    };
    const resizeRaf = React.useRef(0);
    const lastCanvasTab = React.useRef('2d');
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
        const openWorkspace = () => setWorkspace(prev => prev.length ? prev : [
            {id: 'stage-window', view: 'stage'}, {id: 'code-window', view: 'code'}
        ]);
        window.addEventListener('fw:open-workspace', openWorkspace);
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
            window.removeEventListener('fw:open-workspace', openWorkspace);
        };
    }, []);

    React.useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({
                    tab, bottomOpen, bottomHeight, rightWidth
                }));
            } catch (e) {
                // 隐私模式等场景下写入失败时忽略即可
            }
        }, 240);
        return () => window.clearTimeout(timer);
    }, [tab, bottomOpen, bottomHeight, rightWidth]);

    useVmEvents(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);

    React.useEffect(() => {
        if (onActivateTab) onActivateTab(BLOCKS_TAB_INDEX);
    }, [onActivateTab]);

    React.useEffect(() => {
        const onStart = () => setRunning(true);
        const onStop = () => setRunning(false);
        vm.on('PROJECT_RUN_START', onStart);
        vm.on('PROJECT_RUN_STOP', onStop);
        return () => {
            vm.off('PROJECT_RUN_START', onStart);
            vm.off('PROJECT_RUN_STOP', onStop);
        };
    }, [vm]);

    const triggerResize = () => {
        if (resizeRaf.current) return;
        resizeRaf.current = window.requestAnimationFrame(() => {
            resizeRaf.current = 0;
            window.dispatchEvent(new Event('resize'));
        });
    };

    React.useEffect(() => {
        const timer = setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 60);
        return () => clearTimeout(timer);
    }, [tab, bottomHeight, rightWidth, bottomOpen]);

    React.useEffect(() => {
        if (tab === '2d' || tab === '3d') lastCanvasTab.current = tab;
    }, [tab]);

    const editing = getEditingTarget(vm);
    const editingIs3D = Boolean(editing && is3DTarget(editing));
    // 3D 建模时模型器自带属性侧栏，外壳的舞台/检查器栏让位，避免双栏挤压
    const modeling3D = tab === '3d' && editingIs3D;
    const editingName = editing ? (editing.isStage ? '舞台' : editing.getName()) : '—';
    const editingId = editing && !editing.isStage ? editing.id : '';
    const nodes = getNodes(vm);

    // 代码区像 VS Code 一样：打开过的角色各自留一个标签，关掉只是收起，不动角色
    // 舞台也有自己的代码，默认打开舞台标签（与 Scratch 原版一致）
    const codeFocusId = editing ? editing.id : '';
    React.useEffect(() => {
        const stage = getTargets(vm).find(target => target.isStage);
        if (stage) setOpenCodeTabs(list => (list.includes(stage.id) ? list : [stage.id, ...list]));
    }, [vm]);
    React.useEffect(() => {
        if (!codeFocusId) return;
        setOpenCodeTabs(list => (list.includes(codeFocusId) ? list : [...list, codeFocusId].slice(-12)));
    }, [codeFocusId]);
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
    const handleAddNode = (kind, at, parentId) => {
        const current = getNodes(vm);
        const spriteWorld = getSpriteWorldMap(vm);
        const parentNode = parentId ? current.find(node => node.id === parentId) : null;
        const parent = parentId || null;
        const spot = nextNodePosition(current, parent);
        const node = createNode(kind, {index: current.length, parent});
        // 父节点可能是节点，也可能是角色：世界坐标要算上父节点的位置
        const parentWorld = parentNode ?
            getNodeWorld(current, parentNode, spriteWorld) :
            (parent ? (spriteWorld.get(parent) || {x: 0, y: 0}) : {x: 0, y: 0});
        if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
            node.x = round2(at.x - parentWorld.x);
            node.y = round2(at.y - parentWorld.y);
        } else {
            node.x = spot.x;
            node.y = spot.y;
        }
        commitNodes([...current, node]);
        setSelectedNodeId(node.id);
        if (tab !== '2d') setTab('2d');
        showToast(`已添加 ${node.name}`, 'ok');
    };
    // 拖动改父节点：世界坐标保持不变，只在本地坐标里补差
    const handleReparent = (id, parentId) => {
        const current = getNodes(vm);
        const next = reparentNode(current, id, parentId, getSpriteWorldMap(vm));
        const node = next.find(item => item.id === id);
        if (!node) return;
        commitNodes(next);
        setSelectedNodeId(id);
        const parentTarget = parentId ? next.find(item => item.id === parentId) : null;
        const parentName = parentTarget ? parentTarget.name : (() => {
            const sprite = parentId ? getTargets(vm).find(target => target.id === parentId) : null;
            return sprite ? sprite.getName() : '';
        })();
        showToast(parentName ? `已挂到 ${parentName} 下` : '已挂回舞台根节点', 'ok');
    };
    const handleNodeChange = patch => {
        if (!selectedNodeId) return;
        commitNodes(getNodes(vm).map(node => (
            node.id === selectedNodeId ? {...node, ...patch} : node
        )), {coalesceKey: `${selectedNodeId}:${Object.keys(patch).join(',')}`});
    };
    const handleNodeMove = (id, x, y) => {
        const sx = snap ? Math.round(x / snapStep) * snapStep : x;
        const sy = snap ? Math.round(y / snapStep) * snapStep : y;
        commitNodes(getNodes(vm).map(node => (node.id === id ? {...node, x: sx, y: sy} : node)));
    };
    const handleNodeDelete = () => {
        if (!selectedNodeId) return;
        commitNodes(removeNodeCascade(getNodes(vm), selectedNodeId));
        setSelectedNodeId(null);
        showToast('已删除节点及其子节点，可按 Ctrl+Z 撤销');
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
    // 方向键微调：一次按键 1 像素，按住 Shift 为 10 像素；连续按键合并成一条历史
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
    const handleQuickSave = async () => {
        if (!isDesktop()) {
            setTab('git');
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
    const handleExportHtml = async () => {
        showToast('正在生成单文件作品…');
        const projectName = (vm && vm.runtime && vm.runtime.projectName) || '';
        const res = await exportStandaloneHtml(vm, projectName);
        if (res.ok) {
            showToast(`已导出 ${res.name}（${Math.round(res.size / 1024 / 1024 * 10) / 10} MB），双击即可游玩`, 'ok');
        } else {
            showToast(`导出失败：${res.error}`, 'warn');
        }
    };
    const handleCreate2D = () => {
        create2DSprite(vm).then(() => showToast('已新建 2D 角色', 'ok')).catch(() => {});
    };
    const handleCreate3D = () => {
        create3DSpriteOfShape(vm, 'cube')
            .then(() => {
                setTab('3d');
                showToast('已新建 3D 角色', 'ok');
            })
            .catch(() => {});
    };

    const toggleMaximize = () => {
        const api = window.floorwarpDesktop && window.floorwarpDesktop.window;
        if (api && typeof api.maximize === 'function') api.maximize();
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

    const cycleTab = () => {
        const index = TABS.findIndex(item => item.id === tab);
        const next = TABS[(index + 1) % TABS.length];
        if (next.id === 'code') setBottomOpen(true);
        setTab(next.id);
    };

    // 命令表：顶部按钮、Ctrl+K 命令面板、F1 速查表共用这一份定义
    const commands = [
        {id: 'run', group: '运行', title: '运行项目', combo: [combo('space'), combo('f5')], run: handleRun, allowInModeler: true},
        {id: 'stop', group: '运行', title: '停止项目', combo: combo('f5', {shift: true}), run: handleStop, allowInModeler: true},
        {id: 'add2d', group: '角色', title: '新建 2D 角色', combo: combo('2', {ctrl: true, shift: true}), run: handleCreate2D},
        {id: 'add3d', group: '角色', title: '新建 3D 角色（立方体）', combo: combo('3', {ctrl: true, shift: true}), run: handleCreate3D},
        {id: 'addnode', group: '节点', title: '添加节点…（打开节点面板）', combo: combo('a', {ctrl: true, shift: true}), run: () => setPaletteOpen(true)},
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
        {id: 'deselect', group: '编辑', title: '取消选择 / 退出放大舞台', combo: combo('esc'), run: () => {
            if (tab === 'stage') {
                setTab(lastCanvasTab.current || '2d');
                return;
            }
            setSelectedNodeId(null);
        }},
        {id: 'tab2d', group: '视图切换', title: '切换到 2D 工作区', combo: combo('1', {ctrl: true}), run: () => setTab('2d')},
        {id: 'tab3d', group: '视图切换', title: '切换到 3D 工作区', combo: combo('2', {ctrl: true}), run: () => setTab('3d')},
        {id: 'tabcode', group: '视图切换', title: '切换到代码工作区', combo: combo('3', {ctrl: true}), run: () => { setBottomOpen(true); setTab('code'); }},
        {id: 'tabgit', group: '视图切换', title: '切换到版本控制', combo: combo('4', {ctrl: true}), run: () => setTab('git')},
        {id: 'tabstage', group: '视图切换', title: '切换到舞台', combo: combo('5', {ctrl: true}), run: () => setTab('stage')},
        {id: 'tabstore', group: '视图切换', title: '切换到扩展与资源', combo: combo('6', {ctrl: true}), run: () => setTab('store')},
        {id: 'tabanim', group: '视图切换', title: '切换到动画时间轴', combo: combo('7', {ctrl: true}), run: () => setTab('anim')},
        {id: 'tabnext', group: '视图切换', title: '切换到下一个工作区', combo: combo('tab', {ctrl: true}), run: cycleTab},
        {id: 'dock', group: '视图切换', title: bottomOpen ? '关闭代码区' : '打开代码区', combo: [combo('j', {ctrl: true}), combo('`', {ctrl: true})], run: () => {
            if (bottomOpen && tab === 'code') setTab(lastCanvasTab.current || '2d');
            if (!bottomOpen) setSplitView(true);
            setBottomOpen(!bottomOpen);
        }},
        {id: 'machine', group: '运行', title: '保存机器码（新建舞台版本标签）', combo: combo('m', {ctrl: true, shift: true}), run: () => handleSaveMachine(), allowInInput: true},
        {id: 'save', group: '版本控制', title: '保存版本并提交（Git）', combo: combo('s', {ctrl: true}), run: handleQuickSave, allowInInput: true},
        {id: 'git', group: '版本控制', title: '打开版本控制面板', combo: combo('g', {ctrl: true, shift: true}), run: () => setTab('git')},
        {id: 'exporthtml', group: '版本控制', title: '导出单文件 HTML 作品（可分享）', run: () => handleExportHtml(), allowInInput: true},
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

    const startBottomDrag = event => {
        event.preventDefault();
        const startY = event.clientY;
        const startHeight = bottomHeight;
        const onMove = ev => {
            const maxHeight = Math.max(220, window.innerHeight - 220);
            setBottomHeight(Math.max(140, Math.min(maxHeight, startHeight + (startY - ev.clientY))));
            triggerResize();
        };
        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            triggerResize();
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    const startRightDrag = event => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = rightWidth;
        const onMove = ev => {
            setRightWidth(Math.max(288, Math.min(540, startWidth - (ev.clientX - startX))));
        };
        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
    };

    const focusBlocks = mode => {
        setSplitView(true);
        setBottomOpen(true);
        setFocusCategory(prev => ({
            id: mode === '3d' ? 'floorwarp3d' : 'motion',
            nonce: prev.nonce + 1
        }));
    };
    const closeDock = () => {
        if (tab === 'code') setTab(lastCanvasTab.current || '2d');
        setBottomOpen(false);
    };
    const toggleDock = () => {
        if (bottomOpen) closeDock();
        else setBottomOpen(true);
    };

    const workspaceCode = workspace.some(item => item.view === 'code');
    const workspaceStage = workspace.some(item => item.view === 'stage');
    const dockVisible = !workspaceCode && bottomOpen && (tab === 'code' || (splitView && (tab === '2d' || tab === '3d')));
    const blocksVisible = dockVisible || workspaceCode;

    const resetLayout = () => {
        setBottomHeight(280);
        setRightWidth(352);
        setSplitView(false);
        setBottomOpen(false);
        try {
            window.localStorage.removeItem(LAYOUT_KEY);
        } catch (e) {
            // 隐私模式等场景下删除失败时忽略
        }
        showToast('布局已重置', 'ok');
    };

    const selectTarget = id => {
        if (!getTargets(vm).some(item => item.id === id)) return;
        vm.setEditingTarget(id);
        vm.emitTargetsUpdate();
        setSelectedNodeId(null);
    };
    const openCodeFor = id => {
        selectTarget(id);
        setBottomOpen(true);
        setTab('code');
    };
    const closeCodeTab = id => {
        const next = openCodeTabs.filter(item => item !== id);
        if (!next.length) {
            showToast('至少保留一个代码标签页', 'warn');
            return;
        }
        setOpenCodeTabs(next);
        if (id === codeFocusId) selectTarget(next[next.length - 1]);
    };

    const handleSaveMachine = () => {        try {
            const res = saveVersion(vm);
            setVersions(res.list);
            setStageTabId(res.version.id);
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
    const handleRenameVersion = id => {
        const version = versions.find(item => item.id === id);
        if (!version) return;
        setRenameState({
            title: '重命名机器码版本',
            label: '版本名称',
            value: version.name || '',
            placeholder: '例如 3.7.2 稳定版',
            onConfirm: name => {
                setVersions(renameVersion(id, name));
                setRenameState(null);
                showToast('已重命名版本', 'ok');
            }
        });
    };

    // 把外壳能力注册给全局超级右键菜单（打开面板、导出、新建角色等）
    React.useEffect(() => registerSuperMenuHandlers({
        getVersions: () => loadVersions(),
        onVersionsChanged: () => setVersions(loadVersions()),
        manageVersions: () => setTab('stage'),
        openExtensionHub: () => setHubOpen(true),
        openSettings: () => setPerfOpen(true),
        openTerminal: () => setTerminalOpen(true),
        openSonar: () => setTab('sonar'),
        openCommand: () => setCommandOpen(true),
        exportHtml: handleExportHtml,
        resetLayout,
        addNode: () => {
            setPaletteParentId(null);
            setPaletteOpen(true);
        },
        newSprite2D: handleCreate2D,
        newSprite3D: handleCreate3D,
        zoomStage: () => setTab('stage'),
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

    const duplicateNodeById = id => {
        const current = getNodes(vm);
        const source = current.find(node => node.id === id);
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
    const deleteNodeById = id => {
        if (getSetting('confirmDelete')) {
            const node = getNodes(vm).find(item => item.id === id);
            const name = node ? node.name : '这个节点';
            if (!window.confirm(`删除「${name}」及其子节点？删除后可以按 Ctrl+Z 撤销。`)) return;
        }
        commitNodes(removeNodeCascade(getNodes(vm), id));
        if (id === selectedNodeId) setSelectedNodeId(null);
        showToast('已删除节点，可按 Ctrl+Z 撤销');
    };
    const renameNodeById = id => {
        const node = getNodes(vm).find(item => item.id === id);
        if (!node) return;
        setRenameState({
            title: '重命名节点',
            label: '节点名称',
            value: node.name || '',
            onConfirm: name => {
                commitNodes(getNodes(vm).map(item => (item.id === id ? {...item, name} : item)));
                setRenameState(null);
                showToast('已重命名节点', 'ok');
            }
        });
    };
    const renameTargetById = id => {
        const target = getTargets(vm).find(item => item.id === id);
        if (!target) return;
        setRenameState({
            title: '重命名角色',
            label: '角色名称',
            value: target.getName(),
            onConfirm: name => {
                try {
                    target.setName(name);
                    vm.emitTargetsUpdate();
                    showToast('已重命名角色', 'ok');
                } catch (e) {
                    showToast('重命名失败', 'warn');
                }
                setRenameState(null);
            }
        });
    };

    const deleteTargetById = id => {
        const target = getTargets(vm).find(item => item.id === id);
        if (!target || target.isStage) return;
        const name = target.getName();
        if (!window.confirm(`删除角色「${name}」？挂在这个角色下的节点会一起删掉，此操作不可撤销。`)) return;
        let next = getNodes(vm);
        next.filter(node => node.parent === id).forEach(node => {
            next = removeNodeCascade(next, node.id);
        });
        next = next.filter(node => node.parent !== id);
        commitNodes(next);
        vm.deleteSprite(id);
        vm.emitTargetsUpdate();
        if (selectedNodeId && !next.some(node => node.id === selectedNodeId)) setSelectedNodeId(null);
        showToast(`已删除角色「${name}」`, 'warn');
    };

    const openTabMenu = (event, item) => {
        const items = [];
        if (item.id === '2d' || item.id === '3d') {
            const on = Boolean(bottomOpen && splitView);
            items.push({
                label: '在同一页面显示 2D 与代码',
                checked: on,
                onClick: () => {
                    setSplitView(!on);
                    setBottomOpen(!on);
                }
            });
        }
        if (item.id === 'code') {
            items.push({label: '保存机器码', hint: 'Ctrl+Shift+M', onClick: handleSaveMachine});
            items.push({label: '关闭代码区', onClick: () => setBottomOpen(false)});
        }
        items.push({label: '重置布局', onClick: resetLayout});
        items.push({separator: true});
        items.push({label: '命令面板…', hint: 'Ctrl+K', onClick: () => setCommandOpen(true)});
        items.push({label: '快捷键速查…', hint: 'F1', onClick: () => setHelpOpen(true)});
        ctxMenu.open(event, items);
    };

    const openTreeMenu = (event, info) => {
        if (info.type === 'stage') {
            ctxMenu.open(event, [
                {label: '新建 2D 角色', onClick: handleCreate2D},
                {label: '新建 3D 角色', onClick: handleCreate3D},
                {separator: true},
                {label: '添加节点…', onClick: () => {
                    setPaletteParentId(null);
                    setPaletteOpen(true);
                }}
            ]);
            return;
        }
        if (info.type === 'sprite') {
            const target = getTargets(vm).find(item => item.id === info.id);
            const threeD = Boolean(target && is3DTarget(target));
            ctxMenu.open(event, [
                {label: '编辑这个角色的代码', onClick: () => openCodeFor(info.id)},
                {label: threeD ? '在 3D 建模中查看' : '在 2D 画布中查看', onClick: () => {
                    selectTarget(info.id);
                    setTab(threeD ? '3d' : '2d');
                }},
                {label: '重命名…', onClick: () => renameTargetById(info.id)},
                {label: '新建子节点…', onClick: () => {
                    setPaletteParentId(info.id);
                    setPaletteOpen(true);
                }},
                {separator: true},
                {label: '删除角色', danger: true, onClick: () => deleteTargetById(info.id)}
            ]);
            return;
        }
        const node = nodes.find(item => item.id === info.id);
        ctxMenu.open(event, [
            {label: '重命名…', onClick: () => renameNodeById(info.id)},
            {label: '复制节点', onClick: () => duplicateNodeById(info.id)},
            {label: '新建子节点…', onClick: () => {
                setPaletteParentId(info.id);
                setPaletteOpen(true);
            }},
            {label: '移出父节点', disabled: !(node && node.parent), onClick: () => handleReparent(info.id, null)},
            {separator: true},
            {label: '删除节点', danger: true, onClick: () => deleteNodeById(info.id)}
        ]);
    };

    const openCanvasMenu = (event, meta) => {
        const id = meta && meta.selectedNodeId;
        const items = [
            {label: '添加节点…', hint: 'Ctrl+Shift+A', onClick: () => {
                setPaletteParentId(null);
                setPaletteOpen(true);
            }}
        ];
        if (id) {
            items.push({label: '复制节点', onClick: () => duplicateNodeById(id)});
            items.push({label: '删除节点', danger: true, onClick: () => deleteNodeById(id)});
        }
        items.push({separator: true});
        items.push({label: '运行项目', hint: '空格', onClick: handleRun});
        items.push({label: '停止项目', onClick: handleStop});
        items.push({separator: true});
        items.push({label: '保存机器码', onClick: handleSaveMachine});
        ctxMenu.open(event, items);
    };

    const openSceneMenu = event => {
        ctxMenu.open(event, [
            {label: '新建 2D 角色', onClick: handleCreate2D},
            {label: '新建 3D 角色', onClick: handleCreate3D},
            {label: '添加节点…', onClick: () => {
                setPaletteParentId(null);
                setPaletteOpen(true);
            }},
            {separator: true},
            {label: '保存机器码', hint: 'Ctrl+Shift+M', onClick: handleSaveMachine},
            {label: '导出单文件 HTML 作品', onClick: handleExportHtml},
            {label: '重置布局', onClick: resetLayout}
        ]);
    };

    const openDockMenu = event => {
        ctxMenu.open(event, [
            {label: '保存机器码', hint: 'Ctrl+Shift+M', onClick: handleSaveMachine},
            {label: '放大代码区', onClick: () => {
                setSplitView(false);
                setBottomOpen(true);
                setTab('code');
            }},
            {label: '关闭代码区', onClick: closeDock},
            {separator: true},
            {label: '重置布局', onClick: resetLayout}
        ]);
    };

    const openStageDockMenu = event => {
        ctxMenu.open(event, [
            {label: '放大舞台', hint: 'Ctrl+5', onClick: () => setTab('stage')},
            {label: '运行项目', onClick: handleRun},
            {label: '停止项目', onClick: handleStop},
            {separator: true},
            {label: '保存机器码', onClick: handleSaveMachine}
        ]);
    };

    const openStageMenu = event => {
        ctxMenu.open(event, [
            {label: '保存当前机器码', hint: 'Ctrl+Shift+M', onClick: handleSaveMachine},
            {label: '回到当前版本', onClick: () => setStageTabId('live')},
            {separator: true},
            {label: '退出放大', hint: 'Esc', onClick: () => setTab(lastCanvasTab.current || '2d')},
            {label: '重置布局', onClick: resetLayout}
        ]);
    };

    const openVersionMenu = (event, version) => {
        ctxMenu.open(event, [
            {label: '运行这个版本', onClick: () => setStageTabId(version.id)},
            {label: '重命名…', onClick: () => handleRenameVersion(version.id)},
            {label: '删除这个版本', danger: true, onClick: () => handleRemoveVersion(version.id)},
            {separator: true},
            {label: '保存当前机器码', onClick: handleSaveMachine}
        ]);
    };

    const renderToolbar = () => {
        if (tab === '2d') {
            // 新建角色/节点的入口统一放在场景树里，这里只显示当前选中项，避免同一动作出现两遍
            return (
                <React.Fragment>
                    <span className={styles.toolbarSpacer} />
                    {selectedNode ? (
                        <span className={styles.toolbarLabel}>{selectedNode.name}</span>
                    ) : null}
                </React.Fragment>
            );
        }
        if (tab === '3d') {
            return (
                <React.Fragment>
                    {PRIMITIVE_DEFINITIONS.map(def => (
                        <button
                            key={def.id}
                            className={styles.shapeQuickBtn}
                            title={`新建 3D 角色（${def.label}）`}
                            type="button"
                            onClick={() => {
                                create3DSpriteOfShape(vm, def.id).catch(() => {});
                            }}
                        >
                            <ShapeGlyph shape={def.id} size={20} />
                        </button>
                    ))}
                    <span className={styles.toolbarSpacer} />
                </React.Fragment>
            );
        }
        if (tab === 'anim') {
            return (
                <React.Fragment>
                    <span className={styles.toolbarLabel}>
                        {editing ? `${editing.getName()} · 关键帧动画` : '关键帧动画'}
                    </span>
                    <span className={styles.toolbarSpacer} />
                </React.Fragment>
            );
        }
        if (tab === 'code') {
            return (
                <React.Fragment>
                    <span className={styles.toolbarLabel}>{editingName}</span>
                    <span className={styles.toolbarSpacer} />
                </React.Fragment>
            );
        }
        if (tab === 'stage') {
            // 放大舞台时工具栏让位给舞台左上角的浮层按钮
            return null;
        }
        return <React.Fragment />;
    };

    const renderMain = () => {
        if (tab === '2d') {
            return (
                <Canvas2D
                    selectedNodeId={selectedNodeId}
                    showGrid={showGrid}
                    vm={vm}
                    onAfterDrag={triggerResize}
                    onCanvasMenu={openCanvasMenu}
                    onCreateNode={handleAddNode}
                    onMoveNode={handleNodeMove}
                    onSelectNode={setSelectedNodeId}
                />
            );
        }
        if (tab === '3d') {
            if (editingIs3D) {
                return (
                    <div className={styles.modelerHost} onContextMenu={openSceneMenu}>
                        <FloorWarpModeler
                            key={editing.id}
                            targetId={editing.id}
                            vm={vm}
                        />
                    </div>
                );
            }
            return (
                <div className={styles.modelerHost} onContextMenu={openSceneMenu}>
                    <Empty3DWorkspace vm={vm} />
                </div>
            );
        }
        if (tab === 'anim') {
            return (
                <AnimationTimeline
                    key="anim-timeline"
                    targetId={editingId}
                    vm={vm}
                />
            );
        }
        if (tab === 'stage') {
            // 舞台：当前版本永远排在第一页，后面每保存一次机器码就多一个可以并行运行的版本页
            const current = stageTabId === 'live'
                ? null
                : (versions.find(item => item.id === stageTabId) || versions[versions.length - 1] || null);
            return (
                <div className={styles.stageArea}>
                    <div className={styles.stageTabsRow} onContextMenu={openStageMenu}>
                        <button
                            className={classNames(styles.subTab, stageTabId === 'live' && styles.subTabActive)}
                            title="当前代码的实时舞台"
                            type="button"
                            onClick={() => setStageTabId('live')}
                        >当前版本</button>
                        {versions.map(version => (
                            <button
                                className={classNames(styles.subTab, stageTabId === version.id && styles.subTabActive)}
                                key={version.id}
                                title={`${version.name} · ${version.time} 保存`}
                                type="button"
                                onClick={() => setStageTabId(version.id)}
                                onContextMenu={event => openVersionMenu(event, version)}
                            >{version.name}</button>
                        ))}
                        <span className={styles.subTabSpacer} />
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
                            <StageView mode="fill" vm={vm} />
                        )}
                        <div className={styles.stageFullBar} data-fw-green-flag="1">
                            <button
                                className={styles.stageFullBtn}
                                title="退出放大（Esc）"
                                type="button"
                                onClick={() => setTab(lastCanvasTab.current || '2d')}
                            >⤡</button>
                            <button
                                className={styles.stageFullBtnPrimary}
                                data-fw-green-flag="1"
                                title="运行项目（空格）"
                                type="button"
                                onClick={handleRun}
                            ><TopbarIcon name="play" /></button>
                            <button
                                className={styles.stageFullBtn}
                                title="停止项目"
                                type="button"
                                onClick={handleStop}
                            ><TopbarIcon name="stop" /></button>
                            <button
                                className={styles.stageFullBtn}
                                title="Water 反编译工具：传统 / WT"
                                type="button"
                                onClick={() => setWaterOpen(true)}
                            ><TopbarIcon name="decompile" /></button>
                            <button
                                className={styles.stageFullBtn}
                                title="保存机器码（新建版本标签）"
                                type="button"
                                onClick={handleSaveMachine}
                            ><TopbarIcon name="extensions" /></button>
                            {running ? <span className={styles.stageFullTag}>运行中</span> : null}
                        </div>
                    </div>
                </div>
            );
        }
        if (tab === 'ztodo') {
            return <ZtodoPanel vm={vm} />;
        }
        if (tab === 'sonar') {
            return <SonarPanel vm={vm} />;
        }
        if (tab === 'store') {
            return <StorePanel vm={vm} onOpenLibrary={onExtensionButtonClick} />;
        }
        if (tab === 'git') {
            return <FileProjectPanel vm={vm} onAskSonar={() => setTab('sonar')} />;
        }
        return null;
    };

    const blocksNode = (
        <div className={styles.blocksHost} style={{display: blocksVisible ? 'block' : 'none'}}>
            <Blocks
                focusCategory={focusCategory}
                canUseCloud={canUseCloud}
                grow={1}
                isVisible={blocksVisible}
                options={{media: `${basePath}static/${theme.getBlocksMediaFolder()}/`}}
                stageSize="large"
                onOpenCustomExtensionModal={onOpenCustomExtensionModal}
                theme={theme}
                vm={vm}
            />
        </div>
    );

    const targets = getTargets(vm).filter(target => !target.isStage);
    const is3DView = tab === '3d' || tab === 'anim';
    const canvasTabs = targets
        .filter(target => (is3DView ? is3DTarget(target) : !is3DTarget(target)))
        .sort((a, b) => (a.id === editingId ? -1 : b.id === editingId ? 1 : 0));
    const codeTabs = openCodeTabs
        .map(id => targets.find(target => target.id === id))
        .filter(Boolean)
        .sort((a, b) => (a.id === codeFocusId ? -1 : b.id === codeFocusId ? 1 : 0));

    const renderWorkspaceView = (view, id) => {
        if (view === 'code') return blocksNode;
        if (view === 'stage') return <StageView mode="fill" hud vm={vm} />;
        if (view === 'inspector') return (
            <Inspector
                node={selectedNode}
                vm={vm}
                nodes={nodes}
                sprites={targets.map(target => ({id: target.id, name: target.getName()}))}
                onNodeChange={handleNodeChange}
                onNodeDelete={handleNodeDelete}
                onNodeDuplicate={handleNodeDuplicate}
                onNodeReparent={handleReparent}
                onSelectNode={setSelectedNodeId}
            />
        );
        if (view === '2d') return (
            <Canvas2D selectedNodeId={selectedNodeId} showGrid={showGrid} vm={vm}
                onCreateNode={handleAddNode} onMoveNode={handleNodeMove} onSelectNode={setSelectedNodeId} />
        );
        if (view === '3d') {
            const target = editingIs3D ? editing : targets.find(item => is3DTarget(item));
            return target ? <FloorWarpModeler key={target.id} targetId={target.id} vm={vm} /> : <Empty3DWorkspace vm={vm} />;
        }
        if (view === 'anim') return <AnimationTimeline key={`window-anim-${id}`} targetId={editingId} vm={vm} />;
        return null;
    };

    return (
        <div className={styles.godotShell}>
            <div className={styles.godotTopbar}>
                <div className={styles.godotBrand}>
                    <svg className={styles.godotBrandCube} viewBox="0 0 24 24">
                        <path d="M12 2 21 7.5v9L12 22 3 16.5v-9z" fill="#855cd6" />
                        <path d="M12 2 21 7.5 12 13 3 7.5z" fill="#b39ded" />
                        <path d="M12 13v9L3 16.5v-9z" fill="#6a42b8" />
                    </svg>
                    <span className={styles.godotBrandName}>FloorWarp</span>
                </div>
                <span className={styles.titleDivider} />
                <span
                    className={styles.titleDrag}
                    title="拖动移动窗口，双击最大化 / 还原"
                    onDoubleClick={toggleMaximize}
                />
                <div className={styles.godotTopActions}>
                    <button className={styles.shellToolBtn} title="返回模式选择：Godot / TurboWarp / VS Code" type="button" onClick={leaveMode}><TopbarIcon name="switch" /></button>
                    <SiteLinks className={styles.switchModeBtn} />
                    <WindowControls />
                </div>
            </div>
            {menuBar ? <div className={styles.appMenuBarRow}>{menuBar}</div> : null}
            <div className={styles.godotTabbar}>
                <div className={styles.godotTabs} role="tablist">
                    {TABS.map(item => (
                        <button
                            key={item.id}
                            className={classNames(
                                styles.godotTab,
                                tab === item.id && styles.godotTabActive,
                                item.id === 'store' && styles.godotTabStore
                            )}
                            role="tab"
                            type="button"
                            aria-selected={tab === item.id}
                            onClick={() => {
                                if (item.id === 'code') setBottomOpen(true);
                                setTab(item.id);
                            }}
                            onContextMenu={event => openTabMenu(event, item)}
                        >
                            <TabIcon id={item.id} />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
                <span className={styles.godotTabSpacer} />
                <div className={styles.godotTabActions}>
                    <div className={styles.shellToolGroup}>
                        <button
                            className={classNames(styles.shellToolBtn, bottomOpen && styles.shellToolBtnActive)}
                            title={bottomOpen ? '关闭代码区（可随时再打开）' : '打开代码区'}
                            type="button"
                            onClick={toggleDock}
                        ><TopbarIcon name="code" /></button>
                        <button
                            className={styles.shellToolBtn}
                            title="命令面板（Ctrl+K）"
                            type="button"
                            onClick={() => setCommandOpen(true)}
                        ><TopbarIcon name="command" /></button>
                        <button
                            className={classNames(styles.shellToolBtn, workspace.length > 0 && styles.shellToolBtnActive)}
                            title="多窗口工作台：舞台、代码、检查器、2D、3D、动画自由组合"
                            type="button"
                            onClick={() => setWorkspace(prev => prev.length ? [] : [
                                {id: 'stage-window', view: 'stage'}, {id: 'code-window', view: 'code'}
                            ])}
                        ><TopbarIcon name="command" /></button>
                        <button
                            className={styles.shellToolBtn}
                            title="键盘快捷键速查（F1）"
                            type="button"
                            onClick={() => setHelpOpen(true)}
                        ><TopbarIcon name="help" /></button>
                        <button
                            className={styles.shellToolBtn}
                            title="设置中心"
                            type="button"
                            onClick={() => window.dispatchEvent(new Event('fw:open-project-settings'))}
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
                        <ThemeToggle className={styles.shellToolBtn} />
                    </div>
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
                </div>
            </div>
            <div className={classNames(styles.godotBody, tab === 'stage' && styles.godotBodyStage)}>
                <div className={styles.godotLeftCol}>
                    <div
                        className={styles.godotUpper}
                        style={{display: tab === 'code' ? 'none' : 'flex'}}
                    >
                        {tab === '2d' || tab === '3d' || tab === 'anim' ? (
                            <aside className={styles.godotLeft} style={tab === '3d' ? {width: 168} : undefined}>
                                <div className={styles.dockHeader} onContextMenu={openSceneMenu}>
                                    <span className={styles.dockTitle}>场景树</span>
                                </div>
                                <div className={styles.sceneTreeScroll}>
                                    <SceneTree
                                        selectedNodeId={selectedNodeId}
                                        vm={vm}
                                        onAddNode={handleAddNode}
                                        onCreated3D={() => setTab('3d')}
                                        onRemoveNode={id => {
                                            if (id === selectedNodeId) setSelectedNodeId(null);
                                            commitNodes(removeNodeCascade(getNodes(vm), id));
                                        }}
                                        onReparent={handleReparent}
                                        onRemoveTarget={deleteTargetById}
                                        onSelectNode={setSelectedNodeId}
                                        onRowMenu={openTreeMenu}
                                    />
                                </div>
                            </aside>
                        ) : null}
                        <div className={styles.godotCenter}>
                            <div
                                className={styles.godotToolbar}
                                style={{display: tab === 'stage' || tab === 'ztodo' || tab === 'sonar' ? 'none' : 'flex'}}
                            >{renderToolbar()}</div>
                            {tab === '2d' || tab === '3d' || tab === 'anim' ? (
                                <div className={styles.subTabBar} onContextMenu={openSceneMenu}>
                                    {canvasTabs.map(target => (
                                        <button
                                            className={classNames(
                                                styles.subTab,
                                                target.id === codeFocusId && styles.subTabActive
                                            )}
                                            key={target.id}
                                            title={target.getName()}
                                            type="button"
                                            onClick={() => selectTarget(target.id)}
                                        >
                                            {is3DTarget(target) ? <CubeGlyph size={12} /> : <NodeGlyph color="#4c97ff" kind="sprite2d" size={12} />}
                                            <span className={styles.subTabLabel}>{target.getName()}</span>
                                        </button>
                                    ))}
                                    <button
                                        className={styles.subTabAdd}
                                        title={is3DView ? '新建 3D 角色' : '新建 2D 角色'}
                                        type="button"
                                        onClick={is3DView ? handleCreate3D : handleCreate2D}
                                    >＋</button>
                                    <span className={styles.subTabSpacer} />
                                </div>
                            ) : null}
                            <div className={styles.godotMain}>{renderMain()}</div>
                        </div>
                    </div>
                    <div
                        className={styles.hSplitter}
                        style={{display: dockVisible && tab !== 'code' && tab !== 'stage' ? 'block' : 'none'}}
                        onPointerDown={startBottomDrag}
                    />
                    <div
                        className={classNames(styles.godotBottom, tab === 'code' && styles.godotBottomFull)}
                        style={tab === 'code' ? undefined : {
                            height: bottomHeight,
                            display: dockVisible && tab !== 'stage' ? 'flex' : 'none'
                        }}
                    >
                        <div className={styles.dockHeader} onContextMenu={openDockMenu}>
                            <span className={styles.dockTitle}>代码</span>
                            <div className={styles.segmented}>
                                <button
                                    className={styles.segBtn}
                                    title="跳到 2D 积木分类"
                                    type="button"
                                    onClick={() => focusBlocks('2d')}
                                ><NodeGlyph color="#4c97ff" kind="sprite2d" /></button>
                                <button
                                    className={styles.segBtn}
                                    title="跳到 3D 积木分类"
                                    type="button"
                                    onClick={() => focusBlocks('3d')}
                                ><CubeGlyph size={14} /></button>
                            </div>
                            <span className={styles.dockTarget}>{editingName}</span>
                            <span className={styles.dockSpacer} />
                            {tab === 'code' ? (
                                <React.Fragment>
                                    <button
                                        className={styles.dockBtn}
                                        title="切到 2D 画布"
                                        type="button"
                                        onClick={() => setTab('2d')}
                                    ><NodeGlyph color="#4c97ff" kind="sprite2d" size={13} /></button>
                                    <button
                                        className={styles.dockBtn}
                                        title="切到 3D 建模"
                                        type="button"
                                        onClick={() => setTab('3d')}
                                    ><CubeGlyph size={14} /></button>
                                    <button
                                        className={styles.dockBtnAccent}
                                        title="添加扩展"
                                        type="button"
                                        onClick={() => setTab('store')}
                                    >＋</button>
                                </React.Fragment>
                            ) : (
                                <button className={styles.dockBtn} title="放大代码区" type="button" onClick={() => setTab('code')}>⤢</button>
                            )}
                            <button
                                className={styles.dockBtn}
                                title="关闭代码区（之后可从顶部「代码」重新打开）"
                                type="button"
                                onClick={closeDock}
                            >✕</button>
                        </div>
                        <div className={styles.godotCodeBody}>
                            <div className={styles.subTabBar} onContextMenu={openDockMenu}>
                                {codeTabs.map(target => (
                                    <button
                                        className={classNames(
                                            styles.subTab,
                                            target.id === codeFocusId && styles.subTabActive
                                        )}
                                        key={target.id}
                                        title={target.getName()}
                                        type="button"
                                        onClick={() => selectTarget(target.id)}
                                        onContextMenu={event => {
                                            event.stopPropagation();
                                            ctxMenu.open(event, [
                                                {label: '关闭这个代码标签', onClick: () => closeCodeTab(target.id)},
                                                {label: '保存机器码', hint: 'Ctrl+Shift+M', onClick: handleSaveMachine}
                                            ]);
                                        }}
                                    >
                                        <span className={styles.subTabLabel}>{target.getName()}</span>
                                        <span
                                            className={styles.subTabClose}
                                            role="button"
                                            tabIndex={-1}
                                            title="关闭标签"
                                            onClick={event => {
                                                event.stopPropagation();
                                                closeCodeTab(target.id);
                                            }}
                                        >✕</span>
                                    </button>
                                ))}
                                <button
                                    className={styles.subTabAdd}
                                    title="保存机器码（新建舞台版本标签）"
                                    type="button"
                                    onClick={handleSaveMachine}
                                ><TopbarIcon name="extensions" /></button>
                                <span className={styles.subTabSpacer} />
                            </div>
                            {workspaceCode ? null : blocksNode}
                        </div>
                    </div>
                </div>
                <aside
                    className={styles.godotRight}
                    style={{
                        width: tab === '3d' ? Math.min(rightWidth, 280) : rightWidth,
                        display: tab === 'store' || tab === 'git' || tab === 'stage' || modeling3D ? 'none' : 'flex'
                    }}
                >
                    <div className={styles.vSplitter} onPointerDown={startRightDrag} />
                    {tab !== 'stage' && tab !== 'store' ? (
                        <div className={styles.stageDock}>
                            <div className={styles.dockHeader} onContextMenu={openStageDockMenu}>
                                <span className={styles.dockTitle}>舞台</span>
                                <span className={styles.dockSpacer} />
                                {running ? <span className={styles.runningDot}>运行中</span> : null}
                                <button
                                    className={styles.dockBtn}
                                    title="Water 反编译工具"
                                    type="button"
                                    onClick={() => setWaterOpen(true)}
                                ><TopbarIcon name="decompile" /></button>
                                <button
                                    className={styles.dockBtn}
                                    title="放大舞台（占满整个界面）"
                                    type="button"
                                    onClick={() => setTab('stage')}
                                >⛶</button>
                            </div>
                            <div
                                className={styles.stageDockBody}
                                title="双击放大舞台"
                                onDoubleClick={() => setTab('stage')}
                            >
                                {workspaceStage ? (
                                    <div className={styles.stageDockBody}><div className={styles.codeHint}>舞台已在多窗口工作台中打开</div></div>
                                ) : <StageView hud vm={vm} />}
                            </div>
                        </div>
                    ) : null}
                    <div
                        className={styles.inspectorDock}
                        style={{display: tab === 'stage' ? 'none' : 'flex'}}
                    >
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
                                onNodeReparent={handleReparent}
                                onSelectNode={setSelectedNodeId}
                            />
                        </div>
                    </div>
                </aside>
            </div>
            <div className={styles.godotStatusbar}>
                {selectedNode ? (
                    <span className={styles.godotStatusbarItem}>
                        <strong>{selectedNode.name}</strong>
                        <span>· {getNodeKindDef(selectedNode.kind).short}</span>
                        <span>X {round2(selectedNode.x)} · Y {round2(selectedNode.y)}</span>
                        <span>{Math.round(selectedNode.width)} × {Math.round(selectedNode.height)}</span>
                    </span>
                ) : (
                    <span className={styles.godotStatusbarItem}>未选中节点</span>
                )}
                <span className={styles.godotStatusbarSpacer} />
                <span className={styles.godotStatusbarItem}>
                    节点 {nodes.length} · 积木 {countTargetBlocks(editing)} · 版本 {versions.length}
                </span>
                <button
                    className={classNames(styles.godotStatusToggle, showGrid && styles.godotStatusToggleOn)}
                    title="显示 16px 网格"
                    type="button"
                    onClick={() => {
                        const next = !showGrid;
                        setShowGrid(next);
                        try {
                            window.localStorage.setItem('fw.editor.grid', next ? '1' : '0');
                        } catch (e) {
                            // 忽略存储失败
                        }
                    }}
                >网格</button>
                <button
                    className={classNames(styles.godotStatusToggle, snap && styles.godotStatusToggleOn)}
                    title="拖动节点时吸附到 8px 网格"
                    type="button"
                    onClick={() => {
                        const next = !snap;
                        setSnap(next);
                        try {
                            window.localStorage.setItem('fw.editor.snap', next ? '1' : '0');
                        } catch (e) {
                            // 忽略存储失败
                        }
                    }}
                >吸附</button>
                <span className={styles.godotStatusbarItem}>{running ? '运行中' : '已停止'}</span>
            </div>
            {paletteOpen ? (
                <NodePalette
                    onClose={() => setPaletteOpen(false)}
                    onPick={kind => {
                        const parent = paletteParentId;
                        setPaletteOpen(false);
                        handleAddNode(kind, null, parent);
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
            {waterOpen ? <WaterPanel onClose={() => setWaterOpen(false)} /> : null}
            {ctxMenu.node}
            {renameState ? (
                <PromptDialog
                    label={renameState.label}
                    onCancel={() => setRenameState(null)}
                    onConfirm={renameState.onConfirm}
                    placeholder={renameState.placeholder}
                    title={renameState.title}
                    value={renameState.value}
                />
            ) : null}
            <Toast toast={toast} />
        </div>
    );
};

GodotShell.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    basePath: PropTypes.string,
    theme: PropTypes.instanceOf(Theme),
    canUseCloud: PropTypes.bool,
    menuBar: PropTypes.node,
    onOpenCustomExtensionModal: PropTypes.func,
    onExtensionButtonClick: PropTypes.func,
    onActivateTab: PropTypes.func,
    onSwitchMode: PropTypes.func
};

GodotShell.defaultProps = {
    basePath: './',
    theme: Theme.light,
    onSwitchMode: () => {}
};

export default GodotShell;
