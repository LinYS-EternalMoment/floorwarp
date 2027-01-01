"use strict";
(Array.isArray(self["webpackChunkfloorwarp_gui"]) ? self["webpackChunkfloorwarp_gui"] : (self["webpackChunkfloorwarp_gui"] = [])).push([["src_floorwarp_shell_turbo-shell_jsx"],{

/***/ "./src/floorwarp/shell/title-bar.jsx"
/*!*******************************************!*\
  !*** ./src/floorwarp/shell/title-bar.jsx ***!
  \*******************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   BrandCube: () => (/* binding */ BrandCube),
/* harmony export */   ProjectTitle: () => (/* binding */ ProjectTitle)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var react_redux__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/es/index.js");
/* harmony import */ var _reducers_project_title__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../reducers/project-title */ "./src/reducers/project-title.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");







/** 三种界面模式共用的立方体标志 */
const BrandCube = ({
  className
}) => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  className: className,
  viewBox: "0 0 24 24"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M12 2 21 7.5v9L12 22 3 16.5v-9z",
  fill: "#855cd6"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M12 2 21 7.5 12 13 3 7.5z",
  fill: "#b39ded"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M12 13v9L3 16.5v-9z",
  fill: "#6a42b8"
}));
BrandCube.propTypes = {
  className: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string)
};
BrandCube.defaultProps = {
  className: ''
};

/**
 * 顶栏上的项目名。三种模式共用同一个 Redux 字段，
 * 改完之后文档标题、保存文件名、Git 提交信息都会跟着更新。
 */
class ProjectTitleField extends react__WEBPACK_IMPORTED_MODULE_2__.Component {
  constructor(props) {
    super(props);
    this.state = {
      draft: props.title || ''
    };
    this.focused = false;
    this.handleChange = this.handleChange.bind(this);
    this.handleFocus = this.handleFocus.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }
  componentDidMount() {
    this.syncWindowTitle(this.props.title);
  }
  componentDidUpdate(prevProps) {
    if (prevProps.title !== this.props.title) this.syncWindowTitle(this.props.title);
    if (!this.focused && prevProps.title !== this.props.title) {
      this.setState({
        draft: this.props.title || ''
      });
    }
  }
  /** 改完项目名，任务栏与窗口标题也跟着变，重命名才有「确实生效了」的反馈 */
  syncWindowTitle(title) {
    if (typeof document === 'undefined') return;
    document.title = title ? `${title} - FloorWarp` : 'FloorWarp';
  }
  commit() {
    const next = String(this.state.draft || '').trim();
    this.setState({
      draft: next
    });
    if (next && next !== this.props.title) this.props.onSubmit(next);
  }
  handleChange(event) {
    this.setState({
      draft: event.target.value
    });
  }
  handleFocus() {
    this.focused = true;
  }
  handleBlur() {
    this.focused = false;
    this.commit();
  }
  handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.setState({
        draft: this.props.title || ''
      });
      this.focused = false;
      event.currentTarget.blur();
    }
  }
  render() {
    const {
      className
    } = this.props;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_5__["default"].titleField, className),
      maxLength: "80",
      placeholder: "未命名项目",
      title: "点击重命名当前项目",
      type: "text",
      value: this.state.draft,
      onBlur: this.handleBlur,
      onChange: this.handleChange,
      onFocus: this.handleFocus,
      onKeyDown: this.handleKeyDown
    });
  }
}
ProjectTitleField.propTypes = {
  className: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  title: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  onSubmit: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
ProjectTitleField.defaultProps = {
  className: '',
  title: ''
};
const mapStateToProps = state => ({
  title: state.scratchGui.projectTitle
});
const mapDispatchToProps = dispatch => ({
  onSubmit: title => dispatch((0,_reducers_project_title__WEBPACK_IMPORTED_MODULE_4__.setProjectTitle)(title))
});
const ProjectTitle = (0,react_redux__WEBPACK_IMPORTED_MODULE_3__.connect)(mapStateToProps, mapDispatchToProps)(ProjectTitleField);

/***/ },

/***/ "./src/floorwarp/shell/turbo-shell.jsx"
/*!*********************************************!*\
  !*** ./src/floorwarp/shell/turbo-shell.jsx ***!
  \*********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! scratch-vm */ "./node_modules/scratch-vm/src/index.js");
/* harmony import */ var scratch_vm__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(scratch_vm__WEBPACK_IMPORTED_MODULE_3__);
/* harmony import */ var _reducers_editor_tab__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../reducers/editor-tab */ "./src/reducers/editor-tab.js");
/* harmony import */ var _modeler_modeler_jsx__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../modeler/modeler.jsx */ "./src/floorwarp/modeler/modeler.jsx");
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _nodes_js__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../nodes.js */ "./src/floorwarp/nodes.js");
/* harmony import */ var _update_panel_jsx__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ./update-panel.jsx */ "./src/floorwarp/shell/update-panel.jsx");
/* harmony import */ var _file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ./file-project-panel.jsx */ "./src/floorwarp/shell/file-project-panel.jsx");
/* harmony import */ var _topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ./topbar-icons.jsx */ "./src/floorwarp/shell/topbar-icons.jsx");
/* harmony import */ var _git_panel_jsx__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./git-panel.jsx */ "./src/floorwarp/shell/git-panel.jsx");
/* harmony import */ var _export_standalone_js__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ../export-standalone.js */ "./src/floorwarp/export-standalone.js");
/* harmony import */ var _history_js__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./history.js */ "./src/floorwarp/shell/history.js");
/* harmony import */ var _animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_15__ = __webpack_require__(/*! ./animation-timeline.jsx */ "./src/floorwarp/shell/animation-timeline.jsx");
/* harmony import */ var _extension_hub_jsx__WEBPACK_IMPORTED_MODULE_16__ = __webpack_require__(/*! ./extension-hub.jsx */ "./src/floorwarp/shell/extension-hub.jsx");
/* harmony import */ var _overlays_jsx__WEBPACK_IMPORTED_MODULE_17__ = __webpack_require__(/*! ./overlays.jsx */ "./src/floorwarp/shell/overlays.jsx");
/* harmony import */ var _performance_jsx__WEBPACK_IMPORTED_MODULE_18__ = __webpack_require__(/*! ./performance.jsx */ "./src/floorwarp/shell/performance.jsx");
/* harmony import */ var _shortcuts_js__WEBPACK_IMPORTED_MODULE_19__ = __webpack_require__(/*! ./shortcuts.js */ "./src/floorwarp/shell/shortcuts.js");
/* harmony import */ var _terminal_jsx__WEBPACK_IMPORTED_MODULE_20__ = __webpack_require__(/*! ./terminal.jsx */ "./src/floorwarp/shell/terminal.jsx");
/* harmony import */ var _theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_21__ = __webpack_require__(/*! ./theme-toggle.jsx */ "./src/floorwarp/shell/theme-toggle.jsx");
/* harmony import */ var _title_bar_jsx__WEBPACK_IMPORTED_MODULE_22__ = __webpack_require__(/*! ./title-bar.jsx */ "./src/floorwarp/shell/title-bar.jsx");
/* harmony import */ var _version_stage_jsx__WEBPACK_IMPORTED_MODULE_23__ = __webpack_require__(/*! ./version-stage.jsx */ "./src/floorwarp/shell/version-stage.jsx");
/* harmony import */ var _ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_24__ = __webpack_require__(/*! ../ztodo/ztodo.jsx */ "./src/floorwarp/ztodo/ztodo.jsx");
/* harmony import */ var _sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_25__ = __webpack_require__(/*! ../sonar/sonar.jsx */ "./src/floorwarp/sonar/sonar.jsx");
/* harmony import */ var _versions_js__WEBPACK_IMPORTED_MODULE_26__ = __webpack_require__(/*! ./versions.js */ "./src/floorwarp/shell/versions.js");
/* harmony import */ var _window_controls_jsx__WEBPACK_IMPORTED_MODULE_27__ = __webpack_require__(/*! ./window-controls.jsx */ "./src/floorwarp/shell/window-controls.jsx");
/* harmony import */ var _shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__ = __webpack_require__(/*! ./shell-common.jsx */ "./src/floorwarp/shell/shell-common.jsx");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_29__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");






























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
const WORKBENCH_TABS = [{
  id: 'canvas',
  label: '2D 画布'
}, {
  id: 'modeler',
  label: '3D 建模'
}, {
  id: 'anim',
  label: '动画'
}, {
  id: 'versions',
  label: '版本舞台'
}, {
  id: 'vcs',
  label: '文件项目管理'
}, {
  id: 'ztodo',
  label: '转码'
}, {
  id: 'sonar',
  label: 'Sonar'
}, {
  id: 'store',
  label: '扩展'
}];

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
  const initialLayout = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(readLayout, []);
  const [running, setRunning] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [workbenchOpen, setWorkbenchOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(initialLayout.workbenchOpen === true);
  const [workbenchTab, setWorkbenchTab] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => WORKBENCH_TABS.some(item => item.id === initialLayout.workbenchTab) ? initialLayout.workbenchTab : 'canvas');
  const [selectedNodeId, setSelectedNodeId] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [versions, setVersions] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => (0,_versions_js__WEBPACK_IMPORTED_MODULE_26__.loadVersions)());
  const [stageTabId, setStageTabId] = react__WEBPACK_IMPORTED_MODULE_2__.useState('live');
  const [paletteOpen, setPaletteOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [commandOpen, setCommandOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [helpOpen, setHelpOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [terminalOpen, setTerminalOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [perfOpen, setPerfOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [hubOpen, setHubOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [toast, setToast] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const historyRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  if (!historyRef.current) historyRef.current = (0,_history_js__WEBPACK_IMPORTED_MODULE_14__.createHistory)();
  const [, setHistoryTick] = react__WEBPACK_IMPORTED_MODULE_2__.useState(0);
  const toastTimer = react__WEBPACK_IMPORTED_MODULE_2__.useRef(0);
  const showToast = (text, type = 'info') => {
    if (!text) return;
    setToast({
      text,
      type
    });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const openHub = () => setHubOpen(true);
    window.__fwHubAvailable = true;
    window.addEventListener('fw:open-extension-hub', openHub);
    return () => {
      window.__fwHubAvailable = false;
      window.removeEventListener('fw:open-extension-hub', openHub);
    };
  }, []);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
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
  (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.useVmEvents)(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const onStart = () => setRunning(true);
    const onStop = () => setRunning(false);
    vm.on('PROJECT_RUN_START', onStart);
    vm.on('PROJECT_RUN_STOP', onStop);
    return () => {
      vm.off('PROJECT_RUN_START', onStart);
      vm.off('PROJECT_RUN_STOP', onStop);
    };
  }, [vm]);

  // 工作台打开 / 切换标签 / 关闭时，让舞台与画布重新量一次尺寸
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const timer = setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    return () => clearTimeout(timer);
  }, [workbenchOpen, workbenchTab]);
  const editing = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.getEditingTarget)(vm);
  const editingIs3D = Boolean(editing && (0,_engine_js__WEBPACK_IMPORTED_MODULE_7__.is3DTarget)(editing));
  const editingName = editing ? editing.isStage ? '舞台' : editing.getName() : '—';
  const nodes = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm);
  const selectedNode = selectedNodeId ? nodes.find(node => node.id === selectedNodeId) || null : null;
  const commitNodes = (next, options = {}) => {
    historyRef.current.record((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm), options.coalesceKey);
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.saveNodes)(vm, next, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_7__.notify)(vm);
    setHistoryTick(tick => tick + 1);
  };
  const applySnapshot = (snapshot, label) => {
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.saveNodes)(vm, snapshot, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_7__.notify)(vm);
    setHistoryTick(tick => tick + 1);
    if (selectedNodeId && !snapshot.some(node => node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    showToast(label);
  };
  const handleUndo = () => {
    const snapshot = historyRef.current.undo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可撤销的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已撤销');
  };
  const handleRedo = () => {
    const snapshot = historyRef.current.redo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可重做的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已重做');
  };
  const handleAddNode = (kind, at) => {
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm);
    const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.createNode)(kind, {
      index: current.length
    });
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
      node.x = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(at.x);
      node.y = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(at.y);
    } else {
      node.x = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)((current.length % 4 - 1.5) * 70);
      node.y = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(-Math.floor(current.length / 4) * 55);
    }
    commitNodes([...current, node]);
    setSelectedNodeId(node.id);
    setWorkbenchOpen(true);
    setWorkbenchTab('canvas');
    showToast(`已添加 ${node.name}`, 'ok');
  };
  const handleNodeChange = patch => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm).map(node => node.id === selectedNodeId ? {
      ...node,
      ...patch
    } : node), {
      coalesceKey: `${selectedNodeId}:${Object.keys(patch).join(',')}`
    });
  };
  const handleNodeMove = (id, x, y) => {
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm).map(node => node.id === id ? {
      ...node,
      x,
      y
    } : node));
  };
  const handleNodeDelete = () => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm).filter(node => node.id !== selectedNodeId));
    setSelectedNodeId(null);
    showToast('已删除节点，可按 Ctrl+Z 撤销');
  };
  const deleteTargetById = id => {
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.getTargets)(vm).find(item => item.id === id);
    if (!target || target.isStage) return;
    const name = target.getName();
    if (!window.confirm(`删除角色「${name}」？挂在这个角色下的节点会一起删掉，此操作不可撤销。`)) return;
    const all = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm);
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
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm);
    const source = current.find(node => node.id === selectedNodeId);
    if (!source) return;
    const copy = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.createNode)(source.kind, {
      index: current.length
    });
    Object.assign(copy, {
      ...source,
      id: copy.id,
      name: `${source.name} 副本`,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(source.x + 16),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(source.y - 16)
    });
    commitNodes([...current, copy]);
    setSelectedNodeId(copy.id);
    showToast('已复制节点', 'ok');
  };
  const nudgeNode = (dx, dy) => {
    if (!selectedNodeId) return;
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm);
    const node = current.find(item => item.id === selectedNodeId);
    if (!node) return;
    commitNodes(current.map(item => item.id === node.id ? {
      ...item,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(item.x + dx),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.round2)(item.y + dy)
    } : item), {
      coalesceKey: `nudge:${node.id}`
    });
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
    if (!(0,_desktop_js__WEBPACK_IMPORTED_MODULE_6__.isDesktop)()) {
      setWorkbenchOpen(true);
      setWorkbenchTab('vcs');
      showToast('版本控制需要桌面版（FloorWarp.exe）', 'warn');
      return;
    }
    showToast('正在保存版本…');
    try {
      const res = await (0,_git_panel_jsx__WEBPACK_IMPORTED_MODULE_12__.commitProject)(vm, '');
      if (!res || res.ok === false) {
        showToast(res && res.message || '提交失败', 'warn');
        return;
      }
      showToast(res.message || '已提交新版本', res.skipped ? 'info' : 'ok');
    } catch (e) {
      showToast(e.message || '提交失败', 'warn');
    }
  };
  const handleCreate2D = () => {
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.create2DSprite)(vm).then(() => showToast('已新建 2D 角色', 'ok')).catch(() => {});
  };
  const handleCreate3D = () => {
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.create3DSpriteOfShape)(vm, 'cube').then(() => {
      setWorkbenchOpen(true);
      setWorkbenchTab('modeler');
      showToast('已新建 3D 角色', 'ok');
    }).catch(() => {});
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
    const hadOverlay = workbenchOpen || paletteOpen || commandOpen || helpOpen || terminalOpen || perfOpen || hubOpen;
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
      const res = (0,_versions_js__WEBPACK_IMPORTED_MODULE_26__.saveVersion)(vm);
      setVersions(res.list);
      setStageTabId(res.version.id);
      setWorkbenchOpen(true);
      setWorkbenchTab('versions');
      showToast(res.duplicate ? '当前机器码已是最新版本' : `已保存机器码 · ${res.version.name}`, res.duplicate ? 'info' : 'ok');
    } catch (e) {
      showToast('保存机器码失败', 'warn');
    }
  };
  const handleRemoveVersion = id => {
    setVersions((0,_versions_js__WEBPACK_IMPORTED_MODULE_26__.removeVersion)(id));
    if (stageTabId === id) setStageTabId('live');
  };
  const handleExportHtml = async () => {
    showToast('正在生成单文件作品…');
    const res = await (0,_export_standalone_js__WEBPACK_IMPORTED_MODULE_13__.exportStandaloneHtml)(vm, '');
    if (res.ok) {
      showToast(`已导出 ${res.name}（${Math.round(res.size / 1024 / 1024 * 10) / 10} MB），双击即可游玩`, 'ok');
    } else {
      showToast(`导出失败：${res.error}`, 'warn');
    }
  };
  const commands = [{
    id: 'run',
    group: '运行',
    title: '运行项目',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('space'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('f5')],
    run: handleRun,
    allowInModeler: true
  }, {
    id: 'exporthtml',
    group: '版本控制',
    title: '导出单文件 HTML 作品（可分享）',
    run: () => handleExportHtml(),
    allowInInput: true
  }, {
    id: 'stop',
    group: '运行',
    title: '停止项目',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('f5', {
      shift: true
    }),
    run: handleStop,
    allowInModeler: true
  }, {
    id: 'add2d',
    group: '角色',
    title: '新建 2D 角色',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('2', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate2D
  }, {
    id: 'add3d',
    group: '角色',
    title: '新建 3D 角色（立方体）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('3', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate3D
  }, {
    id: 'addnode',
    group: '节点',
    title: '添加节点…（打开节点面板）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('a', {
      ctrl: true,
      shift: true
    }),
    run: () => {
      openWorkbench('canvas');
      setPaletteOpen(true);
    }
  }, {
    id: 'dupnode',
    group: '节点',
    title: '复制选中节点',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('d', {
      ctrl: true
    }),
    run: handleNodeDuplicate,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'delnode',
    group: '节点',
    title: '删除选中节点',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('delete'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('backspace')],
    run: handleNodeDelete,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left',
    group: '节点',
    title: '选中节点左移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('left'),
    run: () => nudgeNode(-1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right',
    group: '节点',
    title: '选中节点右移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('right'),
    run: () => nudgeNode(1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up',
    group: '节点',
    title: '选中节点上移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('up'),
    run: () => nudgeNode(0, 1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down',
    group: '节点',
    title: '选中节点下移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('down'),
    run: () => nudgeNode(0, -1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left-10',
    group: '节点',
    title: '选中节点左移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('left', {
      shift: true
    }),
    run: () => nudgeNode(-10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right-10',
    group: '节点',
    title: '选中节点右移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('right', {
      shift: true
    }),
    run: () => nudgeNode(10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up-10',
    group: '节点',
    title: '选中节点上移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('up', {
      shift: true
    }),
    run: () => nudgeNode(0, 10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down-10',
    group: '节点',
    title: '选中节点下移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('down', {
      shift: true
    }),
    run: () => nudgeNode(0, -10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'undo',
    group: '编辑',
    title: '撤销',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('z', {
      ctrl: true
    }),
    run: handleUndo
  }, {
    id: 'redo',
    group: '编辑',
    title: '重做',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('z', {
      ctrl: true,
      shift: true
    }), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('y', {
      ctrl: true
    })],
    run: handleRedo
  }, {
    id: 'deselect',
    group: '编辑',
    title: '取消选择 / 关闭浮层',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('esc'),
    run: () => {
      if (selectedNodeId) setSelectedNodeId(null);else if (workbenchOpen) setWorkbenchOpen(false);
    }
  }, {
    id: 'tab-code',
    group: '视图切换',
    title: '切换到积木标签',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('1', {
      ctrl: true
    }),
    run: () => switchMainTab(_reducers_editor_tab__WEBPACK_IMPORTED_MODULE_4__.BLOCKS_TAB_INDEX)
  }, {
    id: 'tab-costumes',
    group: '视图切换',
    title: '切换到造型标签',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('2', {
      ctrl: true
    }),
    run: () => switchMainTab(_reducers_editor_tab__WEBPACK_IMPORTED_MODULE_4__.COSTUMES_TAB_INDEX)
  }, {
    id: 'tab-sounds',
    group: '视图切换',
    title: '切换到声音标签',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('3', {
      ctrl: true
    }),
    run: () => switchMainTab(_reducers_editor_tab__WEBPACK_IMPORTED_MODULE_4__.SOUNDS_TAB_INDEX)
  }, {
    id: 'workbench',
    group: '视图切换',
    title: workbenchOpen ? '关闭工作台' : '打开工作台（2D 画布 / 3D 建模）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('b', {
      ctrl: true
    }),
    run: () => setWorkbenchOpen(open => !open)
  }, {
    id: 'wb-canvas',
    group: '视图切换',
    title: '工作台：2D 画布',
    run: () => openWorkbench('canvas')
  }, {
    id: 'wb-modeler',
    group: '视图切换',
    title: '工作台：3D 建模',
    run: () => openWorkbench('modeler')
  }, {
    id: 'wb-anim',
    group: '视图切换',
    title: '工作台：3D 动画时间轴',
    run: () => openWorkbench('anim')
  }, {
    id: 'wb-vcs',
    group: '视图切换',
    title: '工作台：版本控制',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('g', {
      ctrl: true,
      shift: true
    }),
    run: () => openWorkbench('vcs')
  }, {
    id: 'wb-versions',
    group: '视图切换',
    title: '工作台：版本舞台（机器码版本）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('5', {
      ctrl: true
    }),
    run: () => openWorkbench('versions')
  }, {
    id: 'machine',
    group: '版本控制',
    title: '保存机器码（新建版本标签页）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('m', {
      ctrl: true,
      shift: true
    }),
    run: handleSaveMachine,
    allowInInput: true
  }, {
    id: 'wb-store',
    group: '视图切换',
    title: '工作台：扩展与资源',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('6', {
      ctrl: true
    }),
    run: () => openWorkbench('store')
  }, {
    id: 'save',
    group: '版本控制',
    title: '保存版本并提交（Git）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('s', {
      ctrl: true
    }),
    run: handleQuickSave,
    allowInInput: true
  }, {
    id: 'palette',
    group: '全局',
    title: '打开命令面板',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('k', {
      ctrl: true
    }),
    run: () => setCommandOpen(true),
    allowInInput: true
  }, {
    id: 'help',
    group: '全局',
    title: '键盘快捷键速查',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('f1'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('?', {
      shift: true
    })],
    run: () => setHelpOpen(true),
    allowInInput: true
  }, {
    id: 'terminal',
    group: '全局',
    title: terminalOpen ? '关闭终端' : '打开终端（后端命令）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('f2'),
    run: () => setTerminalOpen(open => !open),
    allowInInput: true
  }, {
    id: 'perf',
    group: '全局',
    title: '设置中心（帧率 / 画质 / 编辑器）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('p', {
      ctrl: true,
      shift: true
    }),
    run: () => setPerfOpen(true),
    allowInInput: true
  }, {
    id: 'hub',
    group: '全局',
    title: '扩展中心（内置扩展合集）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.combo)('e', {
      ctrl: true
    }),
    run: () => setHubOpen(true),
    allowInInput: true
  }, {
    id: 'mode',
    group: '全局',
    title: '切换界面模式（返回选择页）',
    run: leaveMode
  }];
  (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_19__.useShortcuts)(commands);
  const renderWorkbench = () => {
    if (workbenchTab === 'canvas') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbScene
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockHeader
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockTitle
      }, "场景树")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].sceneTreeScroll
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.SceneTree, {
        selectedNodeId: selectedNodeId,
        vm: vm,
        onAddNode: handleAddNode,
        onCreated2D: () => setWorkbenchTab('canvas'),
        onCreated3D: () => setWorkbenchTab('modeler'),
        onRemoveNode: id => {
          if (id === selectedNodeId) setSelectedNodeId(null);
          commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_8__.getNodes)(vm).filter(node => node.id !== id));
        },
        onRemoveTarget: deleteTargetById,
        onSelectNode: setSelectedNodeId
      }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.Canvas2D, {
        selectedNodeId: selectedNodeId,
        vm: vm,
        onAfterDrag: () => window.dispatchEvent(new Event('resize')),
        onCreateNode: handleAddNode,
        onMoveNode: handleNodeMove,
        onSelectNode: setSelectedNodeId
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbInspector
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockHeader
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockTitle
      }, "检查器"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockSpacer
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].inspectorScroll
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.Inspector, {
        node: selectedNode,
        vm: vm,
        nodes: nodes,
        sprites: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.getTargets)(vm).filter(target => !target.isStage).map(target => ({
          id: target.id,
          name: target.getName()
        })),
        onNodeChange: handleNodeChange,
        onNodeDelete: handleNodeDelete,
        onNodeDuplicate: handleNodeDuplicate,
        onSelectNode: setSelectedNodeId
      }))));
    }
    if (workbenchTab === 'modeler') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, editingIs3D ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].modelerHost
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_modeler_modeler_jsx__WEBPACK_IMPORTED_MODULE_5__["default"], {
        key: editing.id,
        targetId: editing.id,
        vm: vm
      })) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.Modeler3DLanding, {
        vm: vm
      })));
    }
    if (workbenchTab === 'anim') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_15__["default"], {
        targetId: editing ? editing.id : '',
        vm: vm
      })));
    }
    if (workbenchTab === 'versions') {
      const current = stageTabId === 'live' ? null : versions.find(item => item.id === stageTabId) || versions[versions.length - 1] || null;
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].stageArea
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].stageTabsRow
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTab, stageTabId === 'live' && _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTabActive),
        title: "当前代码的实时舞台",
        type: "button",
        onClick: () => setStageTabId('live')
      }, "当前版本"), versions.map(version => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTab, stageTabId === version.id && _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTabActive),
        key: version.id,
        title: `${version.name} · ${version.time} 保存`,
        type: "button",
        onClick: () => setStageTabId(version.id)
      }, version.name)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTabSpacer
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].subTabAdd,
        title: "把当前代码保存成机器码版本",
        type: "button",
        onClick: handleSaveMachine
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
        name: "extensions"
      }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].stageFullView
      }, current ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_version_stage_jsx__WEBPACK_IMPORTED_MODULE_23__["default"], {
        active: true,
        key: current.id,
        onRemove: handleRemoveVersion,
        project: current.json,
        version: current
      }) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.StageView, {
        hud: true,
        mode: "fill",
        vm: vm
      })))));
    }
    if (workbenchTab === 'ztodo') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_24__["default"], {
        vm: vm
      })));
    }
    if (workbenchTab === 'sonar') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_25__["default"], {
        vm: vm
      })));
    }
    if (workbenchTab === 'vcs') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_10__["default"], {
        vm: vm,
        onAskSonar: () => {
          setWorkbenchOpen(true);
          setWorkbenchTab('sonar');
        }
      })));
    }
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBody
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbMain
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.StorePanel, {
      vm: vm,
      onOpenLibrary: () => {
        setWorkbenchOpen(false);
        if (onExtensionButtonClick) onExtensionButtonClick();
      }
    })));
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twShell
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twTopbar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twBrand
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_title_bar_jsx__WEBPACK_IMPORTED_MODULE_22__.BrandCube, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twBrandCube
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twBrandName
  }, "FloorWarp")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].titleDivider
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].godotTopSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twTopActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.SiteLinks, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].switchModeBtn
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_21__["default"], null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_window_controls_jsx__WEBPACK_IMPORTED_MODULE_27__["default"], null))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twTabTools
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn, workbenchOpen && _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtnActive),
    title: "工作台：2D 画布 / 3D 建模 / 文件项目管理 / 扩展（Ctrl+B）",
    type: "button",
    onClick: () => setWorkbenchOpen(open => !open)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "extensions"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "命令面板（Ctrl+K）",
    type: "button",
    onClick: () => setCommandOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "command"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "键盘快捷键速查（F1）",
    type: "button",
    onClick: () => setHelpOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "help"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "设置中心（Ctrl+Shift+P）",
    type: "button",
    onClick: () => setPerfOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "settings"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "扩展中心（Ctrl+E）",
    type: "button",
    onClick: () => setHubOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "extensions"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "终端（F2）",
    type: "button",
    onClick: () => setTerminalOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "terminal"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].shellToolBtn,
    title: "返回模式选择",
    type: "button",
    onClick: leaveMode
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_11__["default"], {
    name: "switch"
  })))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].twContent
  }, children), workbenchOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbBackdrop,
    onPointerDown: () => setWorkbenchOpen(false)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbPanel,
    onPointerDown: event => event.stopPropagation()
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbTitle
  }, "工作台"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbTabs,
    role: "tablist"
  }, WORKBENCH_TABS.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: item.id,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbTab, workbenchTab === item.id && _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbTabActive),
    role: "tab",
    type: "button",
    "aria-selected": workbenchTab === item.id,
    onClick: () => setWorkbenchTab(item.id)
  }, item.label))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].dockSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].tabActionBtn,
    disabled: !historyRef.current.canUndo,
    title: "撤销（Ctrl+Z）",
    type: "button",
    onClick: handleUndo
  }, "↶"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].tabActionBtn,
    disabled: !historyRef.current.canRedo,
    title: "重做（Ctrl+Shift+Z）",
    type: "button",
    onClick: handleRedo
  }, "↷"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbClose,
    title: "关闭工作台（Esc）",
    type: "button",
    onClick: () => setWorkbenchOpen(false)
  }, "✕")), renderWorkbench(), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_29__["default"].wbFooter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, editingName), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "节点 ", nodes.length, " 个")))) : null, paletteOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_28__.NodePalette, {
    onClose: () => setPaletteOpen(false),
    onPick: kind => {
      setPaletteOpen(false);
      handleAddNode(kind);
    }
  }) : null, commandOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_17__.CommandPalette, {
    commands: commands,
    onClose: () => setCommandOpen(false)
  }) : null, helpOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_17__.ShortcutHelp, {
    commands: commands,
    onClose: () => setHelpOpen(false)
  }) : null, terminalOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_terminal_jsx__WEBPACK_IMPORTED_MODULE_20__["default"], {
    onClose: () => setTerminalOpen(false)
  }) : null, perfOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_performance_jsx__WEBPACK_IMPORTED_MODULE_18__["default"], {
    vm: vm,
    onClose: () => setPerfOpen(false)
  }) : null, hubOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_extension_hub_jsx__WEBPACK_IMPORTED_MODULE_16__["default"], {
    vm: vm,
    onClose: () => setHubOpen(false)
  }) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_17__.Toast, {
    toast: toast
  }));
};
TurboShell.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired,
  onExtensionButtonClick: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  onActivateTab: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  onSwitchMode: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  children: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().node)
};
TurboShell.defaultProps = {
  onSwitchMode: () => {}
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (TurboShell);

/***/ }

}]);
//# sourceMappingURL=src_floorwarp_shell_turbo-shell_jsx.js.map