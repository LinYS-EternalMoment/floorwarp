"use strict";
(Array.isArray(self["webpackChunkfloorwarp_gui"]) ? self["webpackChunkfloorwarp_gui"] : (self["webpackChunkfloorwarp_gui"] = [])).push([["src_floorwarp_shell_godot-shell_jsx"],{

/***/ "./src/floorwarp/shell/context-menu.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/context-menu.jsx ***!
  \**********************************************/
(__unused_webpack_module, __webpack_exports__, __webpack_require__) {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   ContextMenu: () => (/* binding */ ContextMenu),
/* harmony export */   PromptDialog: () => (/* binding */ PromptDialog),
/* harmony export */   useContextMenu: () => (/* binding */ useContextMenu)
/* harmony export */ });
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! classnames */ "./node_modules/classnames/index.js");
/* harmony import */ var classnames__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(classnames__WEBPACK_IMPORTED_MODULE_0__);
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! prop-types */ "./node_modules/prop-types/index.js");
/* harmony import */ var prop_types__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(prop_types__WEBPACK_IMPORTED_MODULE_1__);
/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ "./node_modules/react/index.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");





/**
 * 右键菜单：视觉沿用 TurboWarp / Scratch 原生右键菜单（深色圆角、悬停高亮、分组分隔线）。
 * 用法：const menu = useContextMenu(); onContextMenu={e => menu.open(e, items)}。
 */

const normalize = items => (items || []).filter(Boolean);
const ContextMenu = ({
  x,
  y,
  items,
  onClose
}) => {
  const ref = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  const [pos, setPos] = react__WEBPACK_IMPORTED_MODULE_2__.useState({
    left: x,
    top: y,
    ready: false
  });
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const rect = node.getBoundingClientRect();
    const margin = 6;
    const left = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin));
    const top = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin));
    setPos({
      left,
      top,
      ready: true
    });
    return undefined;
  }, [x, y, items]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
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
  }, [onClose]);
  const list = normalize(items);
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxMenu,
    ref: ref,
    role: "menu",
    style: {
      left: pos.left,
      top: pos.top,
      visibility: pos.ready ? 'visible' : 'hidden'
    },
    onContextMenu: event => event.preventDefault()
  }, list.map((item, index) => {
    if (item.separator) {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxSeparator,
        key: `sep-${index}`
      });
    }
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxItem, item.danger && _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxItemDanger, item.disabled && _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxItemDisabled),
      disabled: Boolean(item.disabled),
      key: item.id || `${item.label}-${index}`,
      role: "menuitem",
      title: item.title || '',
      type: "button",
      onClick: () => {
        if (item.disabled) return;
        onClose();
        if (item.onClick) item.onClick();
      }
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxCheck
    }, item.checked ? '✓' : ''), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxLabel
    }, item.label), item.hint ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].ctxHint
    }, item.hint) : null);
  }));
};
ContextMenu.propTypes = {
  x: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().number).isRequired,
  y: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().number).isRequired,
  items: prop_types__WEBPACK_IMPORTED_MODULE_1___default().arrayOf((prop_types__WEBPACK_IMPORTED_MODULE_1___default().object)),
  onClose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
ContextMenu.defaultProps = {
  items: []
};
const useContextMenu = () => {
  const [menu, setMenu] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const close = react__WEBPACK_IMPORTED_MODULE_2__.useCallback(() => setMenu(null), []);
  const open = react__WEBPACK_IMPORTED_MODULE_2__.useCallback((event, items) => {
    const list = normalize(items);
    if (!list.length) return;
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const x = event && Number.isFinite(event.clientX) ? event.clientX : Math.round(window.innerWidth / 2);
    const y = event && Number.isFinite(event.clientY) ? event.clientY : Math.round(window.innerHeight / 3);
    setMenu({
      x,
      y,
      items: list
    });
  }, []);
  const openAt = react__WEBPACK_IMPORTED_MODULE_2__.useCallback((x, y, items) => {
    const list = normalize(items);
    if (!list.length) return;
    setMenu({
      x,
      y,
      items: list
    });
  }, []);
  const node = menu ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(ContextMenu, {
    items: menu.items,
    x: menu.x,
    y: menu.y,
    onClose: close
  }) : null;
  return {
    menu,
    open,
    openAt,
    close,
    node
  };
};

/** 简易输入弹窗：重命名项目 / 角色 / 节点 / 机器码版本时用，Electron 里没有原生 prompt */
const PromptDialog = ({
  title,
  label,
  value,
  placeholder,
  onCancel,
  onConfirm
}) => {
  const [text, setText] = react__WEBPACK_IMPORTED_MODULE_2__.useState(value || '');
  const inputRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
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
    const next = String(inputRef.current && inputRef.current.value || text).trim();
    if (!next) return;
    onConfirm(next);
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptBackdrop,
    onMouseDown: event => {
      if (event.target === event.currentTarget) onCancel();
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptBox,
    onKeyDown: event => {
      if (event.key === 'Escape') onCancel();
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptTitle
  }, title), label ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptLabel
  }, label) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("input", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptInput,
    placeholder: placeholder || '',
    ref: inputRef,
    value: text,
    onChange: event => setText(event.target.value),
    onKeyDown: event => {
      if (event.key === 'Enter') submit();
    }
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptBtn,
    type: "button",
    onClick: onCancel
  }, "取消"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_3__["default"].promptBtnPrimary,
    type: "button",
    onClick: submit
  }, "确定"))));
};
PromptDialog.propTypes = {
  title: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  label: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  value: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  placeholder: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  onCancel: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired,
  onConfirm: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};

/***/ },

/***/ "./src/floorwarp/shell/godot-shell.jsx"
/*!*********************************************!*\
  !*** ./src/floorwarp/shell/godot-shell.jsx ***!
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
/* harmony import */ var _containers_blocks_jsx__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../containers/blocks.jsx */ "./src/containers/blocks.jsx");
/* harmony import */ var _reducers_editor_tab__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../reducers/editor-tab */ "./src/reducers/editor-tab.js");
/* harmony import */ var _lib_themes__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../../lib/themes */ "./src/lib/themes/index.js");
/* harmony import */ var _modeler_modeler_jsx__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../modeler/modeler.jsx */ "./src/floorwarp/modeler/modeler.jsx");
/* harmony import */ var _model_js__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../model.js */ "./src/floorwarp/model.js");
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _nodes_js__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ../nodes.js */ "./src/floorwarp/nodes.js");
/* harmony import */ var _update_panel_jsx__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./update-panel.jsx */ "./src/floorwarp/shell/update-panel.jsx");
/* harmony import */ var _file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./file-project-panel.jsx */ "./src/floorwarp/shell/file-project-panel.jsx");
/* harmony import */ var _topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./topbar-icons.jsx */ "./src/floorwarp/shell/topbar-icons.jsx");
/* harmony import */ var _git_panel_jsx__WEBPACK_IMPORTED_MODULE_15__ = __webpack_require__(/*! ./git-panel.jsx */ "./src/floorwarp/shell/git-panel.jsx");
/* harmony import */ var _export_standalone_js__WEBPACK_IMPORTED_MODULE_16__ = __webpack_require__(/*! ../export-standalone.js */ "./src/floorwarp/export-standalone.js");
/* harmony import */ var _context_menu_jsx__WEBPACK_IMPORTED_MODULE_17__ = __webpack_require__(/*! ./context-menu.jsx */ "./src/floorwarp/shell/context-menu.jsx");
/* harmony import */ var _history_js__WEBPACK_IMPORTED_MODULE_18__ = __webpack_require__(/*! ./history.js */ "./src/floorwarp/shell/history.js");
/* harmony import */ var _extension_hub_jsx__WEBPACK_IMPORTED_MODULE_19__ = __webpack_require__(/*! ./extension-hub.jsx */ "./src/floorwarp/shell/extension-hub.jsx");
/* harmony import */ var _animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_20__ = __webpack_require__(/*! ./animation-timeline.jsx */ "./src/floorwarp/shell/animation-timeline.jsx");
/* harmony import */ var _settings_js__WEBPACK_IMPORTED_MODULE_21__ = __webpack_require__(/*! ./settings.js */ "./src/floorwarp/shell/settings.js");
/* harmony import */ var _overlays_jsx__WEBPACK_IMPORTED_MODULE_22__ = __webpack_require__(/*! ./overlays.jsx */ "./src/floorwarp/shell/overlays.jsx");
/* harmony import */ var _performance_jsx__WEBPACK_IMPORTED_MODULE_23__ = __webpack_require__(/*! ./performance.jsx */ "./src/floorwarp/shell/performance.jsx");
/* harmony import */ var _shortcuts_js__WEBPACK_IMPORTED_MODULE_24__ = __webpack_require__(/*! ./shortcuts.js */ "./src/floorwarp/shell/shortcuts.js");
/* harmony import */ var _terminal_jsx__WEBPACK_IMPORTED_MODULE_25__ = __webpack_require__(/*! ./terminal.jsx */ "./src/floorwarp/shell/terminal.jsx");
/* harmony import */ var _theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_26__ = __webpack_require__(/*! ./theme-toggle.jsx */ "./src/floorwarp/shell/theme-toggle.jsx");
/* harmony import */ var _version_stage_jsx__WEBPACK_IMPORTED_MODULE_27__ = __webpack_require__(/*! ./version-stage.jsx */ "./src/floorwarp/shell/version-stage.jsx");
/* harmony import */ var _ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_28__ = __webpack_require__(/*! ../ztodo/ztodo.jsx */ "./src/floorwarp/ztodo/ztodo.jsx");
/* harmony import */ var _sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_29__ = __webpack_require__(/*! ../sonar/sonar.jsx */ "./src/floorwarp/sonar/sonar.jsx");
/* harmony import */ var _versions_js__WEBPACK_IMPORTED_MODULE_30__ = __webpack_require__(/*! ./versions.js */ "./src/floorwarp/shell/versions.js");
/* harmony import */ var _window_controls_jsx__WEBPACK_IMPORTED_MODULE_31__ = __webpack_require__(/*! ./window-controls.jsx */ "./src/floorwarp/shell/window-controls.jsx");
/* harmony import */ var _shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__ = __webpack_require__(/*! ./shell-common.jsx */ "./src/floorwarp/shell/shell-common.jsx");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_33__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");


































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
const TABS = [{
  id: '2d',
  label: '2D'
}, {
  id: '3d',
  label: '3D'
}, {
  id: 'anim',
  label: '动画'
}, {
  id: 'code',
  label: '代码'
}, {
  id: 'ztodo',
  label: '转码'
}, {
  id: 'sonar',
  label: 'Sonar'
}, {
  id: 'git',
  label: '文件项目管理'
}, {
  id: 'stage',
  label: '舞台'
}, {
  id: 'store',
  label: '扩展'
}];
const TabIcon = ({
  id
}) => {
  const common = {
    width: 16,
    height: 16,
    viewBox: '0 0 20 20',
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabIcon
  };
  switch (id) {
    case '2d':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
        fill: "none",
        height: "12",
        rx: "2",
        stroke: "currentColor",
        strokeWidth: "1.6",
        width: "15",
        x: "2.5",
        y: "4"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
        fill: "currentColor",
        height: "3.4",
        rx: "1",
        width: "3.4",
        x: "5.2",
        y: "7"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "12.6",
        cy: "8.7",
        fill: "currentColor",
        r: "1.9"
      }));
    case '3d':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2 17 6v8l-7 4-7-4V6z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.6"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2v8m0 0 7-4m-7 4-7-4m7 4v8",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.4"
      }));
    case 'code':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M7 5 2.5 10 7 15M13 5l4.5 5L13 15",
        fill: "none",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "1.7"
      }));
    case 'anim':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2.6 17.4 10 10 17.4 2.6 10z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.6"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 6.6 13.4 10 10 13.4 6.6 10z",
        fill: "currentColor"
      }));
    case 'stage':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "10",
        cy: "10",
        fill: "none",
        r: "7.2",
        stroke: "currentColor",
        strokeWidth: "1.6"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M8.2 6.8v6.4l5.2-3.2z",
        fill: "currentColor"
      }));
    case 'git':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "6.2",
        cy: "4.6",
        fill: "none",
        r: "2",
        stroke: "currentColor",
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "6.2",
        cy: "15.4",
        fill: "none",
        r: "2",
        stroke: "currentColor",
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "14",
        cy: "9.8",
        fill: "none",
        r: "2",
        stroke: "currentColor",
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M6.2 6.6v6.8M6.2 9.4c0 2 7.8-1.4 7.8 1.2",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.5"
      }));
    case 'ztodo':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M7.6 4.8 4 10l3.6 5.2M12.4 4.8 16 10l-3.6 5.2",
        fill: "none",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "1.7"
      }));
    case 'sonar':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M6.4 3.6h7.4a1.5 1.5 0 0 1 0 3h-4.9v2.3h4a1.5 1.5 0 0 1 0 3h-4v4.7a1.5 1.5 0 0 1-3 0V5.2a1.6 1.6 0 0 1 .5-1.6z",
        fill: "currentColor"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "15.2",
        cy: "15.4",
        fill: "currentColor",
        r: "2.2"
      }));
    default:
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M3.5 6.5h13l-1 9.5h-11z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.6"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M7 8.5V5.5a3 3 0 0 1 6 0v3",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.6"
      }));
  }
};
TabIcon.propTypes = {
  id: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string).isRequired
};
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
  const initialLayout = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(readLayout, []);
  const [tab, setTab] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => TABS.some(item => item.id === initialLayout.tab) ? initialLayout.tab : '2d');
  const [selectedNodeId, setSelectedNodeId] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [bottomHeight, setBottomHeight] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => Number.isFinite(initialLayout.bottomHeight) ? initialLayout.bottomHeight : 280);
  const [rightWidth, setRightWidth] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => Number.isFinite(initialLayout.rightWidth) ? initialLayout.rightWidth : 352);
  const [running, setRunning] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  // 默认不把代码区压在 2D/3D 下面：需要同屏时从标签右键菜单里打开
  const [bottomOpen, setBottomOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(initialLayout.bottomOpen === true);
  const [splitView, setSplitView] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [paletteOpen, setPaletteOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [commandOpen, setCommandOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [helpOpen, setHelpOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [terminalOpen, setTerminalOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [perfOpen, setPerfOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [hubOpen, setHubOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [toast, setToast] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [focusCategory, setFocusCategory] = react__WEBPACK_IMPORTED_MODULE_2__.useState({
    id: '',
    nonce: 0
  });
  const [paletteParentId, setPaletteParentId] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [openCodeTabs, setOpenCodeTabs] = react__WEBPACK_IMPORTED_MODULE_2__.useState([]);
  const [versions, setVersions] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => (0,_versions_js__WEBPACK_IMPORTED_MODULE_30__.loadVersions)());
  const [stageTabId, setStageTabId] = react__WEBPACK_IMPORTED_MODULE_2__.useState('live');
  const [renameState, setRenameState] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  // 网格吸附：8px 一格，和 Godot 默认的吸附步长接近
  const [snap, setSnap] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('fw.editor.snap') === '1');
  const [showGrid, setShowGrid] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('fw.editor.grid') === '1');
  const snapStep = 8;
  const ctxMenu = (0,_context_menu_jsx__WEBPACK_IMPORTED_MODULE_17__.useContextMenu)();
  // 先收起所有浮层再切模式，避免浮层和主界面一起卸载时浏览器报 removeChild 错误
  const leaveMode = () => {
    const hadOverlay = paletteOpen || commandOpen || helpOpen || terminalOpen || perfOpen || hubOpen || Boolean(ctxMenu.menu) || Boolean(renameState);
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
  const resizeRaf = react__WEBPACK_IMPORTED_MODULE_2__.useRef(0);
  const lastCanvasTab = react__WEBPACK_IMPORTED_MODULE_2__.useRef('2d');
  const historyRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  if (!historyRef.current) historyRef.current = (0,_history_js__WEBPACK_IMPORTED_MODULE_18__.createHistory)();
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
          tab,
          bottomOpen,
          bottomHeight,
          rightWidth
        }));
      } catch (e) {
        // 隐私模式等场景下写入失败时忽略即可
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [tab, bottomOpen, bottomHeight, rightWidth]);
  (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.useVmEvents)(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (onActivateTab) onActivateTab(_reducers_editor_tab__WEBPACK_IMPORTED_MODULE_5__.BLOCKS_TAB_INDEX);
  }, [onActivateTab]);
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
  const triggerResize = () => {
    if (resizeRaf.current) return;
    resizeRaf.current = window.requestAnimationFrame(() => {
      resizeRaf.current = 0;
      window.dispatchEvent(new Event('resize'));
    });
  };
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 60);
    return () => clearTimeout(timer);
  }, [tab, bottomHeight, rightWidth, bottomOpen]);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (tab === '2d' || tab === '3d') lastCanvasTab.current = tab;
  }, [tab]);
  const editing = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getEditingTarget)(vm);
  const editingIs3D = Boolean(editing && (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.is3DTarget)(editing));
  // 3D 建模时模型器自带属性侧栏，外壳的舞台/检查器栏让位，避免双栏挤压
  const modeling3D = tab === '3d' && editingIs3D;
  const editingName = editing ? editing.isStage ? '舞台' : editing.getName() : '—';
  const editingId = editing && !editing.isStage ? editing.id : '';
  const nodes = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);

  // 代码区像 VS Code 一样：打开过的角色各自留一个标签，关掉只是收起，不动角色
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!editingId) return;
    setOpenCodeTabs(list => list.includes(editingId) ? list : [...list, editingId].slice(-12));
  }, [editingId]);
  const selectedNode = selectedNodeId ? nodes.find(node => node.id === selectedNodeId) || null : null;
  const commitNodes = (next, options = {}) => {
    historyRef.current.record((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm), options.coalesceKey);
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.saveNodes)(vm, next, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.notify)(vm);
    setHistoryTick(tick => tick + 1);
  };
  const applySnapshot = (snapshot, label) => {
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.saveNodes)(vm, snapshot, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.notify)(vm);
    setHistoryTick(tick => tick + 1);
    if (selectedNodeId && !snapshot.some(node => node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    showToast(label);
  };
  const handleUndo = () => {
    const snapshot = historyRef.current.undo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可撤销的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已撤销');
  };
  const handleRedo = () => {
    const snapshot = historyRef.current.redo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可重做的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已重做');
  };
  const handleAddNode = (kind, at, parentId) => {
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    const spriteWorld = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getSpriteWorldMap)(vm);
    const parentNode = parentId ? current.find(node => node.id === parentId) : null;
    const parent = parentId || null;
    const spot = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.nextNodePosition)(current, parent);
    const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.createNode)(kind, {
      index: current.length,
      parent
    });
    // 父节点可能是节点，也可能是角色：世界坐标要算上父节点的位置
    const parentWorld = parentNode ? (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodeWorld)(current, parentNode, spriteWorld) : parent ? spriteWorld.get(parent) || {
      x: 0,
      y: 0
    } : {
      x: 0,
      y: 0
    };
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
      node.x = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(at.x - parentWorld.x);
      node.y = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(at.y - parentWorld.y);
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
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    const next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.reparentNode)(current, id, parentId, (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getSpriteWorldMap)(vm));
    const node = next.find(item => item.id === id);
    if (!node) return;
    commitNodes(next);
    setSelectedNodeId(id);
    const parentTarget = parentId ? next.find(item => item.id === parentId) : null;
    const parentName = parentTarget ? parentTarget.name : (() => {
      const sprite = parentId ? (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).find(target => target.id === parentId) : null;
      return sprite ? sprite.getName() : '';
    })();
    showToast(parentName ? `已挂到 ${parentName} 下` : '已挂回舞台根节点', 'ok');
  };
  const handleNodeChange = patch => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm).map(node => node.id === selectedNodeId ? {
      ...node,
      ...patch
    } : node), {
      coalesceKey: `${selectedNodeId}:${Object.keys(patch).join(',')}`
    });
  };
  const handleNodeMove = (id, x, y) => {
    const sx = snap ? Math.round(x / snapStep) * snapStep : x;
    const sy = snap ? Math.round(y / snapStep) * snapStep : y;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm).map(node => node.id === id ? {
      ...node,
      x: sx,
      y: sy
    } : node));
  };
  const handleNodeDelete = () => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm), selectedNodeId));
    setSelectedNodeId(null);
    showToast('已删除节点及其子节点，可按 Ctrl+Z 撤销');
  };
  const handleNodeDuplicate = () => {
    if (!selectedNodeId) return;
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    const source = current.find(node => node.id === selectedNodeId);
    if (!source) return;
    const copy = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.createNode)(source.kind, {
      index: current.length
    });
    Object.assign(copy, {
      ...source,
      id: copy.id,
      name: `${source.name} 副本`,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(source.x + 16),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(source.y - 16)
    });
    commitNodes([...current, copy]);
    setSelectedNodeId(copy.id);
    showToast('已复制节点', 'ok');
  };
  // 方向键微调：一次按键 1 像素，按住 Shift 为 10 像素；连续按键合并成一条历史
  const nudgeNode = (dx, dy) => {
    if (!selectedNodeId) return;
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    const node = current.find(item => item.id === selectedNodeId);
    if (!node) return;
    commitNodes(current.map(item => item.id === node.id ? {
      ...item,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(item.x + dx),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(item.y + dy)
    } : item), {
      coalesceKey: `nudge:${node.id}`
    });
  };
  const handleQuickSave = async () => {
    if (!(0,_desktop_js__WEBPACK_IMPORTED_MODULE_9__.isDesktop)()) {
      setTab('git');
      showToast('版本控制需要桌面版（FloorWarp.exe）', 'warn');
      return;
    }
    showToast('正在保存版本…');
    try {
      const res = await (0,_git_panel_jsx__WEBPACK_IMPORTED_MODULE_15__.commitProject)(vm, '');
      if (!res || res.ok === false) {
        showToast(res && res.message || '提交失败', 'warn');
        return;
      }
      showToast(res.message || '已提交新版本', res.skipped ? 'info' : 'ok');
    } catch (e) {
      showToast(e.message || '提交失败', 'warn');
    }
  };
  const handleExportHtml = async () => {
    showToast('正在生成单文件作品…');
    const projectName = vm && vm.runtime && vm.runtime.projectName || '';
    const res = await (0,_export_standalone_js__WEBPACK_IMPORTED_MODULE_16__.exportStandaloneHtml)(vm, projectName);
    if (res.ok) {
      showToast(`已导出 ${res.name}（${Math.round(res.size / 1024 / 1024 * 10) / 10} MB），双击即可游玩`, 'ok');
    } else {
      showToast(`导出失败：${res.error}`, 'warn');
    }
  };
  const handleCreate2D = () => {
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.create2DSprite)(vm).then(() => showToast('已新建 2D 角色', 'ok')).catch(() => {});
  };
  const handleCreate3D = () => {
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.create3DSpriteOfShape)(vm, 'cube').then(() => {
      setTab('3d');
      showToast('已新建 3D 角色', 'ok');
    }).catch(() => {});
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
  const commands = [{
    id: 'run',
    group: '运行',
    title: '运行项目',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('space'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('f5')],
    run: handleRun,
    allowInModeler: true
  }, {
    id: 'stop',
    group: '运行',
    title: '停止项目',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('f5', {
      shift: true
    }),
    run: handleStop,
    allowInModeler: true
  }, {
    id: 'add2d',
    group: '角色',
    title: '新建 2D 角色',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('2', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate2D
  }, {
    id: 'add3d',
    group: '角色',
    title: '新建 3D 角色（立方体）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('3', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate3D
  }, {
    id: 'addnode',
    group: '节点',
    title: '添加节点…（打开节点面板）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('a', {
      ctrl: true,
      shift: true
    }),
    run: () => setPaletteOpen(true)
  }, {
    id: 'dupnode',
    group: '节点',
    title: '复制选中节点',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('d', {
      ctrl: true
    }),
    run: handleNodeDuplicate,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'delnode',
    group: '节点',
    title: '删除选中节点',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('delete'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('backspace')],
    run: handleNodeDelete,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left',
    group: '节点',
    title: '选中节点左移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('left'),
    run: () => nudgeNode(-1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right',
    group: '节点',
    title: '选中节点右移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('right'),
    run: () => nudgeNode(1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up',
    group: '节点',
    title: '选中节点上移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('up'),
    run: () => nudgeNode(0, 1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down',
    group: '节点',
    title: '选中节点下移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('down'),
    run: () => nudgeNode(0, -1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left-10',
    group: '节点',
    title: '选中节点左移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('left', {
      shift: true
    }),
    run: () => nudgeNode(-10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right-10',
    group: '节点',
    title: '选中节点右移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('right', {
      shift: true
    }),
    run: () => nudgeNode(10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up-10',
    group: '节点',
    title: '选中节点上移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('up', {
      shift: true
    }),
    run: () => nudgeNode(0, 10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down-10',
    group: '节点',
    title: '选中节点下移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('down', {
      shift: true
    }),
    run: () => nudgeNode(0, -10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'undo',
    group: '编辑',
    title: '撤销',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('z', {
      ctrl: true
    }),
    run: handleUndo
  }, {
    id: 'redo',
    group: '编辑',
    title: '重做',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('z', {
      ctrl: true,
      shift: true
    }), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('y', {
      ctrl: true
    })],
    run: handleRedo
  }, {
    id: 'deselect',
    group: '编辑',
    title: '取消选择 / 退出放大舞台',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('esc'),
    run: () => {
      if (tab === 'stage') {
        setTab(lastCanvasTab.current || '2d');
        return;
      }
      setSelectedNodeId(null);
    }
  }, {
    id: 'tab2d',
    group: '视图切换',
    title: '切换到 2D 工作区',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('1', {
      ctrl: true
    }),
    run: () => setTab('2d')
  }, {
    id: 'tab3d',
    group: '视图切换',
    title: '切换到 3D 工作区',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('2', {
      ctrl: true
    }),
    run: () => setTab('3d')
  }, {
    id: 'tabcode',
    group: '视图切换',
    title: '切换到代码工作区',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('3', {
      ctrl: true
    }),
    run: () => {
      setBottomOpen(true);
      setTab('code');
    }
  }, {
    id: 'tabgit',
    group: '视图切换',
    title: '切换到版本控制',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('4', {
      ctrl: true
    }),
    run: () => setTab('git')
  }, {
    id: 'tabstage',
    group: '视图切换',
    title: '切换到舞台',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('5', {
      ctrl: true
    }),
    run: () => setTab('stage')
  }, {
    id: 'tabstore',
    group: '视图切换',
    title: '切换到扩展与资源',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('6', {
      ctrl: true
    }),
    run: () => setTab('store')
  }, {
    id: 'tabanim',
    group: '视图切换',
    title: '切换到动画时间轴',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('7', {
      ctrl: true
    }),
    run: () => setTab('anim')
  }, {
    id: 'tabnext',
    group: '视图切换',
    title: '切换到下一个工作区',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('tab', {
      ctrl: true
    }),
    run: cycleTab
  }, {
    id: 'dock',
    group: '视图切换',
    title: bottomOpen ? '关闭代码区' : '打开代码区',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('j', {
      ctrl: true
    }), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('`', {
      ctrl: true
    })],
    run: () => {
      if (bottomOpen && tab === 'code') setTab(lastCanvasTab.current || '2d');
      if (!bottomOpen) setSplitView(true);
      setBottomOpen(!bottomOpen);
    }
  }, {
    id: 'machine',
    group: '运行',
    title: '保存机器码（新建舞台版本标签）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('m', {
      ctrl: true,
      shift: true
    }),
    run: () => handleSaveMachine(),
    allowInInput: true
  }, {
    id: 'save',
    group: '版本控制',
    title: '保存版本并提交（Git）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('s', {
      ctrl: true
    }),
    run: handleQuickSave,
    allowInInput: true
  }, {
    id: 'git',
    group: '版本控制',
    title: '打开版本控制面板',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('g', {
      ctrl: true,
      shift: true
    }),
    run: () => setTab('git')
  }, {
    id: 'exporthtml',
    group: '版本控制',
    title: '导出单文件 HTML 作品（可分享）',
    run: () => handleExportHtml(),
    allowInInput: true
  }, {
    id: 'palette',
    group: '全局',
    title: '打开命令面板',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('k', {
      ctrl: true
    }),
    run: () => setCommandOpen(true),
    allowInInput: true
  }, {
    id: 'help',
    group: '全局',
    title: '键盘快捷键速查',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('f1'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('?', {
      shift: true
    })],
    run: () => setHelpOpen(true),
    allowInInput: true
  }, {
    id: 'terminal',
    group: '全局',
    title: terminalOpen ? '关闭终端' : '打开终端（后端命令）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('f2'),
    run: () => setTerminalOpen(open => !open),
    allowInInput: true
  }, {
    id: 'perf',
    group: '全局',
    title: '设置中心（帧率 / 画质 / 编辑器）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('p', {
      ctrl: true,
      shift: true
    }),
    run: () => setPerfOpen(true),
    allowInInput: true
  }, {
    id: 'hub',
    group: '全局',
    title: '扩展中心（内置扩展合集）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.combo)('e', {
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
  (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_24__.useShortcuts)(commands);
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
    if (bottomOpen) closeDock();else setBottomOpen(true);
  };
  const dockVisible = bottomOpen && (tab === 'code' || splitView && (tab === '2d' || tab === '3d'));
  const blocksVisible = dockVisible;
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
    if (!(0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).some(item => item.id === id)) return;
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
    if (id === editingId) selectTarget(next[next.length - 1]);
  };
  const handleSaveMachine = () => {
    try {
      const res = (0,_versions_js__WEBPACK_IMPORTED_MODULE_30__.saveVersion)(vm);
      setVersions(res.list);
      setStageTabId(res.version.id);
      showToast(res.duplicate ? '当前机器码已是最新版本' : `已保存机器码 · ${res.version.name}`, res.duplicate ? 'info' : 'ok');
    } catch (e) {
      showToast('保存机器码失败', 'warn');
    }
  };
  const handleRemoveVersion = id => {
    setVersions((0,_versions_js__WEBPACK_IMPORTED_MODULE_30__.removeVersion)(id));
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
        setVersions((0,_versions_js__WEBPACK_IMPORTED_MODULE_30__.renameVersion)(id, name));
        setRenameState(null);
        showToast('已重命名版本', 'ok');
      }
    });
  };
  const duplicateNodeById = id => {
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    const source = current.find(node => node.id === id);
    if (!source) return;
    const copy = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.createNode)(source.kind, {
      index: current.length
    });
    Object.assign(copy, {
      ...source,
      id: copy.id,
      name: `${source.name} 副本`,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(source.x + 16),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(source.y - 16)
    });
    commitNodes([...current, copy]);
    setSelectedNodeId(copy.id);
    showToast('已复制节点', 'ok');
  };
  const deleteNodeById = id => {
    if ((0,_settings_js__WEBPACK_IMPORTED_MODULE_21__.getSetting)('confirmDelete')) {
      const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm).find(item => item.id === id);
      const name = node ? node.name : '这个节点';
      if (!window.confirm(`删除「${name}」及其子节点？删除后可以按 Ctrl+Z 撤销。`)) return;
    }
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm), id));
    if (id === selectedNodeId) setSelectedNodeId(null);
    showToast('已删除节点，可按 Ctrl+Z 撤销');
  };
  const renameNodeById = id => {
    const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm).find(item => item.id === id);
    if (!node) return;
    setRenameState({
      title: '重命名节点',
      label: '节点名称',
      value: node.name || '',
      onConfirm: name => {
        commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm).map(item => item.id === id ? {
          ...item,
          name
        } : item));
        setRenameState(null);
        showToast('已重命名节点', 'ok');
      }
    });
  };
  const renameTargetById = id => {
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).find(item => item.id === id);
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
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).find(item => item.id === id);
    if (!target || target.isStage) return;
    const name = target.getName();
    if (!window.confirm(`删除角色「${name}」？挂在这个角色下的节点会一起删掉，此操作不可撤销。`)) return;
    let next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm);
    next.filter(node => node.parent === id).forEach(node => {
      next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.removeNodeCascade)(next, node.id);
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
      items.push({
        label: '保存机器码',
        hint: 'Ctrl+Shift+M',
        onClick: handleSaveMachine
      });
      items.push({
        label: '关闭代码区',
        onClick: () => setBottomOpen(false)
      });
    }
    items.push({
      label: '重置布局',
      onClick: resetLayout
    });
    items.push({
      separator: true
    });
    items.push({
      label: '命令面板…',
      hint: 'Ctrl+K',
      onClick: () => setCommandOpen(true)
    });
    items.push({
      label: '快捷键速查…',
      hint: 'F1',
      onClick: () => setHelpOpen(true)
    });
    ctxMenu.open(event, items);
  };
  const openTreeMenu = (event, info) => {
    if (info.type === 'stage') {
      ctxMenu.open(event, [{
        label: '新建 2D 角色',
        onClick: handleCreate2D
      }, {
        label: '新建 3D 角色',
        onClick: handleCreate3D
      }, {
        separator: true
      }, {
        label: '添加节点…',
        onClick: () => {
          setPaletteParentId(null);
          setPaletteOpen(true);
        }
      }]);
      return;
    }
    if (info.type === 'sprite') {
      const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).find(item => item.id === info.id);
      const threeD = Boolean(target && (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.is3DTarget)(target));
      ctxMenu.open(event, [{
        label: '编辑这个角色的代码',
        onClick: () => openCodeFor(info.id)
      }, {
        label: threeD ? '在 3D 建模中查看' : '在 2D 画布中查看',
        onClick: () => {
          selectTarget(info.id);
          setTab(threeD ? '3d' : '2d');
        }
      }, {
        label: '重命名…',
        onClick: () => renameTargetById(info.id)
      }, {
        label: '新建子节点…',
        onClick: () => {
          setPaletteParentId(info.id);
          setPaletteOpen(true);
        }
      }, {
        separator: true
      }, {
        label: '删除角色',
        danger: true,
        onClick: () => deleteTargetById(info.id)
      }]);
      return;
    }
    const node = nodes.find(item => item.id === info.id);
    ctxMenu.open(event, [{
      label: '重命名…',
      onClick: () => renameNodeById(info.id)
    }, {
      label: '复制节点',
      onClick: () => duplicateNodeById(info.id)
    }, {
      label: '新建子节点…',
      onClick: () => {
        setPaletteParentId(info.id);
        setPaletteOpen(true);
      }
    }, {
      label: '移出父节点',
      disabled: !(node && node.parent),
      onClick: () => handleReparent(info.id, null)
    }, {
      separator: true
    }, {
      label: '删除节点',
      danger: true,
      onClick: () => deleteNodeById(info.id)
    }]);
  };
  const openCanvasMenu = (event, meta) => {
    const id = meta && meta.selectedNodeId;
    const items = [{
      label: '添加节点…',
      hint: 'Ctrl+Shift+A',
      onClick: () => {
        setPaletteParentId(null);
        setPaletteOpen(true);
      }
    }];
    if (id) {
      items.push({
        label: '复制节点',
        onClick: () => duplicateNodeById(id)
      });
      items.push({
        label: '删除节点',
        danger: true,
        onClick: () => deleteNodeById(id)
      });
    }
    items.push({
      separator: true
    });
    items.push({
      label: '运行项目',
      hint: '空格',
      onClick: handleRun
    });
    items.push({
      label: '停止项目',
      onClick: handleStop
    });
    items.push({
      separator: true
    });
    items.push({
      label: '保存机器码',
      onClick: handleSaveMachine
    });
    ctxMenu.open(event, items);
  };
  const openSceneMenu = event => {
    ctxMenu.open(event, [{
      label: '新建 2D 角色',
      onClick: handleCreate2D
    }, {
      label: '新建 3D 角色',
      onClick: handleCreate3D
    }, {
      label: '添加节点…',
      onClick: () => {
        setPaletteParentId(null);
        setPaletteOpen(true);
      }
    }, {
      separator: true
    }, {
      label: '保存机器码',
      hint: 'Ctrl+Shift+M',
      onClick: handleSaveMachine
    }, {
      label: '导出单文件 HTML 作品',
      onClick: handleExportHtml
    }, {
      label: '重置布局',
      onClick: resetLayout
    }]);
  };
  const openDockMenu = event => {
    ctxMenu.open(event, [{
      label: '保存机器码',
      hint: 'Ctrl+Shift+M',
      onClick: handleSaveMachine
    }, {
      label: '放大代码区',
      onClick: () => {
        setSplitView(false);
        setBottomOpen(true);
        setTab('code');
      }
    }, {
      label: '关闭代码区',
      onClick: closeDock
    }, {
      separator: true
    }, {
      label: '重置布局',
      onClick: resetLayout
    }]);
  };
  const openStageDockMenu = event => {
    ctxMenu.open(event, [{
      label: '放大舞台',
      hint: 'Ctrl+5',
      onClick: () => setTab('stage')
    }, {
      label: '运行项目',
      onClick: handleRun
    }, {
      label: '停止项目',
      onClick: handleStop
    }, {
      separator: true
    }, {
      label: '保存机器码',
      onClick: handleSaveMachine
    }]);
  };
  const openStageMenu = event => {
    ctxMenu.open(event, [{
      label: '保存当前机器码',
      hint: 'Ctrl+Shift+M',
      onClick: handleSaveMachine
    }, {
      label: '回到当前版本',
      onClick: () => setStageTabId('live')
    }, {
      separator: true
    }, {
      label: '退出放大',
      hint: 'Esc',
      onClick: () => setTab(lastCanvasTab.current || '2d')
    }, {
      label: '重置布局',
      onClick: resetLayout
    }]);
  };
  const openVersionMenu = (event, version) => {
    ctxMenu.open(event, [{
      label: '运行这个版本',
      onClick: () => setStageTabId(version.id)
    }, {
      label: '重命名…',
      onClick: () => handleRenameVersion(version.id)
    }, {
      label: '删除这个版本',
      danger: true,
      onClick: () => handleRemoveVersion(version.id)
    }, {
      separator: true
    }, {
      label: '保存当前机器码',
      onClick: handleSaveMachine
    }]);
  };
  const renderToolbar = () => {
    if (tab === '2d') {
      // 新建角色/节点的入口统一放在场景树里，这里只显示当前选中项，避免同一动作出现两遍
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarSpacer
      }), selectedNode ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarLabel
      }, selectedNode.name) : null);
    }
    if (tab === '3d') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, _model_js__WEBPACK_IMPORTED_MODULE_8__.PRIMITIVE_DEFINITIONS.map(def => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        key: def.id,
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shapeQuickBtn,
        title: `新建 3D 角色（${def.label}）`,
        type: "button",
        onClick: () => {
          (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.create3DSpriteOfShape)(vm, def.id).catch(() => {});
        }
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.ShapeGlyph, {
        shape: def.id,
        size: 20
      }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarSpacer
      }));
    }
    if (tab === 'anim') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarLabel
      }, editing ? `${editing.getName()} · 关键帧动画` : '关键帧动画'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarSpacer
      }));
    }
    if (tab === 'code') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarLabel
      }, editingName), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].toolbarSpacer
      }));
    }
    if (tab === 'stage') {
      // 放大舞台时工具栏让位给舞台左上角的浮层按钮
      return null;
    }
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null);
  };
  const renderMain = () => {
    if (tab === '2d') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.Canvas2D, {
        selectedNodeId: selectedNodeId,
        showGrid: showGrid,
        vm: vm,
        onAfterDrag: triggerResize,
        onCanvasMenu: openCanvasMenu,
        onCreateNode: handleAddNode,
        onMoveNode: handleNodeMove,
        onSelectNode: setSelectedNodeId
      });
    }
    if (tab === '3d') {
      if (editingIs3D) {
        return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
          className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].modelerHost,
          onContextMenu: openSceneMenu
        }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_modeler_modeler_jsx__WEBPACK_IMPORTED_MODULE_7__["default"], {
          key: editing.id,
          targetId: editing.id,
          vm: vm
        }));
      }
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].modelerHost,
        onContextMenu: openSceneMenu
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.Modeler3DLanding, {
        vm: vm
      }));
    }
    if (tab === 'anim') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_20__["default"], {
        key: "anim-timeline",
        targetId: editingId,
        vm: vm
      });
    }
    if (tab === 'stage') {
      // 舞台：当前版本永远排在第一页，后面每保存一次机器码就多一个可以并行运行的版本页
      const current = stageTabId === 'live' ? null : versions.find(item => item.id === stageTabId) || versions[versions.length - 1] || null;
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageArea
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageTabsRow,
        onContextMenu: openStageMenu
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTab, stageTabId === 'live' && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabActive),
        title: "当前代码的实时舞台",
        type: "button",
        onClick: () => setStageTabId('live')
      }, "当前版本"), versions.map(version => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTab, stageTabId === version.id && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabActive),
        key: version.id,
        title: `${version.name} · ${version.time} 保存`,
        type: "button",
        onClick: () => setStageTabId(version.id),
        onContextMenu: event => openVersionMenu(event, version)
      }, version.name)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabSpacer
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullView
      }, current ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_version_stage_jsx__WEBPACK_IMPORTED_MODULE_27__["default"], {
        active: true,
        key: current.id,
        onRemove: handleRemoveVersion,
        project: current.json,
        version: current
      }) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.StageView, {
        mode: "fill",
        vm: vm
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullBar
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullBtn,
        title: "退出放大（Esc）",
        type: "button",
        onClick: () => setTab(lastCanvasTab.current || '2d')
      }, "⤡"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullBtnPrimary,
        title: "运行项目（空格）",
        type: "button",
        onClick: handleRun
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
        name: "play"
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullBtn,
        title: "停止项目",
        type: "button",
        onClick: handleStop
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
        name: "stop"
      })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullBtn,
        title: "保存机器码（新建版本标签）",
        type: "button",
        onClick: handleSaveMachine
      }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
        name: "extensions"
      })), running ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
        className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageFullTag
      }, "运行中") : null)));
    }
    if (tab === 'ztodo') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_28__["default"], {
        vm: vm
      });
    }
    if (tab === 'sonar') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_29__["default"], {
        vm: vm
      });
    }
    if (tab === 'store') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.StorePanel, {
        vm: vm,
        onOpenLibrary: onExtensionButtonClick
      });
    }
    if (tab === 'git') {
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
        vm: vm,
        onAskSonar: () => setTab('sonar')
      });
    }
    return null;
  };
  const blocksNode = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].blocksHost,
    style: {
      display: blocksVisible ? 'block' : 'none'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_containers_blocks_jsx__WEBPACK_IMPORTED_MODULE_4__["default"], {
    focusCategory: focusCategory,
    canUseCloud: canUseCloud,
    grow: 1,
    isVisible: blocksVisible,
    options: {
      media: `${basePath}static/${theme.getBlocksMediaFolder()}/`
    },
    stageSize: "large",
    onOpenCustomExtensionModal: onOpenCustomExtensionModal,
    theme: theme,
    vm: vm
  }));
  const targets = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).filter(target => !target.isStage);
  const is3DView = tab === '3d' || tab === 'anim';
  const canvasTabs = targets.filter(target => is3DView ? (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.is3DTarget)(target) : !(0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.is3DTarget)(target)).sort((a, b) => a.id === editingId ? -1 : b.id === editingId ? 1 : 0);
  const codeTabs = openCodeTabs.map(id => targets.find(target => target.id === id)).filter(Boolean).sort((a, b) => a.id === editingId ? -1 : b.id === editingId ? 1 : 0);
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotShell
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTopbar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBrand
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBrandCube,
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
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBrandName
  }, "FloorWarp")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].titleDivider
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].titleDrag,
    title: "拖动移动窗口，双击最大化 / 还原",
    onDoubleClick: toggleMaximize
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTopActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.SiteLinks, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].switchModeBtn
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_26__["default"], null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_window_controls_jsx__WEBPACK_IMPORTED_MODULE_31__["default"], null))), menuBar ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].appMenuBarRow
  }, menuBar) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabbar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabs,
    role: "tablist"
  }, TABS.map(item => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: item.id,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTab, tab === item.id && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabActive, item.id === 'store' && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabStore),
    role: "tab",
    type: "button",
    "aria-selected": tab === item.id,
    onClick: () => {
      if (item.id === 'code') setBottomOpen(true);
      setTab(item.id);
    },
    onContextMenu: event => openTabMenu(event, item)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(TabIcon, {
    id: item.id
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, item.label)))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotTabActions
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn, bottomOpen && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtnActive),
    title: bottomOpen ? '关闭代码区（可随时再打开）' : '打开代码区',
    type: "button",
    onClick: toggleDock
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "code"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "命令面板（Ctrl+K）",
    type: "button",
    onClick: () => setCommandOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "command"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "键盘快捷键速查（F1）",
    type: "button",
    onClick: () => setHelpOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "help"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "设置中心（Ctrl+Shift+P）",
    type: "button",
    onClick: () => setPerfOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "settings"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "扩展中心（Ctrl+E）",
    type: "button",
    onClick: () => setHubOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "extensions"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "终端（F2）",
    type: "button",
    onClick: () => setTerminalOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "terminal"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn,
    title: "返回模式选择",
    type: "button",
    onClick: leaveMode
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "switch"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_26__["default"], {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].shellToolBtn
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].tabActionBtn,
    disabled: !historyRef.current.canUndo,
    title: "撤销（Ctrl+Z）",
    type: "button",
    onClick: handleUndo
  }, "↶"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].tabActionBtn,
    disabled: !historyRef.current.canRedo,
    title: "重做（Ctrl+Shift+Z）",
    type: "button",
    onClick: handleRedo
  }, "↷"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBody, tab === 'stage' && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBodyStage)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotLeftCol
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotUpper,
    style: {
      display: tab === 'code' ? 'none' : 'flex'
    }
  }, tab === '2d' || tab === '3d' || tab === 'anim' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotLeft
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockHeader,
    onContextMenu: openSceneMenu
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockTitle
  }, "场景树")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].sceneTreeScroll
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.SceneTree, {
    selectedNodeId: selectedNodeId,
    vm: vm,
    onAddNode: handleAddNode,
    onCreated3D: () => setTab('3d'),
    onRemoveNode: id => {
      if (id === selectedNodeId) setSelectedNodeId(null);
      commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodes)(vm), id));
    },
    onReparent: handleReparent,
    onRemoveTarget: deleteTargetById,
    onSelectNode: setSelectedNodeId,
    onRowMenu: openTreeMenu
  }))) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotCenter
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotToolbar,
    style: {
      display: tab === 'stage' || tab === 'ztodo' || tab === 'sonar' ? 'none' : 'flex'
    }
  }, renderToolbar()), tab === '2d' || tab === '3d' || tab === 'anim' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabBar,
    onContextMenu: openSceneMenu
  }, canvasTabs.map(target => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTab, target.id === editingId && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabActive),
    key: target.id,
    title: target.getName(),
    type: "button",
    onClick: () => selectTarget(target.id)
  }, (0,_engine_js__WEBPACK_IMPORTED_MODULE_10__.is3DTarget)(target) ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.CubeGlyph, {
    size: 12
  }) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.NodeGlyph, {
    color: "#4c97ff",
    kind: "sprite2d",
    size: 12
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabLabel
  }, target.getName()))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabAdd,
    title: is3DView ? '新建 3D 角色' : '新建 2D 角色',
    type: "button",
    onClick: is3DView ? handleCreate3D : handleCreate2D
  }, "＋"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabSpacer
  })) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotMain
  }, renderMain()))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].hSplitter,
    style: {
      display: dockVisible && tab !== 'code' && tab !== 'stage' ? 'block' : 'none'
    },
    onPointerDown: startBottomDrag
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBottom, tab === 'code' && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotBottomFull),
    style: tab === 'code' ? undefined : {
      height: bottomHeight,
      display: dockVisible && tab !== 'stage' ? 'flex' : 'none'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockHeader,
    onContextMenu: openDockMenu
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockTitle
  }, "代码"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].segmented
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].segBtn,
    title: "跳到 2D 积木分类",
    type: "button",
    onClick: () => focusBlocks('2d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.NodeGlyph, {
    color: "#4c97ff",
    kind: "sprite2d"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].segBtn,
    title: "跳到 3D 积木分类",
    type: "button",
    onClick: () => focusBlocks('3d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.CubeGlyph, {
    size: 14
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockTarget
  }, editingName), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockSpacer
  }), tab === 'code' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(react__WEBPACK_IMPORTED_MODULE_2__.Fragment, null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtn,
    title: "切到 2D 画布",
    type: "button",
    onClick: () => setTab('2d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.NodeGlyph, {
    color: "#4c97ff",
    kind: "sprite2d",
    size: 13
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtn,
    title: "切到 3D 建模",
    type: "button",
    onClick: () => setTab('3d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.CubeGlyph, {
    size: 14
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtnAccent,
    title: "添加扩展",
    type: "button",
    onClick: () => setTab('store')
  }, "＋")) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtn,
    title: "放大代码区",
    type: "button",
    onClick: () => setTab('code')
  }, "⤢"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtn,
    title: "关闭代码区（之后可从顶部「代码」重新打开）",
    type: "button",
    onClick: closeDock
  }, "✕")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotCodeBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabBar,
    onContextMenu: openDockMenu
  }, codeTabs.map(target => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTab, target.id === editingId && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabActive),
    key: target.id,
    title: target.getName(),
    type: "button",
    onClick: () => selectTarget(target.id),
    onContextMenu: event => {
      event.stopPropagation();
      ctxMenu.open(event, [{
        label: '关闭这个代码标签',
        onClick: () => closeCodeTab(target.id)
      }, {
        label: '保存机器码',
        hint: 'Ctrl+Shift+M',
        onClick: handleSaveMachine
      }]);
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabLabel
  }, target.getName()), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabClose,
    role: "button",
    tabIndex: -1,
    title: "关闭标签",
    onClick: event => {
      event.stopPropagation();
      closeCodeTab(target.id);
    }
  }, "✕"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabAdd,
    title: "保存机器码（新建舞台版本标签）",
    type: "button",
    onClick: handleSaveMachine
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_14__["default"], {
    name: "extensions"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].subTabSpacer
  })), blocksNode))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotRight,
    style: {
      width: rightWidth,
      display: tab === 'store' || tab === 'git' || tab === 'stage' || modeling3D ? 'none' : 'flex'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].vSplitter,
    onPointerDown: startRightDrag
  }), tab !== 'stage' && tab !== 'store' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageDock
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockHeader,
    onContextMenu: openStageDockMenu
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockTitle
  }, "舞台"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockSpacer
  }), running ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].runningDot
  }, "运行中") : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockBtn,
    title: "放大舞台（占满整个界面）",
    type: "button",
    onClick: () => setTab('stage')
  }, "⛶")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].stageDockBody,
    title: "双击放大舞台",
    onDoubleClick: () => setTab('stage')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.StageView, {
    hud: true,
    vm: vm
  }))) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].inspectorDock,
    style: {
      display: tab === 'stage' ? 'none' : 'flex'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockTitle
  }, "检查器"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].dockSpacer
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].inspectorScroll
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.Inspector, {
    node: selectedNode,
    vm: vm,
    nodes: nodes,
    sprites: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.getTargets)(vm).filter(target => !target.isStage).map(target => ({
      id: target.id,
      name: target.getName()
    })),
    onNodeChange: handleNodeChange,
    onNodeDelete: handleNodeDelete,
    onNodeDuplicate: handleNodeDuplicate,
    onNodeReparent: handleReparent,
    onSelectNode: setSelectedNodeId
  }))))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbar
  }, selectedNode ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbarItem
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("strong", null, selectedNode.name), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "· ", (0,_nodes_js__WEBPACK_IMPORTED_MODULE_11__.getNodeKindDef)(selectedNode.kind).short), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "X ", (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(selectedNode.x), " · Y ", (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.round2)(selectedNode.y)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, Math.round(selectedNode.width), " × ", Math.round(selectedNode.height))) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbarItem
  }, "未选中节点"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbarSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbarItem
  }, "节点 ", nodes.length, " · 积木 ", (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.countTargetBlocks)(editing), " · 版本 ", versions.length), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusToggle, showGrid && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusToggleOn),
    title: "显示 16px 网格",
    type: "button",
    onClick: () => {
      const next = !showGrid;
      setShowGrid(next);
      try {
        window.localStorage.setItem('fw.editor.grid', next ? '1' : '0');
      } catch (e) {
        // 忽略存储失败
      }
    }
  }, "网格"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusToggle, snap && _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusToggleOn),
    title: "拖动节点时吸附到 8px 网格",
    type: "button",
    onClick: () => {
      const next = !snap;
      setSnap(next);
      try {
        window.localStorage.setItem('fw.editor.snap', next ? '1' : '0');
      } catch (e) {
        // 忽略存储失败
      }
    }
  }, "吸附"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_33__["default"].godotStatusbarItem
  }, running ? '运行中' : '已停止')), paletteOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_32__.NodePalette, {
    onClose: () => setPaletteOpen(false),
    onPick: kind => {
      const parent = paletteParentId;
      setPaletteOpen(false);
      handleAddNode(kind, null, parent);
    }
  }) : null, commandOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_22__.CommandPalette, {
    commands: commands,
    onClose: () => setCommandOpen(false)
  }) : null, helpOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_22__.ShortcutHelp, {
    commands: commands,
    onClose: () => setHelpOpen(false)
  }) : null, terminalOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_terminal_jsx__WEBPACK_IMPORTED_MODULE_25__["default"], {
    onClose: () => setTerminalOpen(false)
  }) : null, perfOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_performance_jsx__WEBPACK_IMPORTED_MODULE_23__["default"], {
    vm: vm,
    onClose: () => setPerfOpen(false)
  }) : null, hubOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_extension_hub_jsx__WEBPACK_IMPORTED_MODULE_19__["default"], {
    vm: vm,
    onClose: () => setHubOpen(false)
  }) : null, ctxMenu.node, renameState ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_context_menu_jsx__WEBPACK_IMPORTED_MODULE_17__.PromptDialog, {
    label: renameState.label,
    onCancel: () => setRenameState(null),
    onConfirm: renameState.onConfirm,
    placeholder: renameState.placeholder,
    title: renameState.title,
    value: renameState.value
  }) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_22__.Toast, {
    toast: toast
  }));
};
GodotShell.propTypes = {
  vm: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf((scratch_vm__WEBPACK_IMPORTED_MODULE_3___default())).isRequired,
  basePath: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  theme: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf(_lib_themes__WEBPACK_IMPORTED_MODULE_6__.Theme),
  canUseCloud: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().bool),
  menuBar: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().node),
  onOpenCustomExtensionModal: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  onExtensionButtonClick: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  onActivateTab: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func),
  onSwitchMode: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func)
};
GodotShell.defaultProps = {
  basePath: './',
  theme: _lib_themes__WEBPACK_IMPORTED_MODULE_6__.Theme.light,
  onSwitchMode: () => {}
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (GodotShell);

/***/ }

}]);
//# sourceMappingURL=src_floorwarp_shell_godot-shell_jsx.js.map