"use strict";
(Array.isArray(self["webpackChunkfloorwarp_gui"]) ? self["webpackChunkfloorwarp_gui"] : (self["webpackChunkfloorwarp_gui"] = [])).push([["src_floorwarp_shell_vscode-shell_jsx"],{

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

/***/ "./src/floorwarp/shell/vscode-shell.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/vscode-shell.jsx ***!
  \**********************************************/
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
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _engine_js__WEBPACK_IMPORTED_MODULE_9__ = __webpack_require__(/*! ../engine.js */ "./src/floorwarp/engine.js");
/* harmony import */ var _nodes_js__WEBPACK_IMPORTED_MODULE_10__ = __webpack_require__(/*! ../nodes.js */ "./src/floorwarp/nodes.js");
/* harmony import */ var _update_panel_jsx__WEBPACK_IMPORTED_MODULE_11__ = __webpack_require__(/*! ./update-panel.jsx */ "./src/floorwarp/shell/update-panel.jsx");
/* harmony import */ var _file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_12__ = __webpack_require__(/*! ./file-project-panel.jsx */ "./src/floorwarp/shell/file-project-panel.jsx");
/* harmony import */ var _topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__ = __webpack_require__(/*! ./topbar-icons.jsx */ "./src/floorwarp/shell/topbar-icons.jsx");
/* harmony import */ var _git_panel_jsx__WEBPACK_IMPORTED_MODULE_14__ = __webpack_require__(/*! ./git-panel.jsx */ "./src/floorwarp/shell/git-panel.jsx");
/* harmony import */ var _export_standalone_js__WEBPACK_IMPORTED_MODULE_15__ = __webpack_require__(/*! ../export-standalone.js */ "./src/floorwarp/export-standalone.js");
/* harmony import */ var _context_menu_jsx__WEBPACK_IMPORTED_MODULE_16__ = __webpack_require__(/*! ./context-menu.jsx */ "./src/floorwarp/shell/context-menu.jsx");
/* harmony import */ var _history_js__WEBPACK_IMPORTED_MODULE_17__ = __webpack_require__(/*! ./history.js */ "./src/floorwarp/shell/history.js");
/* harmony import */ var _animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_18__ = __webpack_require__(/*! ./animation-timeline.jsx */ "./src/floorwarp/shell/animation-timeline.jsx");
/* harmony import */ var _extension_hub_jsx__WEBPACK_IMPORTED_MODULE_19__ = __webpack_require__(/*! ./extension-hub.jsx */ "./src/floorwarp/shell/extension-hub.jsx");
/* harmony import */ var _settings_js__WEBPACK_IMPORTED_MODULE_20__ = __webpack_require__(/*! ./settings.js */ "./src/floorwarp/shell/settings.js");
/* harmony import */ var _overlays_jsx__WEBPACK_IMPORTED_MODULE_21__ = __webpack_require__(/*! ./overlays.jsx */ "./src/floorwarp/shell/overlays.jsx");
/* harmony import */ var _performance_jsx__WEBPACK_IMPORTED_MODULE_22__ = __webpack_require__(/*! ./performance.jsx */ "./src/floorwarp/shell/performance.jsx");
/* harmony import */ var _shortcuts_js__WEBPACK_IMPORTED_MODULE_23__ = __webpack_require__(/*! ./shortcuts.js */ "./src/floorwarp/shell/shortcuts.js");
/* harmony import */ var _terminal_jsx__WEBPACK_IMPORTED_MODULE_24__ = __webpack_require__(/*! ./terminal.jsx */ "./src/floorwarp/shell/terminal.jsx");
/* harmony import */ var _theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_25__ = __webpack_require__(/*! ./theme-toggle.jsx */ "./src/floorwarp/shell/theme-toggle.jsx");
/* harmony import */ var _version_stage_jsx__WEBPACK_IMPORTED_MODULE_26__ = __webpack_require__(/*! ./version-stage.jsx */ "./src/floorwarp/shell/version-stage.jsx");
/* harmony import */ var _ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_27__ = __webpack_require__(/*! ../ztodo/ztodo.jsx */ "./src/floorwarp/ztodo/ztodo.jsx");
/* harmony import */ var _sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_28__ = __webpack_require__(/*! ../sonar/sonar.jsx */ "./src/floorwarp/sonar/sonar.jsx");
/* harmony import */ var _versions_js__WEBPACK_IMPORTED_MODULE_29__ = __webpack_require__(/*! ./versions.js */ "./src/floorwarp/shell/versions.js");
/* harmony import */ var _window_controls_jsx__WEBPACK_IMPORTED_MODULE_30__ = __webpack_require__(/*! ./window-controls.jsx */ "./src/floorwarp/shell/window-controls.jsx");
/* harmony import */ var _shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__ = __webpack_require__(/*! ./shell-common.jsx */ "./src/floorwarp/shell/shell-common.jsx");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_32__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");

































const VIEWS = [{
  id: 'canvas',
  label: '2D'
}, {
  id: 'modeler',
  label: '3D'
}, {
  id: 'anim',
  label: '动画'
}, {
  id: 'code2d',
  label: '代码 2D'
}, {
  id: 'code3d',
  label: '代码 3D'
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
  id: 'stage',
  label: '舞台'
}, {
  id: 'store',
  label: '扩展'
}];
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
const VsIcon = ({
  id,
  size = 18
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 20 20',
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsIcon
  };
  switch (id) {
    case 'canvas':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
        fill: "none",
        height: "12",
        rx: "2",
        stroke: "currentColor",
        strokeWidth: "1.5",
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
    case 'modeler':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2 17 6v8l-7 4-7-4V6z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2v8m0 0 7-4m-7 4-7-4m7 4v8",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.3"
      }));
    case 'code2d':
    case 'code3d':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M7 5 2.5 10 7 15M13 5l4.5 5L13 15",
        fill: "none",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        strokeWidth: "1.6"
      }), id === 'code3d' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
        cx: "10",
        cy: "10",
        fill: "currentColor",
        r: "1.5"
      }) : null);
    case 'anim':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M10 2.6 17.4 10 10 17.4 2.6 10z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.5"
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
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M8.2 6.8v6.4l5.2-3.2z",
        fill: "currentColor"
      }));
    case 'store':
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M3.5 6.5h13l-1 9.5h-11z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.5"
      }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M7 8.5V5.5a3 3 0 0 1 6 0v3",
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
        strokeWidth: "1.6"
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
    case 'vcs':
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
    default:
      return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", common, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
        d: "M3 5.5h6l1.5 2H17v8.5H3z",
        fill: "none",
        stroke: "currentColor",
        strokeLinejoin: "round",
        strokeWidth: "1.5"
      }));
  }
};
VsIcon.propTypes = {
  id: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string).isRequired,
  size: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().number)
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
  const initialLayout = react__WEBPACK_IMPORTED_MODULE_2__.useMemo(readLayout, []);
  const [activeView, setActiveView] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => VIEWS.some(view => view.id === initialLayout.activeView) ? initialLayout.activeView : 'canvas');
  const [selectedNodeId, setSelectedNodeId] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const [running, setRunning] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [focusCategory, setFocusCategory] = react__WEBPACK_IMPORTED_MODULE_2__.useState({
    id: '',
    nonce: 0
  });
  const [commandOpen, setCommandOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [helpOpen, setHelpOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [terminalOpen, setTerminalOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [perfOpen, setPerfOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [hubOpen, setHubOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [paletteOpen, setPaletteOpen] = react__WEBPACK_IMPORTED_MODULE_2__.useState(false);
  const [toast, setToast] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
  const resizeRaf = react__WEBPACK_IMPORTED_MODULE_2__.useRef(0);
  const historyRef = react__WEBPACK_IMPORTED_MODULE_2__.useRef(null);
  if (!historyRef.current) historyRef.current = (0,_history_js__WEBPACK_IMPORTED_MODULE_17__.createHistory)();
  const [, setHistoryTick] = react__WEBPACK_IMPORTED_MODULE_2__.useState(0);
  const toastTimer = react__WEBPACK_IMPORTED_MODULE_2__.useRef(0);
  const ctxMenu = (0,_context_menu_jsx__WEBPACK_IMPORTED_MODULE_16__.useContextMenu)();
  // 先收起浮层（右键菜单、命令面板、重命名弹窗）再切模式，避免卸载顺序冲突
  const leaveMode = () => {
    const hadOverlay = commandOpen || helpOpen || terminalOpen || perfOpen || hubOpen || paletteOpen || Boolean(ctxMenu.menu) || Boolean(renameState);
    ctxMenu.close();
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
  const [versions, setVersions] = react__WEBPACK_IMPORTED_MODULE_2__.useState(() => (0,_versions_js__WEBPACK_IMPORTED_MODULE_29__.loadVersions)());
  const [stageTabId, setStageTabId] = react__WEBPACK_IMPORTED_MODULE_2__.useState('live');
  const [codeTabs, setCodeTabs] = react__WEBPACK_IMPORTED_MODULE_2__.useState([]);
  const [canvasFilter, setCanvasFilter] = react__WEBPACK_IMPORTED_MODULE_2__.useState('all');
  const [renameState, setRenameState] = react__WEBPACK_IMPORTED_MODULE_2__.useState(null);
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
  (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.useVmEvents)(vm, ['targetsUpdate', 'FLOORWARP_UPDATE', 'PROJECT_RUN_START', 'PROJECT_RUN_STOP']);
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({
          activeView
        }));
      } catch (e) {
        // 隐私模式下写入失败可以忽略
      }
    }, 240);
    return () => window.clearTimeout(timer);
  }, [activeView]);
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
  }, [activeView]);
  const editing = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getEditingTarget)(vm);
  const editingIs3D = Boolean(editing && (0,_engine_js__WEBPACK_IMPORTED_MODULE_9__.is3DTarget)(editing));
  const editingName = editing ? editing.isStage ? '舞台' : editing.getName() : '—';
  const targets = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm);
  const sprites = targets.filter(target => !target.isStage);
  const nodes = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
  const selectedNode = selectedNodeId ? nodes.find(node => node.id === selectedNodeId) || null : null;
  const editingId = editing && !editing.isStage ? editing.id : null;

  // 当前编辑的角色自动出现在代码标签条里
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!editingId) return;
    setCodeTabs(prev => prev.includes(editingId) ? prev : [...prev, editingId]);
  }, [editingId]);
  const commitNodes = (next, options = {}) => {
    historyRef.current.record((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm), options.coalesceKey);
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.saveNodes)(vm, next, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_9__.notify)(vm);
    setHistoryTick(tick => tick + 1);
  };
  const applySnapshot = (snapshot, label) => {
    (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.saveNodes)(vm, snapshot, {
      projectChanged: true
    });
    (0,_engine_js__WEBPACK_IMPORTED_MODULE_9__.notify)(vm);
    setHistoryTick(tick => tick + 1);
    if (selectedNodeId && !snapshot.some(node => node.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
    showToast(label);
  };
  const handleUndo = () => {
    const snapshot = historyRef.current.undo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可撤销的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已撤销');
  };
  const handleRedo = () => {
    const snapshot = historyRef.current.redo((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm));
    if (!snapshot) {
      showToast('没有可重做的操作', 'warn');
      return;
    }
    applySnapshot(snapshot, '已重做');
  };
  const handleAddNode = (kind, at, parentId) => {
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    const spriteWorld = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getSpriteWorldMap)(vm);
    const parentNode = parentId ? current.find(node => node.id === parentId) : null;
    const parent = parentId || null;
    const spot = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.nextNodePosition)(current, parent);
    const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.createNode)(kind, {
      index: current.length,
      parent
    });
    const parentWorld = parentNode ? (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodeWorld)(current, parentNode, spriteWorld) : parent ? spriteWorld.get(parent) || {
      x: 0,
      y: 0
    } : {
      x: 0,
      y: 0
    };
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
      node.x = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(at.x - parentWorld.x);
      node.y = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(at.y - parentWorld.y);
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
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    const next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.reparentNode)(current, id, parentId, (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getSpriteWorldMap)(vm));
    if (!next.some(node => node.id === id)) return;
    commitNodes(next);
    setSelectedNodeId(id);
    const parentTarget = parentId ? next.find(item => item.id === parentId) : null;
    const parentName = parentTarget ? parentTarget.name : (() => {
      const sprite = parentId ? (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).find(target => target.id === parentId) : null;
      return sprite ? sprite.getName() : '';
    })();
    showToast(parentName ? `已挂到 ${parentName} 下` : '已挂回舞台根节点', 'ok');
  };
  const handleNodeChange = patch => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm).map(node => node.id === selectedNodeId ? {
      ...node,
      ...patch
    } : node), {
      coalesceKey: `${selectedNodeId}:${Object.keys(patch).join(',')}`
    });
  };
  const handleNodeMove = (id, x, y) => {
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm).map(node => node.id === id ? {
      ...node,
      x,
      y
    } : node));
  };
  const handleNodeDelete = () => {
    if (!selectedNodeId) return;
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm), selectedNodeId));
    setSelectedNodeId(null);
    showToast('已删除节点及其子节点，可按 Ctrl+Z 撤销');
  };
  const handleNodeDuplicate = () => {
    if (!selectedNodeId) return;
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    const source = current.find(node => node.id === selectedNodeId);
    if (!source) return;
    const copy = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.createNode)(source.kind, {
      index: current.length
    });
    Object.assign(copy, {
      ...source,
      id: copy.id,
      name: `${source.name} 副本`,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(source.x + 16),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(source.y - 16)
    });
    commitNodes([...current, copy]);
    setSelectedNodeId(copy.id);
    showToast('已复制节点', 'ok');
  };
  const nudgeNode = (dx, dy) => {
    if (!selectedNodeId) return;
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    const node = current.find(item => item.id === selectedNodeId);
    if (!node) return;
    commitNodes(current.map(item => item.id === node.id ? {
      ...item,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(item.x + dx),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(item.y + dy)
    } : item), {
      coalesceKey: `nudge:${node.id}`
    });
  };
  const selectTarget = id => {
    if (!(0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).some(item => item.id === id)) return;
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
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).find(item => item.id === id);
    if (!target) return;
    selectTarget(id);
    setCodeTabs(prev => prev.includes(id) ? prev : [...prev, id]);
    setActiveView((0,_engine_js__WEBPACK_IMPORTED_MODULE_9__.is3DTarget)(target) ? 'code3d' : 'code2d');
  };
  const handleSaveMachine = () => {
    try {
      const res = (0,_versions_js__WEBPACK_IMPORTED_MODULE_29__.saveVersion)(vm);
      setVersions(res.list);
      setStageTabId(res.version.id);
      showToast(res.duplicate ? '当前机器码已是最新版本' : `已保存机器码 · ${res.version.name}`, res.duplicate ? 'info' : 'ok');
    } catch (e) {
      showToast('保存机器码失败', 'warn');
    }
  };
  const handleRemoveVersion = id => {
    setVersions((0,_versions_js__WEBPACK_IMPORTED_MODULE_29__.removeVersion)(id));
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
        setVersions((0,_versions_js__WEBPACK_IMPORTED_MODULE_29__.renameVersion)(id, name));
        setRenameState(null);
        showToast('已重命名版本', 'ok');
      }
    });
  };
  const renameNodeById = id => {
    const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm).find(item => item.id === id);
    if (!node) return;
    setRenameState({
      title: '重命名节点',
      label: '节点名称',
      value: node.name || '',
      onConfirm: name => {
        commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm).map(item => item.id === id ? {
          ...item,
          name
        } : item));
        setRenameState(null);
        showToast('已重命名节点', 'ok');
      }
    });
  };
  const renameTargetById = id => {
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).find(item => item.id === id);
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
    const current = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    const source = current.find(node => node.id === id);
    if (!source) return;
    const copy = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.createNode)(source.kind, {
      index: current.length
    });
    Object.assign(copy, {
      ...source,
      id: copy.id,
      name: `${source.name} 副本`,
      x: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(source.x + 16),
      y: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.round2)(source.y - 16)
    });
    commitNodes([...current, copy]);
    setSelectedNodeId(copy.id);
    showToast('已复制节点', 'ok');
  };
  const deleteNodeById = id => {
    if ((0,_settings_js__WEBPACK_IMPORTED_MODULE_20__.getSetting)('confirmDelete')) {
      const node = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm).find(item => item.id === id);
      const name = node ? node.name : '这个节点';
      if (!window.confirm(`删除「${name}」及其子节点？删除后可以按 Ctrl+Z 撤销。`)) return;
    }
    commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm), id));
    if (id === selectedNodeId) setSelectedNodeId(null);
    showToast('已删除节点，可按 Ctrl+Z 撤销');
  };
  const deleteTargetById = id => {
    const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).find(item => item.id === id);
    if (!target || target.isStage) return;
    const name = target.getName();
    if (!window.confirm(`删除角色「${name}」？挂在这个角色下的节点会一起删掉，此操作不可撤销。`)) return;
    let next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm);
    next.filter(node => node.parent === id).forEach(node => {
      next = (0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.removeNodeCascade)(next, node.id);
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
        onClick: () => setPaletteOpen(true)
      }]);
      return;
    }
    if (info.type === 'sprite') {
      const target = (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).find(item => item.id === info.id);
      const threeD = Boolean(target && (0,_engine_js__WEBPACK_IMPORTED_MODULE_9__.is3DTarget)(target));
      ctxMenu.open(event, [{
        label: '编辑这个角色的代码',
        onClick: () => openCodeTab(info.id)
      }, {
        label: threeD ? '在 3D 建模中查看' : '在 2D 画布中查看',
        onClick: () => {
          selectTarget(info.id);
          setActiveView(threeD ? 'modeler' : 'canvas');
        }
      }, {
        label: '重命名…',
        onClick: () => renameTargetById(info.id)
      }, {
        separator: true
      }, {
        label: '只看这个角色的画布',
        onClick: () => {
          setCanvasFilter(info.id);
          setActiveView('canvas');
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
      label: '在检查器中查看',
      onClick: () => setSelectedNodeId(info.id)
    }, {
      label: '重命名…',
      onClick: () => renameNodeById(info.id)
    }, {
      label: '复制节点',
      onClick: () => duplicateNodeById(info.id)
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
    ctxMenu.open(event, [{
      label: '添加节点…',
      onClick: () => setPaletteOpen(true)
    }, {
      label: '复制选中节点',
      disabled: !id,
      onClick: () => duplicateNodeById(id)
    }, {
      label: '删除选中节点',
      danger: true,
      disabled: !id,
      onClick: () => deleteNodeById(id)
    }, {
      separator: true
    }, {
      label: '只看这个角色的画布',
      disabled: !canvasFilter || canvasFilter === 'all',
      onClick: () => setCanvasFilter('all')
    }]);
  };
  const openViewMenu = (event, view) => {
    ctxMenu.open(event, [{
      label: `切换到 ${view.label}`,
      onClick: () => setActiveView(view.id)
    }, {
      label: '保存机器码（新建版本）',
      onClick: handleSaveMachine
    }, {
      separator: true
    }, {
      label: '关闭其他标签页',
      onClick: () => setActiveView(view.id)
    }]);
  };
  const openStageMenu = event => {
    ctxMenu.open(event, [{
      label: '保存机器码（新建版本）',
      onClick: handleSaveMachine
    }, {
      label: '回到当前版本',
      onClick: () => setStageTabId('live')
    }, {
      separator: true
    }, {
      label: '返回 2D 画布',
      onClick: () => setActiveView('canvas')
    }]);
  };
  const openVersionMenu = (event, version) => {
    ctxMenu.open(event, [{
      label: '运行这个版本',
      onClick: () => {
        setStageTabId(version.id);
        setActiveView('stage');
      }
    }, {
      label: '重命名…',
      onClick: () => handleRenameVersion(version.id)
    }, {
      separator: true
    }, {
      label: '删除这个版本',
      danger: true,
      onClick: () => handleRemoveVersion(version.id)
    }]);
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
    if (!(0,_desktop_js__WEBPACK_IMPORTED_MODULE_8__.isDesktop)()) {
      setActiveView('vcs');
      showToast('版本控制需要桌面版（FloorWarp.exe）', 'warn');
      return;
    }
    showToast('正在保存版本…');
    try {
      const res = await (0,_git_panel_jsx__WEBPACK_IMPORTED_MODULE_14__.commitProject)(vm, '');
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
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.create2DSprite)(vm).then(() => showToast('已新建 2D 角色', 'ok')).catch(() => {});
  };
  const handleCreate3D = () => {
    (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.create3DSpriteOfShape)(vm, 'cube').then(() => {
      setActiveView('modeler');
      showToast('已新建 3D 角色', 'ok');
    }).catch(() => {});
  };
  const handleExportHtml = async () => {
    showToast('正在生成单文件作品…');
    const res = await (0,_export_standalone_js__WEBPACK_IMPORTED_MODULE_15__.exportStandaloneHtml)(vm, '');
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
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('space'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('f5')],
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
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('f5', {
      shift: true
    }),
    run: handleStop,
    allowInModeler: true
  }, {
    id: 'add2d',
    group: '角色',
    title: '新建 2D 角色',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('2', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate2D
  }, {
    id: 'add3d',
    group: '角色',
    title: '新建 3D 角色（立方体）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('3', {
      ctrl: true,
      shift: true
    }),
    run: handleCreate3D
  }, {
    id: 'addnode',
    group: '节点',
    title: '添加节点…（打开节点面板）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('a', {
      ctrl: true,
      shift: true
    }),
    run: () => setPaletteOpen(true)
  }, {
    id: 'dupnode',
    group: '节点',
    title: '复制选中节点',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('d', {
      ctrl: true
    }),
    run: handleNodeDuplicate,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'delnode',
    group: '节点',
    title: '删除选中节点',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('delete'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('backspace')],
    run: handleNodeDelete,
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left',
    group: '节点',
    title: '选中节点左移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('left'),
    run: () => nudgeNode(-1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right',
    group: '节点',
    title: '选中节点右移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('right'),
    run: () => nudgeNode(1, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up',
    group: '节点',
    title: '选中节点上移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('up'),
    run: () => nudgeNode(0, 1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down',
    group: '节点',
    title: '选中节点下移 1px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('down'),
    run: () => nudgeNode(0, -1),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-left-10',
    group: '节点',
    title: '选中节点左移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('left', {
      shift: true
    }),
    run: () => nudgeNode(-10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-right-10',
    group: '节点',
    title: '选中节点右移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('right', {
      shift: true
    }),
    run: () => nudgeNode(10, 0),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-up-10',
    group: '节点',
    title: '选中节点上移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('up', {
      shift: true
    }),
    run: () => nudgeNode(0, 10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'nudge-down-10',
    group: '节点',
    title: '选中节点下移 10px',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('down', {
      shift: true
    }),
    run: () => nudgeNode(0, -10),
    when: () => Boolean(selectedNodeId)
  }, {
    id: 'undo',
    group: '编辑',
    title: '撤销',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('z', {
      ctrl: true
    }),
    run: handleUndo
  }, {
    id: 'redo',
    group: '编辑',
    title: '重做',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('z', {
      ctrl: true,
      shift: true
    }), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('y', {
      ctrl: true
    })],
    run: handleRedo
  }, {
    id: 'deselect',
    group: '编辑',
    title: '取消选择 / 关闭浮层',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('esc'),
    run: () => setSelectedNodeId(null)
  }, ...VIEWS.map((view, index) => ({
    id: `view-${view.id}`,
    group: '视图切换',
    title: `切换到 ${view.label}`,
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)(String(index + 1), {
      ctrl: true
    }),
    run: () => setActiveView(view.id)
  })), {
    id: 'save',
    group: '版本控制',
    title: '保存版本并提交（Git）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('s', {
      ctrl: true
    }),
    run: handleQuickSave,
    allowInInput: true
  }, {
    id: 'machine',
    group: '版本控制',
    title: '保存机器码（新建版本标签页）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('m', {
      ctrl: true,
      shift: true
    }),
    run: handleSaveMachine,
    allowInInput: true
  }, {
    id: 'git',
    group: '版本控制',
    title: '打开版本控制面板',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('g', {
      ctrl: true,
      shift: true
    }),
    run: () => setActiveView('vcs')
  }, {
    id: 'palette',
    group: '全局',
    title: '打开命令面板',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('k', {
      ctrl: true
    }),
    run: () => setCommandOpen(true),
    allowInInput: true
  }, {
    id: 'help',
    group: '全局',
    title: '键盘快捷键速查',
    combo: [(0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('f1'), (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('?', {
      shift: true
    })],
    run: () => setHelpOpen(true),
    allowInInput: true
  }, {
    id: 'terminal',
    group: '全局',
    title: terminalOpen ? '关闭终端' : '打开终端（后端命令）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('f2'),
    run: () => setTerminalOpen(open => !open),
    allowInInput: true
  }, {
    id: 'perf',
    group: '全局',
    title: '设置中心（帧率 / 画质 / 编辑器）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('p', {
      ctrl: true,
      shift: true
    }),
    run: () => setPerfOpen(true),
    allowInInput: true
  }, {
    id: 'hub',
    group: '全局',
    title: '扩展中心（内置扩展合集）',
    combo: (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.combo)('e', {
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
  (0,_shortcuts_js__WEBPACK_IMPORTED_MODULE_23__.useShortcuts)(commands);
  const isCodeView = activeView === 'code2d' || activeView === 'code3d';
  const focusBlocks = mode => {
    setActiveView(mode === '3d' ? 'code3d' : 'code2d');
    setFocusCategory(prev => ({
      id: mode === '3d' ? 'floorwarp3d' : 'motion',
      nonce: prev.nonce + 1
    }));
  };
  const activityIds = ['canvas', 'modeler', 'anim', 'code2d', 'vcs', 'stage', 'store'];
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsShell
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsTitlebar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsBrand
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsBrandCube,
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
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsBrandName
  }, "FloorWarp")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].titleDivider
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsTitleSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.SiteLinks, {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsSwitchBtn
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_25__["default"], null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_window_controls_jsx__WEBPACK_IMPORTED_MODULE_30__["default"], null)), menuBar ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].appMenuBarRow
  }, menuBar) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsActivity
  }, activityIds.map(id => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: id,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsActivityBtn, (activeView === id || id === 'code2d' && isCodeView) && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsActivityBtnActive),
    title: VIEWS.find(view => view.id === id).label,
    type: "button",
    onClick: () => setActiveView(id)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(VsIcon, {
    id: id
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsActivitySpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsActivityBtn,
    title: "切换界面模式",
    type: "button",
    onClick: leaveMode
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsIcon,
    height: 18,
    viewBox: "0 0 20 20",
    width: 18
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
    cx: "10",
    cy: "10",
    fill: "none",
    r: "3",
    stroke: "currentColor",
    strokeWidth: "1.5"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M10 2.5v2.4M10 15.1v2.4M2.5 10h2.4M15.1 10h2.4M4.7 4.7l1.7 1.7M13.6 13.6l1.7 1.7M15.3 4.7l-1.7 1.7M6.4 13.6l-1.7 1.7",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeWidth: "1.5"
  })))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsSidebar,
    style: {
      display: activeView === 'stage' ? 'none' : 'flex'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsSideHeader
  }, "资源管理器"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsSideScroll
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.SceneTree, {
    selectedNodeId: selectedNodeId,
    variant: "vscode",
    vm: vm,
    onAddNode: handleAddNode,
    onCreated3D: () => setActiveView('modeler'),
    onRemoveNode: id => {
      if (id === selectedNodeId) setSelectedNodeId(null);
      commitNodes((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.removeNodeCascade)((0,_nodes_js__WEBPACK_IMPORTED_MODULE_10__.getNodes)(vm), id));
    },
    onReparent: handleReparent,
    onRemoveTarget: deleteTargetById,
    onRowMenu: openTreeMenu,
    onSelectNode: setSelectedNodeId
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsMain
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsTabs,
    role: "tablist"
  }, VIEWS.map(view => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    key: view.id,
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsTab, activeView === view.id && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsTabActive),
    role: "tab",
    type: "button",
    "aria-selected": activeView === view.id,
    onClick: () => setActiveView(view.id),
    onContextMenu: event => openViewMenu(event, view)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(VsIcon, {
    id: view.id,
    size: 14
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, view.label))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolGroup
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "命令面板（Ctrl+K）",
    type: "button",
    onClick: () => setCommandOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "command"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "键盘快捷键速查（F1）",
    type: "button",
    onClick: () => setHelpOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "help"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "设置中心（Ctrl+Shift+P）",
    type: "button",
    onClick: () => setPerfOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "settings"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "扩展中心（Ctrl+E）",
    type: "button",
    onClick: () => setHubOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "extensions"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "终端（F2）",
    type: "button",
    onClick: () => setTerminalOpen(true)
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "terminal"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].shellToolBtn,
    title: "返回模式选择",
    type: "button",
    onClick: leaveMode
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "switch"
  })))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsEditor
  }, activeView === 'canvas' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewCol
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTab, canvasFilter === 'all' && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabActive),
    title: "从舞台上所有角色一起看",
    type: "button",
    onClick: () => setCanvasFilter('all')
  }, "全部"), sprites.map(target => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTab, canvasFilter === target.id && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabActive),
    key: target.id,
    title: `只看 ${target.getName()} 名下的节点`,
    type: "button",
    onClick: () => setCanvasFilter(target.id),
    onContextMenu: event => {
      event.preventDefault();
      event.stopPropagation();
      openTreeMenu(event, {
        type: 'sprite',
        id: target.id,
        name: target.getName()
      });
    }
  }, target.getName())), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabSpacer
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.Canvas2D, {
    focusSpriteId: canvasFilter === 'all' ? null : canvasFilter,
    selectedNodeId: selectedNodeId,
    vm: vm,
    onAfterDrag: triggerResize,
    onCanvasMenu: openCanvasMenu,
    onCreateNode: handleAddNode,
    onMoveNode: handleNodeMove,
    onSelectNode: setSelectedNodeId
  }))) : null, activeView === 'modeler' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, editingIs3D ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].modelerHost
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_modeler_modeler_jsx__WEBPACK_IMPORTED_MODULE_7__["default"], {
    key: editing.id,
    targetId: editing.id,
    vm: vm
  })) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.Modeler3DLanding, {
    vm: vm
  })) : null, activeView === 'anim' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_animation_timeline_jsx__WEBPACK_IMPORTED_MODULE_18__["default"], {
    targetId: editingId || '',
    vm: vm
  })) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewCol,
    style: {
      display: isCodeView ? 'flex' : 'none'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabBar
  }, codeTabs.map(id => {
    const target = targets.find(item => item.id === id);
    const isCurrent = editingId === id;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTab, isCurrent && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabActive),
      key: id,
      title: target ? `${target.getName()} 的代码` : id,
      type: "button",
      onClick: () => openCodeTab(id)
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabLabel
    }, target ? target.getName() : '已删除的角色'), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabClose,
      role: "button",
      tabIndex: -1,
      title: "关闭这个代码标签（不会删除角色）",
      onClick: event => {
        event.stopPropagation();
        setCodeTabs(prev => prev.filter(item => item !== id));
      }
    }, "×"));
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabAdd,
    title: "把当前编辑的角色加进标签条",
    type: "button",
    onClick: () => editingId && openCodeTab(editingId)
  }, "＋"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabAdd,
    title: "把当前代码保存成机器码版本",
    type: "button",
    onClick: handleSaveMachine
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "extensions"
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsCodeBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].segmented
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].segBtn, activeView === 'code2d' && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].segBtnActive),
    title: "跳到 2D 积木分类",
    type: "button",
    onClick: () => focusBlocks('2d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.NodeGlyph, {
    color: "#4c97ff",
    kind: "sprite2d",
    size: 13
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].segBtn, activeView === 'code3d' && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].segBtnActive3d),
    title: "跳到 3D 积木分类",
    type: "button",
    onClick: () => focusBlocks('3d')
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.CubeGlyph, {
    size: 14
  }))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockTarget
  }, editingName), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockBtnAccent,
    title: "添加扩展",
    type: "button",
    onClick: () => setActiveView('store')
  }, "＋")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsCodeBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].blocksHost,
    style: {
      display: isCodeView ? 'block' : 'none'
    }
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_containers_blocks_jsx__WEBPACK_IMPORTED_MODULE_4__["default"], {
    focusCategory: focusCategory,
    canUseCloud: canUseCloud,
    grow: 1,
    isVisible: isCodeView,
    options: {
      media: `${basePath}static/${theme.getBlocksMediaFolder()}/`
    },
    stageSize: "large",
    onOpenCustomExtensionModal: onOpenCustomExtensionModal,
    theme: theme,
    vm: vm
  })))), activeView === 'stage' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageArea
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageTabsRow,
    onContextMenu: openStageMenu
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTab, stageTabId === 'live' && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabActive),
    title: "当前代码的实时舞台",
    type: "button",
    onClick: () => setStageTabId('live')
  }, "当前版本"), versions.map(version => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTab, stageTabId === version.id && _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabActive),
    key: version.id,
    title: `${version.name} · ${version.time} 保存`,
    type: "button",
    onClick: () => setStageTabId(version.id),
    onContextMenu: event => openVersionMenu(event, version)
  }, version.name)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].subTabSpacer
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullView
  }, (() => {
    const current = stageTabId === 'live' ? null : versions.find(item => item.id === stageTabId) || versions[versions.length - 1] || null;
    if (!current) return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.StageView, {
      mode: "fill",
      vm: vm
    });
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_version_stage_jsx__WEBPACK_IMPORTED_MODULE_26__["default"], {
      active: true,
      key: current.id,
      onRemove: handleRemoveVersion,
      project: current.json,
      version: current
    });
  })(), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullBar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullBtn,
    title: "退出放大（Esc）",
    type: "button",
    onClick: () => setActiveView('canvas')
  }, "⤡"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullBtnPrimary,
    title: "运行项目",
    type: "button",
    onClick: handleRun
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "play"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullBtn,
    title: "停止项目",
    type: "button",
    onClick: handleStop
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "stop"
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullBtn,
    title: "保存机器码（新建版本标签）",
    type: "button",
    onClick: handleSaveMachine
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_topbar_icons_jsx__WEBPACK_IMPORTED_MODULE_13__["default"], {
    name: "extensions"
  })), running ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageFullTag
  }, "运行中") : null))) : null, activeView === 'store' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.StorePanel, {
    vm: vm,
    onOpenLibrary: onExtensionButtonClick
  })) : null, activeView === 'ztodo' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_ztodo_ztodo_jsx__WEBPACK_IMPORTED_MODULE_27__["default"], {
    vm: vm
  })) : null, activeView === 'sonar' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_sonar_sonar_jsx__WEBPACK_IMPORTED_MODULE_28__["default"], {
    vm: vm
  })) : null, activeView === 'vcs' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsViewFill
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_file_project_panel_jsx__WEBPACK_IMPORTED_MODULE_12__["default"], {
    vm: vm,
    onAskSonar: () => setActiveView('sonar')
  })) : null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("aside", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsRight,
    style: {
      display: activeView === 'store' || activeView === 'vcs' || activeView === 'ztodo' || activeView === 'sonar' || activeView === 'stage' ? 'none' : 'flex'
    }
  }, activeView !== 'stage' && activeView !== 'store' && activeView !== 'ztodo' && activeView !== 'sonar' ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageDock
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockHeader,
    onContextMenu: openStageMenu
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockTitle
  }, "舞台预览"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockSpacer
  }), running ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].runningDot
  }, "运行中") : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockBtn,
    title: "放大舞台（占满整个界面）",
    type: "button",
    onClick: () => setActiveView('stage')
  }, "⛶")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].stageDockBody
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.StageView, {
    hud: true,
    vm: vm
  }))) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].inspectorDock
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockHeader
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockTitle
  }, "检查器"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].dockSpacer
  })), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].inspectorScroll
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.Inspector, {
    node: selectedNode,
    vm: vm,
    nodes: nodes,
    sprites: (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.getTargets)(vm).filter(target => !target.isStage).map(target => ({
      id: target.id,
      name: target.getName()
    })),
    onNodeChange: handleNodeChange,
    onNodeDelete: handleNodeDelete,
    onNodeDuplicate: handleNodeDuplicate,
    onNodeReparent: handleReparent,
    onSelectNode: setSelectedNodeId
  }))))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsStatusbar
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsStatusItem
  }, "⎇ main"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsStatusItem
  }, "角色 ", sprites.length, " · 节点 ", nodes.length, " · 积木 ", (0,_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.countTargetBlocks)(editing)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].tabActionBtn,
    disabled: !historyRef.current.canUndo,
    title: "撤销（Ctrl+Z）",
    type: "button",
    onClick: handleUndo
  }, "↶"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].tabActionBtn,
    disabled: !historyRef.current.canRedo,
    title: "重做（Ctrl+Shift+Z）",
    type: "button",
    onClick: handleRedo
  }, "↷"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsStatusSpacer
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_32__["default"].vsStatusItem
  }, running ? '● 运行中' : '已停止')), paletteOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_shell_common_jsx__WEBPACK_IMPORTED_MODULE_31__.NodePalette, {
    onClose: () => setPaletteOpen(false),
    onPick: kind => handleAddNode(kind)
  }) : null, commandOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_21__.CommandPalette, {
    commands: commands,
    onClose: () => setCommandOpen(false)
  }) : null, helpOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_21__.ShortcutHelp, {
    commands: commands,
    onClose: () => setHelpOpen(false)
  }) : null, terminalOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_terminal_jsx__WEBPACK_IMPORTED_MODULE_24__["default"], {
    onClose: () => setTerminalOpen(false)
  }) : null, perfOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_performance_jsx__WEBPACK_IMPORTED_MODULE_22__["default"], {
    vm: vm,
    onClose: () => setPerfOpen(false)
  }) : null, hubOpen ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_extension_hub_jsx__WEBPACK_IMPORTED_MODULE_19__["default"], {
    vm: vm,
    onClose: () => setHubOpen(false)
  }) : null, ctxMenu.node, renameState ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_context_menu_jsx__WEBPACK_IMPORTED_MODULE_16__.PromptDialog, {
    label: renameState.label,
    onCancel: () => setRenameState(null),
    onConfirm: renameState.onConfirm,
    placeholder: renameState.placeholder,
    title: renameState.title,
    value: renameState.value
  }) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_overlays_jsx__WEBPACK_IMPORTED_MODULE_21__.Toast, {
    toast: toast
  }));
};
VSCodeShell.propTypes = {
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
VSCodeShell.defaultProps = {
  basePath: './',
  theme: _lib_themes__WEBPACK_IMPORTED_MODULE_6__.Theme.light,
  onSwitchMode: () => {}
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (VSCodeShell);

/***/ }

}]);
//# sourceMappingURL=src_floorwarp_shell_vscode-shell_jsx.js.map