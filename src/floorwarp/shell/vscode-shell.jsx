import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import Blocks from '../../containers/blocks.jsx';
import {BLOCKS_TAB_INDEX} from '../../reducers/editor-tab';
import {Theme} from '../../lib/themes';
import FloorWarpModeler from '../modeler/modeler.jsx';
import Empty3DWorkspace from '../modeler/empty-workspace.jsx';
import WorkspaceWindows from './workspace-windows.jsx';
import {isDesktop} from '../desktop.js';
import {is3DTarget, notify} from '../engine.js';
import {createNode, getNodeWorld, getNodes, getSpriteWorldMap, nextNodePosition, removeNodeCascade, reparentNode, saveNodes} from '../nodes.js';
import FileProjectPanel from './file-project-panel.jsx';
import TopbarIcon from './topbar-icons.jsx';
import {commitProject} from './git-panel.jsx';
import {exportStandaloneHtml} from '../export-standalone.js';
import {PromptDialog, useContextMenu} from './context-menu.jsx';
import {registerSuperMenuHandlers} from '../super-menu/core.js';
import {createHistory} from './history.js';
import AnimationTimeline from './animation-timeline.jsx';
import ExtensionHub from './extension-hub.jsx';
import PluginSettingsWindow from './plugin-settings-window.jsx';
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
import {
    Canvas2D,
    CubeGlyph,
    Inspector,
    NodeGlyph,
    NodePalette,
    StageView,
    SceneTree,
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

const VIEWS = [
    {id: 'canvas', label: '2D'},
    {id: 'modeler', label: '3D'},
    {id: 'anim', label: '动画'},
    {id: 'code2d', label: '代码 2D'},
    {id: 'code3d', label: '代码 3D'},
    {id: 'vcs', label: '文件项目管理'},
    {id: 'ztodo', label: '转码'},
    {id: 'sonar', label: 'Sonar'},
    {id: 'stage', label: '舞台'},
    {id: 'store', label: '扩展'}
];

const LAYOUT_KEY = 'fw.vscode.layout.v1';

const readLayout = () => {
    try {
        const raw = window.localStorage.getItem(LAYOUT_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
        return {};
    }
};

const VsIcon = ({id, size = 18}) => {
    const common = {width: size, height: size, viewBox: '0 0 20 20', className: styles.vsIcon};
    switch (id) {
    case 'canvas':
        return (
            <svg {...common}>
                <rect fill="none" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" width="15" x="2.5" y="4" />
                <rect fill="currentColor" height="3.4" rx="1" width="3.4" x="5.2" y="7" />
                <circle cx="12.6" cy="8.7" fill="currentColor" r="1.9" />
            </svg>
        );
    case 'modeler':
        return (
            <svg {...common}>
                <path d="M10 2 17 6v8l-7 4-7-4V6z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
                <path d="M10 2v8m0 0 7-4m-7 4-7-4m7 4v8" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
        );
    case 'code2d':
    case 'code3d':
        return (
            <svg {...common}>
                <path d="M7 5 2.5 10 7 15M13 5l4.5 5L13 15" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
                {id === 'code3d' ? <circle cx="10" cy="10" fill="currentColor" r="1.5" /> : null}
            </svg>
        );
    case 'anim':
        return (
            <svg {...common}>
                <path d="M10 2.6 17.4 10 10 17.4 2.6 10z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
                <path d="M10 6.6 13.4 10 10 13.4 6.6 10z" fill="currentColor" />
            </svg>
        );
    case 'stage':
        return (
            <svg {...common}>
                <circle cx="10" cy="10" fill="none" r="7.2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8.2 6.8v6.4l5.2-3.2z" fill="currentColor" />
            </svg>
        );
    case 'store':
        return (
            <svg {...common}>
                <path d="M3.5 6.5h13l-1 9.5h-11z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
                <path d="M7 8.5V5.5a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
        );
    case 'ztodo':
        return (
            <svg {...common}>
                <path d="M7.6 4.8 4 10l3.6 5.2M12.4 4.8 16 10l-3.6 5.2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
            </svg>
        );
    case 'sonar':
        return (
            <svg {...common}>
                <path d="M6.4 3.6h7.4a1.5 1.5 0 0 1 0 3h-4.9v2.3h4a1.5 1.5 0 0 1 0 3h-4v4.7a1.5 1.5 0 0 1-3 0V5.2a1.6 1.6 0 0 1 .5-1.6z" fill="currentColor" />
                <circle cx="15.2" cy="15.4" fill="currentColor" r="2.2" />
            </svg>
        );
    case 'vcs':
        return (
            <svg {...common}>
                <circle cx="6.2" cy="4.6" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="6.2" cy="15.4" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="14" cy="9.8" fill="none" r="2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M6.2 6.6v6.8M6.2 9.4c0 2 7.8-1.4 7.8 1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
        );
    default:
        return (
            <svg {...common}>
                <path d="M3 5.5h6l1.5 2H17v8.5H3z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
            </svg>
        );
    }
};

VsIcon.propTypes = {
    id: PropTypes.string.isRequired,
    size: PropTypes.number
};

const VSCodeShell = props => {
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
    const [activeView, setActiveView] = React.useState(() => (
        VIEWS.some(view => view.id === initialLayout.activeView) ? initialLayout.activeView : 'canvas'
    ));
    const [selectedNodeId, setSelectedNodeId] = React.useState(null);
    const [running, setRunning] = React.useState(false);
    const [focusCategory, setFocusCategory] = React.useState({id: '', nonce: 0});
    const [commandOpen, setCommandOpen] = React.useState(false);
    const [helpOpen, setHelpOpen] = React.useState(false);
    const [terminalOpen, setTerminalOpen] = React.useState(false);
    const [perfOpen, setPerfOpen] = React.useState(false);
    const [hubOpen, setHubOpen] = React.useState(false);
    const [pluginOpen, setPluginOpen] = React.useState(false);
    const [workspace, setWorkspace] = React.useState([]);
    const [paletteOpen, setPaletteOpen] = React.useState(false);
    const [toast, setToast] = React.useState(null);
    const resizeRaf = React.useRef(0);
    const historyRef = React.useRef(null);
    if (!historyRef.current) historyRef.current = createHistory();
    const [, setHistoryTick] = React.useState(0);
    const toastTimer = React.useRef(0);
    const ctxMenu = useContextMenu();
    // 先收起浮层（右键菜单、命令面板、重命名弹窗）再切模式，避免卸载顺序冲突
    const leaveMode = () => {
        const hadOverlay = commandOpen || helpOpen || terminalOpen || perfOpen || hubOpen || paletteOpen ||
            workspace.length > 0 || Boolean(ctxMenu.menu) || Boolean(renameState);
        ctxMenu.close();
        setWorkspace([]);
        setRenameState(null);
        setCommandOpen(false);
        setHelpOpen(false);
        setTerminalOpen(false);
        setPerfOpen(false);
        setHubOpen(false);
        setPaletteOpen(false);
        if (!hadOverlay) {
            onSwitchMode();
            return;
        }
        window.setTimeout(() => onSwitchMode(), 80);
    };
    const [versions, setVersions] = React.useState(() => loadVersions());
    const [stageTabId, setStageTabId] = React.useState('live');
    const [codeTabs, setCodeTabs] = React.useState([]);
    const [canvasFilter, setCanvasFilter] = React.useState('all');
    const [renameState, setRenameState] = React.useState(null);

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
        const openWorkspace = () => setWorkspace([
            {id: 'vs-stage-window', view: 'stage'}, {id: 'vs-code-window', view: 'code'}
        ]);
        window.addEventListener('fw:open-workspace', openWorkspace);
        return () => window.removeEventListener('fw:open-workspace', openWorkspace);
    }, []);

    useVmEvents(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);

    React.useEffect(() => {
        const timer = window.setTimeout(() => {
            try {
                window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({activeView}));
            } catch (e) {
                // 隐私模式下写入失败可以忽略
            }
        }, 240);
        return () => window.clearTimeout(timer);
    }, [activeView]);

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
    }, [activeView]);

    const editing = getEditingTarget(vm);
    const editingIs3D = Boolean(editing && is3DTarget(editing));
    const editingName = editing ? (editing.isStage ? '舞台' : editing.getName()) : '—';
    const targets = getTargets(vm);
    const sprites = targets.filter(target => !target.isStage);
    const nodes = getNodes(vm);
    const selectedNode = selectedNodeId ? (nodes.find(node => node.id === selectedNodeId) || null) : null;
    const editingId = editing && !editing.isStage ? editing.id : null;
    // 舞台也有自己的代码，默认打开舞台标签（与 Scratch 原版一致）
    const codeFocusId = editing ? editing.id : null;

    // 当前编辑的角色自动出现在代码标签条里
    React.useEffect(() => {
        const stage = targets.find(target => target.isStage);
        if (stage) setCodeTabs(prev => (prev.includes(stage.id) ? prev : [stage.id, ...prev]));
    }, [vm]);
    React.useEffect(() => {
        if (!codeFocusId) return;
        setCodeTabs(prev => (prev.includes(codeFocusId) ? prev : [...prev, codeFocusId]));
    }, [codeFocusId]);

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
        if (activeView !== 'canvas') setActiveView('canvas');
        showToast(`已添加 ${node.name}`, 'ok');
    };
    const handleReparent = (id, parentId) => {
        const current = getNodes(vm);
        const next = reparentNode(current, id, parentId, getSpriteWorldMap(vm));
        if (!next.some(node => node.id === id)) return;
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
        commitNodes(getNodes(vm).map(node => (node.id === id ? {...node, x, y} : node)));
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

    const selectTarget = id => {
        if (!getTargets(vm).some(item => item.id === id)) return;
        try {
            vm.setEditingTarget(id);
        } catch (e) {
            return;
        }
        vm.emitTargetsUpdate();
        setSelectedNodeId(null);
    };
    // 代码标签页：一个角色一个标签，点标签就是切换当前编辑的角色
    const openCodeTab = id => {
        const target = getTargets(vm).find(item => item.id === id);
        if (!target) return;
        selectTarget(id);
        setCodeTabs(prev => (prev.includes(id) ? prev : [...prev, id]));
        setActiveView(is3DTarget(target) ? 'code3d' : 'code2d');
    };
    const handleSaveMachine = () => {
        try {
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
            placeholder: '例如 3.8.0 稳定版',
            onConfirm: name => {
                setVersions(renameVersion(id, name));
                setRenameState(null);
                showToast('已重命名版本', 'ok');
            }
        });
    };

    React.useEffect(() => registerSuperMenuHandlers({
        getVersions: () => loadVersions(),
        onVersionsChanged: () => setVersions(loadVersions()),
        manageVersions: () => setActiveView('stage'),
        openExtensionHub: () => setHubOpen(true),
        openSettings: () => setPerfOpen(true),
        openTerminal: () => setTerminalOpen(true),
        openSonar: () => setActiveView('sonar'),
        openCommand: () => setCommandOpen(true),
        exportHtml: handleExportHtml,
        addNode: () => setPaletteOpen(true),
        newSprite2D: handleCreate2D,
        newSprite3D: handleCreate3D,
        zoomStage: () => setActiveView('stage'),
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
    const openTreeMenu = (event, info) => {
        if (!info) return;
        if (info.type === 'stage') {
            ctxMenu.open(event, [
                {label: '新建 2D 角色', onClick: handleCreate2D},
                {label: '新建 3D 角色', onClick: handleCreate3D},
                {separator: true},
                {label: '添加节点…', onClick: () => setPaletteOpen(true)}
            ]);
            return;
        }
        if (info.type === 'sprite') {
            const target = getTargets(vm).find(item => item.id === info.id);
            const threeD = Boolean(target && is3DTarget(target));
            ctxMenu.open(event, [
                {label: '编辑这个角色的代码', onClick: () => openCodeTab(info.id)},
                {label: threeD ? '在 3D 建模中查看' : '在 2D 画布中查看', onClick: () => {
                    selectTarget(info.id);
                    setActiveView(threeD ? 'modeler' : 'canvas');
                }},
                {label: '重命名…', onClick: () => renameTargetById(info.id)},
                {separator: true},
                {label: '只看这个角色的画布', onClick: () => {
                    setCanvasFilter(info.id);
                    setActiveView('canvas');
                }},
                {separator: true},
                {label: '删除角色', danger: true, onClick: () => deleteTargetById(info.id)}
            ]);
            return;
        }
        const node = nodes.find(item => item.id === info.id);
        ctxMenu.open(event, [
            {label: '在检查器中查看', onClick: () => setSelectedNodeId(info.id)},
            {label: '重命名…', onClick: () => renameNodeById(info.id)},
            {label: '复制节点', onClick: () => duplicateNodeById(info.id)},
            {label: '移出父节点', disabled: !(node && node.parent), onClick: () => handleReparent(info.id, null)},
            {separator: true},
            {label: '删除节点', danger: true, onClick: () => deleteNodeById(info.id)}
        ]);
    };
    const openCanvasMenu = (event, meta) => {
        const id = meta && meta.selectedNodeId;
        ctxMenu.open(event, [
            {label: '添加节点…', onClick: () => setPaletteOpen(true)},
            {label: '复制选中节点', disabled: !id, onClick: () => duplicateNodeById(id)},
            {label: '删除选中节点', danger: true, disabled: !id, onClick: () => deleteNodeById(id)},
            {separator: true},
            {label: '只看这个角色的画布', disabled: !canvasFilter || canvasFilter === 'all', onClick: () => setCanvasFilter('all')}
        ]);
    };
    const openViewMenu = (event, view) => {
        ctxMenu.open(event, [
            {label: `切换到 ${view.label}`, onClick: () => setActiveView(view.id)},
            {label: '保存机器码（新建版本）', onClick: handleSaveMachine},
            {separator: true},
            {label: '关闭其他标签页', onClick: () => setActiveView(view.id)}
        ]);
    };
    const openStageMenu = event => {
        ctxMenu.open(event, [
            {label: '保存机器码（新建版本）', onClick: handleSaveMachine},
            {label: '回到当前版本', onClick: () => setStageTabId('live')},
            {separator: true},
            {label: '返回 2D 画布', onClick: () => setActiveView('canvas')}
        ]);
    };
    const openVersionMenu = (event, version) => {
        ctxMenu.open(event, [
            {label: '运行这个版本', onClick: () => {
                setStageTabId(version.id);
                setActiveView('stage');
            }},
            {label: '重命名…', onClick: () => handleRenameVersion(version.id)},
            {separator: true},
            {label: '删除这个版本', danger: true, onClick: () => handleRemoveVersion(version.id)}
        ]);
    };

    const handleRun = () => {
        try {
            vm.greenFlag();
        } catch (e) {
            // ignore
        }
    };    const handleStop = () => {
        try {
            vm.stopAll();
        } catch (e) {
            // ignore
        }
    };

    const handleQuickSave = async () => {
        if (!isDesktop()) {
            setActiveView('vcs');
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
                setActiveView('modeler');
                showToast('已新建 3D 角色', 'ok');
            })
            .catch(() => {});
    };

    const handleExportHtml = async () => {
        showToast('正在生成单文件作品…');
        const res = await exportStandaloneHtml(vm, '');
        if (res.ok) {
            showToast(`已导出 ${res.name}（${Math.round(res.size / 1024 / 1024 * 10) / 10} MB），双击即可游玩`, 'ok');
        } else {
            showToast(`导出失败：${res.error}`, 'warn');
        }
    };

    const commands = [
        {id: 'run', group: '运行', title: '运行项目', combo: [combo('space'), combo('f5')], run: handleRun, allowInModeler: true},
        {id: 'exporthtml', group: '版本控制', title: '导出单文件 HTML 作品（可分享）', run: () => handleExportHtml(), allowInInput: true},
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
        {id: 'deselect', group: '编辑', title: '取消选择 / 关闭浮层', combo: combo('esc'), run: () => setSelectedNodeId(null)},
        ...VIEWS.map((view, index) => ({
            id: `view-${view.id}`,
            group: '视图切换',
            title: `切换到 ${view.label}`,
            combo: combo(String(index + 1), {ctrl: true}),
            run: () => setActiveView(view.id)
        })),
        {id: 'save', group: '版本控制', title: '保存版本并提交（Git）', combo: combo('s', {ctrl: true}), run: handleQuickSave, allowInInput: true},
        {id: 'machine', group: '版本控制', title: '保存机器码（新建版本标签页）', combo: combo('m', {ctrl: true, shift: true}), run: handleSaveMachine, allowInInput: true},
        {id: 'git', group: '版本控制', title: '打开版本控制面板', combo: combo('g', {ctrl: true, shift: true}), run: () => setActiveView('vcs')},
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

    const isCodeView = activeView === 'code2d' || activeView === 'code3d';
    const focusBlocks = mode => {
        setActiveView(mode === '3d' ? 'code3d' : 'code2d');
        setFocusCategory(prev => ({
            id: mode === '3d' ? 'floorwarp3d' : 'motion',
            nonce: prev.nonce + 1
        }));
    };
    const workspaceCode = workspace.some(item => item.view === 'code');
    const workspaceStage = workspace.some(item => item.view === 'stage');
    const blocksVisible = isCodeView || workspaceCode;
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
    const renderWorkspaceView = (view, id) => {
        if (view === 'code') return blocksNode;
        if (view === 'stage') return <StageView mode="fill" vm={vm} />;
        if (view === 'inspector') return (
            <Inspector
                node={selectedNode}
                vm={vm}
                nodes={nodes}
                sprites={getTargets(vm).filter(target => !target.isStage).map(target => ({id: target.id, name: target.getName()}))}
                onNodeChange={handleNodeChange}
                onNodeDelete={handleNodeDelete}
                onNodeDuplicate={handleNodeDuplicate}
                onNodeReparent={handleReparent}
                onSelectNode={setSelectedNodeId}
            />
        );
        if (view === '2d') return (
            <Canvas2D
                selectedNodeId={selectedNodeId}
                vm={vm}
                onAfterDrag={triggerResize}
                onCreateNode={handleAddNode}
                onMoveNode={handleNodeMove}
                onSelectNode={setSelectedNodeId}
            />
        );
        if (view === '3d') {
            const target = editingIs3D ? editing : sprites.find(item => is3DTarget(item));
            return target ? <FloorWarpModeler key={target.id} targetId={target.id} vm={vm} /> : <Empty3DWorkspace vm={vm} />;
        }
        if (view === 'anim') return <AnimationTimeline key={`vs-window-anim-${id}`} targetId={editingId || ''} vm={vm} />;
        return null;
    };
    const activityIds = ['canvas', 'modeler', 'anim', 'code2d', 'vcs', 'stage', 'store'];

    return (
        <div className={styles.vsShell}>
            <div className={styles.vsTitlebar}>
                <div className={styles.vsBrand}>
                    <svg className={styles.vsBrandCube} viewBox="0 0 24 24">
                        <path d="M12 2 21 7.5v9L12 22 3 16.5v-9z" fill="#855cd6" />
                        <path d="M12 2 21 7.5 12 13 3 7.5z" fill="#b39ded" />
                        <path d="M12 13v9L3 16.5v-9z" fill="#6a42b8" />
                    </svg>
                    <span className={styles.vsBrandName}>FloorWarp</span>
                </div>
                <span className={styles.titleDivider} />
                <span className={styles.vsTitleSpacer} />
                <SiteLinks className={styles.vsSwitchBtn} />
                <ThemeToggle />
                <WindowControls />
            </div>
            {menuBar ? <div className={styles.appMenuBarRow}>{menuBar}</div> : null}
            <div className={styles.vsBody}>
                <div className={styles.vsActivity}>
                    {activityIds.map(id => (
                        <button
                            key={id}
                            className={classNames(
                                styles.vsActivityBtn,
                                (activeView === id || (id === 'code2d' && isCodeView)) && styles.vsActivityBtnActive
                            )}
                            title={VIEWS.find(view => view.id === id).label}
                            type="button"
                            onClick={() => setActiveView(id)}
                        >
                            <VsIcon id={id} />
                        </button>
                    ))}
                    <div className={styles.vsActivitySpacer} />
                    <button
                        className={styles.vsActivityBtn}
                        title="切换界面模式"
                        type="button"
                        onClick={leaveMode}
                    >
                        <svg className={styles.vsIcon} height={18} viewBox="0 0 20 20" width={18}>
                            <circle cx="10" cy="10" fill="none" r="3" stroke="currentColor" strokeWidth="1.5" />
                            <path d="M10 2.5v2.4M10 15.1v2.4M2.5 10h2.4M15.1 10h2.4M4.7 4.7l1.7 1.7M13.6 13.6l1.7 1.7M15.3 4.7l-1.7 1.7M6.4 13.6l-1.7 1.7" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
                        </svg>
                    </button>
                </div>
                <aside
                    className={styles.vsSidebar}
                    style={{display: activeView === 'stage' ? 'none' : 'flex'}}
                >
                    <div className={styles.vsSideHeader}>资源管理器</div>
                    <div className={styles.vsSideScroll}>
                        <SceneTree
                            selectedNodeId={selectedNodeId}
                            variant="vscode"
                            vm={vm}
                            onAddNode={handleAddNode}
                            onCreated3D={() => setActiveView('modeler')}
                            onRemoveNode={id => {
                                if (id === selectedNodeId) setSelectedNodeId(null);
                                commitNodes(removeNodeCascade(getNodes(vm), id));
                            }}
                            onReparent={handleReparent}
                            onRemoveTarget={deleteTargetById}
                            onRowMenu={openTreeMenu}
                            onSelectNode={setSelectedNodeId}
                        />
                    </div>
                </aside>
                <div className={styles.vsMain}>
                    <div className={styles.vsTabs} role="tablist">
                        {VIEWS.map(view => (
                            <button
                                key={view.id}
                                className={classNames(
                                    styles.vsTab,
                                    activeView === view.id && styles.vsTabActive
                                )}
                                role="tab"
                                type="button"
                                aria-selected={activeView === view.id}
                                onClick={() => setActiveView(view.id)}
                                onContextMenu={event => openViewMenu(event, view)}
                            >
                                <VsIcon id={view.id} size={14} />
                                <span>{view.label}</span>
                            </button>
                        ))}
                        <div className={styles.shellToolGroup}>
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
                                    {id: 'vs-stage-window', view: 'stage'}, {id: 'vs-code-window', view: 'code'}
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
                    <div className={styles.vsEditor}>
                        {activeView === 'canvas' ? (
                            <div className={styles.vsViewCol}>
                                <div className={styles.subTabBar}>
                                    <button
                                        className={classNames(
                                            styles.subTab,
                                            canvasFilter === 'all' && styles.subTabActive
                                        )}
                                        title="从舞台上所有角色一起看"
                                        type="button"
                                        onClick={() => setCanvasFilter('all')}
                                    >全部</button>
                                    {sprites.map(target => (
                                        <button
                                            className={classNames(
                                                styles.subTab,
                                                canvasFilter === target.id && styles.subTabActive
                                            )}
                                            key={target.id}
                                            title={`只看 ${target.getName()} 名下的节点`}
                                            type="button"
                                            onClick={() => setCanvasFilter(target.id)}
                                            onContextMenu={event => {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                openTreeMenu(event, {type: 'sprite', id: target.id, name: target.getName()});
                                            }}
                                        >{target.getName()}</button>
                                    ))}
                                    <span className={styles.subTabSpacer} />
                                </div>
                                <div className={styles.vsViewFill}>
                                    <Canvas2D
                                        focusSpriteId={canvasFilter === 'all' ? null : canvasFilter}
                                        selectedNodeId={selectedNodeId}
                                        vm={vm}
                                        onAfterDrag={triggerResize}
                                        onCanvasMenu={openCanvasMenu}
                                        onCreateNode={handleAddNode}
                                        onMoveNode={handleNodeMove}
                                        onSelectNode={setSelectedNodeId}
                                    />
                                </div>
                            </div>
                        ) : null}
                        {activeView === 'modeler' ? (
                            <div className={styles.vsViewFill}>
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
                        ) : null}
                        {activeView === 'anim' ? (
                            <div className={styles.vsViewFill}>
                                <AnimationTimeline
                                    targetId={editingId || ''}
                                    vm={vm}
                                />
                            </div>
                        ) : null}
                        <div
                            className={styles.vsViewCol}
                            style={{display: isCodeView ? 'flex' : 'none'}}
                        >
                            <div className={styles.subTabBar}>
                                {codeTabs.map(id => {
                                    const target = targets.find(item => item.id === id);
                                    const isCurrent = codeFocusId === id;
                                    return (
                                        <button
                                            className={classNames(styles.subTab, isCurrent && styles.subTabActive)}
                                            key={id}
                                            title={target ? `${target.getName()} 的代码` : id}
                                            type="button"
                                            onClick={() => openCodeTab(id)}
                                        >
                                            <span className={styles.subTabLabel}>
                                                {target ? target.getName() : '已删除的角色'}
                                            </span>
                                            <span
                                                className={styles.subTabClose}
                                                role="button"
                                                tabIndex={-1}
                                                title="关闭这个代码标签（不会删除角色）"
                                                onClick={event => {
                                                    event.stopPropagation();
                                                    setCodeTabs(prev => prev.filter(item => item !== id));
                                                }}
                                            >×</span>
                                        </button>
                                    );
                                })}
                                <span className={styles.subTabSpacer} />
                                <button
                                    className={styles.subTabAdd}
                                    title="把当前编辑的角色加进标签条"
                                    type="button"
                                    onClick={() => editingId && openCodeTab(editingId)}
                                >＋</button>
                                <button
                                    className={styles.subTabAdd}
                                    title="把当前代码保存成机器码版本"
                                    type="button"
                                    onClick={handleSaveMachine}
                                ><TopbarIcon name="extensions" /></button>
                            </div>
                            <div className={styles.vsCodeBar}>
                                <div className={styles.segmented}>
                                    <button
                                        className={classNames(
                                            styles.segBtn,
                                            activeView === 'code2d' && styles.segBtnActive
                                        )}
                                        title="跳到 2D 积木分类"
                                        type="button"
                                        onClick={() => focusBlocks('2d')}
                                    ><NodeGlyph color="#4c97ff" kind="sprite2d" size={13} /></button>
                                    <button
                                        className={classNames(
                                            styles.segBtn,
                                            activeView === 'code3d' && styles.segBtnActive3d
                                        )}
                                        title="跳到 3D 积木分类"
                                        type="button"
                                        onClick={() => focusBlocks('3d')}
                                    ><CubeGlyph size={14} /></button>
                                </div>
                                <span className={styles.dockTarget}>{editingName}</span>
                                <span className={styles.dockSpacer} />
                                <button
                                    className={styles.dockBtnAccent}
                                    title="添加扩展"
                                    type="button"
                                    onClick={() => setActiveView('store')}
                                >＋</button>
                            </div>
                            <div className={styles.vsCodeBody}>
                                {workspaceCode ? <div className={styles.codeHint}>代码已在多窗口工作台中打开</div> : blocksNode}
                            </div>
                        </div>
                        {activeView === 'stage' ? (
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
                                            className={classNames(
                                                styles.subTab,
                                                stageTabId === version.id && styles.subTabActive
                                            )}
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
                                    {(() => {
                                        const current = stageTabId === 'live' ? null : (
                                            versions.find(item => item.id === stageTabId) ||
                                            versions[versions.length - 1] || null
                                        );
                                        if (!current) return workspaceStage ? <div className={styles.codeHint}>舞台已在多窗口工作台中打开</div> : <StageView mode="fill" vm={vm} />;
                                        return (
                                            <VersionStage
                                                active
                                                key={current.id}
                                                onRemove={handleRemoveVersion}
                                                project={current.json}
                                                version={current}
                                            />
                                        );
                                    })()}
                                    <div className={styles.stageFullBar} data-fw-green-flag="1">
                                        <button
                                            className={styles.stageFullBtn}
                                            title="退出放大（Esc）"
                                            type="button"
                                            onClick={() => setActiveView('canvas')}
                                        >⤡</button>
                                        <button
                                            className={styles.stageFullBtnPrimary}
                                            data-fw-green-flag="1"
                                            title="运行项目"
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
                                            title="保存机器码（新建版本标签）"
                                            type="button"
                                            onClick={handleSaveMachine}
                                        ><TopbarIcon name="extensions" /></button>
                                        {running ? <span className={styles.stageFullTag}>运行中</span> : null}
                                    </div>
                                </div>
                            </div>
                        ) : null}
                        {activeView === 'store' ? (
                            <div className={styles.vsViewFill}>
                                <StorePanel vm={vm} onOpenLibrary={onExtensionButtonClick} />
                            </div>
                        ) : null}
                        {activeView === 'ztodo' ? (
                            <div className={styles.vsViewFill}>
                                <ZtodoPanel vm={vm} />
                            </div>
                        ) : null}
                        {activeView === 'sonar' ? (
                            <div className={styles.vsViewFill}>
                                <SonarPanel vm={vm} />
                            </div>
                        ) : null}
                        {activeView === 'vcs' ? (
                            <div className={styles.vsViewFill}>
                                <FileProjectPanel vm={vm} onAskSonar={() => setActiveView('sonar')} />
                            </div>
                        ) : null}
                    </div>
                </div>
                <aside
                    className={styles.vsRight}
                    style={{
                        display: activeView === 'store' || activeView === 'vcs' || activeView === 'ztodo' || activeView === 'sonar' || activeView === 'stage' ? 'none' : 'flex'
                    }}
                >
                    {activeView !== 'stage' && activeView !== 'store' && activeView !== 'ztodo' && activeView !== 'sonar' ? (
                        <div className={styles.stageDock}>
                            <div className={styles.dockHeader} onContextMenu={openStageMenu}>
                                <span className={styles.dockTitle}>舞台预览</span>
                                <span className={styles.dockSpacer} />
                                {running ? <span className={styles.runningDot}>运行中</span> : null}
                                <button
                                    className={styles.dockBtn}
                                    title="放大舞台（占满整个界面）"
                                    type="button"
                                    onClick={() => setActiveView('stage')}
                                >⛶</button>
                            </div>
                            <div className={styles.stageDockBody}>
                                {workspaceStage ? <div className={styles.codeHint}>舞台已在多窗口工作台中打开</div> : <StageView hud vm={vm} />}
                            </div>
                        </div>
                    ) : null}
                    <div className={styles.inspectorDock}>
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
            <div className={styles.vsStatusbar}>
                <span className={styles.vsStatusItem}>⎇ main</span>
                <span className={styles.vsStatusItem}>
                    角色 {sprites.length} · 节点 {nodes.length} · 积木 {countTargetBlocks(editing)}
                </span>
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
                <span className={styles.vsStatusSpacer} />
                <span className={styles.vsStatusItem}>{running ? '● 运行中' : '已停止'}</span>
            </div>
            {paletteOpen ? (
                <NodePalette
                    onClose={() => setPaletteOpen(false)}
                    onPick={kind => handleAddNode(kind)}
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

VSCodeShell.propTypes = {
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

VSCodeShell.defaultProps = {
    basePath: './',
    theme: Theme.light,
    onSwitchMode: () => {}
};

export default VSCodeShell;
