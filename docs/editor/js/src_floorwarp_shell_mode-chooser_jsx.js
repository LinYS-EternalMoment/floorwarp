"use strict";
(Array.isArray(self["webpackChunkfloorwarp_gui"]) ? self["webpackChunkfloorwarp_gui"] : (self["webpackChunkfloorwarp_gui"] = [])).push([["src_floorwarp_shell_mode-chooser_jsx"],{

/***/ "./src/floorwarp/shell/mode-chooser.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/mode-chooser.jsx ***!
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
/* harmony import */ var _ui_mode_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ./ui-mode.js */ "./src/floorwarp/shell/ui-mode.js");
/* harmony import */ var _theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./theme-toggle.jsx */ "./src/floorwarp/shell/theme-toggle.jsx");
/* harmony import */ var _window_controls_jsx__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ./window-controls.jsx */ "./src/floorwarp/shell/window-controls.jsx");
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");








const Logo = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserLogo,
  viewBox: "0 0 48 48"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M24 4 42 14.5v19L24 44 6 33.5v-19z",
  fill: "#855cd6"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M24 4 42 14.5 24 25 6 14.5z",
  fill: "#b39ded"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M24 25v19L6 33.5v-19z",
  fill: "#6a42b8"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M24 25 42 14.5v19L24 44z",
  fill: "#714eb6"
}));
const MockTurboWarp = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mock, _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockTurbo)
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockTurboBar
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockTurboBody
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockTurboLeft
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockCategoryCol
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    background: '#4c97ff'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    background: '#9966ff'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    background: '#cf63cf'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    background: '#ffab19'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    background: '#5cb1d6'
  }
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlocks
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlock,
  style: {
    background: '#ffab19',
    width: '70%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlock,
  style: {
    background: '#4c97ff',
    width: '52%',
    marginLeft: 10
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlock,
  style: {
    background: '#9966ff',
    width: '60%',
    marginLeft: 10
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlock,
  style: {
    background: '#4c97ff',
    width: '44%',
    marginLeft: 10
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockBlock,
  style: {
    background: '#ffab19',
    width: '64%'
  }
}))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockTurboRight
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockStage
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSprite
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSprite, _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSpriteOrange)
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSpriteRow
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null)))));
const MockVSCode = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mock, _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVs)
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsBar
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsBody
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsActivity
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsSide
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '55%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '72%',
    marginLeft: 6
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '60%',
    marginLeft: 6
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '68%',
    marginLeft: 6
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '48%',
    marginLeft: 6
  }
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsMain
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsTabs
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsTabActive
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsEditor
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '58%',
    background: '#ffab19'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '40%',
    marginLeft: 12,
    background: '#4c97ff'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '50%',
    marginLeft: 12,
    background: '#9966ff'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '34%',
    background: '#ffab19'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '46%',
    marginLeft: 12,
    background: '#4c97ff'
  }
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockVsStatus
}))));
const MockGodot = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mock, _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodot)
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotTop
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotTabActive
}, "2D"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "3D"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "代码"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "舞台"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", null, "商店")), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotBody
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotLeft
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '70%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '86%',
    marginLeft: 5
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '64%',
    marginLeft: 5
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '78%',
    marginLeft: 5
  }
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotCenter
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotCanvas
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSprite
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSprite, _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSpriteOrange)
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotCode
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '55%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '38%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '46%'
  }
}))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotRight
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockStage
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockSprite
})), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
  className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].mockGodotInspector
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '70%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '52%'
  }
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
  style: {
    width: '62%'
  }
})))));
const MODE_ORDER = ['godot', 'turbowarp', 'vscode'];
const MODE_MOCKS = {
  turbowarp: MockTurboWarp,
  vscode: MockVSCode,
  godot: MockGodot
};
const ModeChooser = ({
  onChoose
}) => {
  const lastMode = (0,_ui_mode_js__WEBPACK_IMPORTED_MODULE_3__.getLastUiMode)();
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooser
  }, (0,_desktop_js__WEBPACK_IMPORTED_MODULE_6__.isDesktop)() ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].desktopDragBar
  }) : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserTopRight
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_theme_toggle_jsx__WEBPACK_IMPORTED_MODULE_4__["default"], null), (0,_desktop_js__WEBPACK_IMPORTED_MODULE_6__.isDesktop)() ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(_window_controls_jsx__WEBPACK_IMPORTED_MODULE_5__["default"], {
    variant: "light"
  }) : null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserGlow
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserPanel
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserBrand
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Logo, null), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserBrandName
  }, "FloorWarp"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserBrandTag
  }, "3D 积木编辑器 · 2D 画布 / 3D 视口 / 代码 / 舞台"))), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("h1", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserTitle
  }, "选择界面模式"), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
    className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCards
  }, MODE_ORDER.map(id => {
    const info = _ui_mode_js__WEBPACK_IMPORTED_MODULE_3__.MODE_INFO[id];
    const Mock = MODE_MOCKS[id];
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      key: id,
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCard, id === 'godot' && _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardFeatured, lastMode === id && _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardLast),
      type: "button",
      onClick: () => onChoose(id)
    }, lastMode === id ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("span", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserLastBadge
    }, "上次使用") : null, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardPreview
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(Mock, null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardBody
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardTitle
    }, info.title), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_7__["default"].chooserCardSubtitle
    }, info.subtitle)));
  }))));
};
ModeChooser.propTypes = {
  onChoose: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (ModeChooser);

/***/ },

/***/ "./src/floorwarp/shell/theme-toggle.jsx"
/*!**********************************************!*\
  !*** ./src/floorwarp/shell/theme-toggle.jsx ***!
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
/* harmony import */ var react_redux__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! react-redux */ "./node_modules/react-redux/es/index.js");
/* harmony import */ var _lib_themes__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ../../lib/themes */ "./src/lib/themes/index.js");
/* harmony import */ var _lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__ = __webpack_require__(/*! ../../lib/themes/themePersistance */ "./src/lib/themes/themePersistance.js");
/* harmony import */ var _settings_js__WEBPACK_IMPORTED_MODULE_6__ = __webpack_require__(/*! ./settings.js */ "./src/floorwarp/shell/settings.js");
/* harmony import */ var _reducers_theme__WEBPACK_IMPORTED_MODULE_7__ = __webpack_require__(/*! ../../reducers/theme */ "./src/reducers/theme.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_8__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");










/**
 * 浅色 / 深色外观切换按钮（A9 增强：支持「跟随系统」三态循环）。
 * 单击循环：浅色 → 深色 → 跟随系统 → 浅色…
 * 主题存放在 Redux（scratchGui.theme.theme），并由 TWThemeManagerHOC 应用到 :root 变量，
 * 因此三种外壳与 TurboWarp 原生界面会同时切换。
 */
const ThemeToggle = ({
  theme,
  onChangeTheme,
  className
}) => {
  const following = Boolean((0,_settings_js__WEBPACK_IMPORTED_MODULE_6__.getSetting)('followSystemTheme'));
  const dark = theme.gui === 'dark';

  // 跟随系统开启时监听系统深浅变化，实时切换
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (!following) return undefined;
    const query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (!query || !query.addEventListener) return undefined;
    const listener = () => onChangeTheme((0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.systemPreferencesTheme)());
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, [following, onChangeTheme]);

  // 跟随系统刚开启时立刻应用系统偏好（其它窗口 / 设置中心打开的开关也会同步）
  react__WEBPACK_IMPORTED_MODULE_2__.useEffect(() => {
    if (following) onChangeTheme((0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.systemPreferencesTheme)());
  }, [following, onChangeTheme]);
  const handleClick = () => {
    // 从「跟随系统」点击 → 先切回手动模式，再沿用当前实际外观的反面作为新选择
    if (following) (0,_settings_js__WEBPACK_IMPORTED_MODULE_6__.setSetting)('followSystemTheme', false);
    const next = theme.set('gui', dark ? 'light' : 'dark');
    (0,_lib_themes_themePersistance__WEBPACK_IMPORTED_MODULE_5__.persistTheme)(next);
    onChangeTheme(next);
  };
  return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
    className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_8__["default"].themeToggle, className),
    title: following ? `外观跟随系统（当前${dark ? '深色' : '浅色'}），点击改为手动切换` : dark ? '切换到浅色外观' : '切换到深色外观',
    type: "button",
    onClick: handleClick
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
    height: "15",
    viewBox: "0 0 20 20",
    width: "15"
  }, following ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("g", {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
    cx: "10",
    cy: "10",
    r: "7.4"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M10 2.6a7.4 7.4 0 0 0 0 14.8z",
    fill: "currentColor",
    stroke: "none"
  })) : dark ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("g", {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeWidth: "1.6"
  }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("circle", {
    cx: "10",
    cy: "10",
    r: "3.6"
  }), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3"
  })) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
    d: "M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2z",
    fill: "currentColor"
  })));
};
ThemeToggle.propTypes = {
  className: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().string),
  onChangeTheme: (prop_types__WEBPACK_IMPORTED_MODULE_1___default().func).isRequired,
  theme: prop_types__WEBPACK_IMPORTED_MODULE_1___default().instanceOf(_lib_themes__WEBPACK_IMPORTED_MODULE_4__.Theme)
};
ThemeToggle.defaultProps = {
  theme: _lib_themes__WEBPACK_IMPORTED_MODULE_4__.Theme.light
};
const mapStateToProps = state => ({
  theme: state.scratchGui.theme.theme
});
const mapDispatchToProps = dispatch => ({
  onChangeTheme: theme => dispatch((0,_reducers_theme__WEBPACK_IMPORTED_MODULE_7__.setTheme)(theme))
});
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = ((0,react_redux__WEBPACK_IMPORTED_MODULE_3__.connect)(mapStateToProps, mapDispatchToProps)(ThemeToggle));

/***/ },

/***/ "./src/floorwarp/shell/window-controls.jsx"
/*!*************************************************!*\
  !*** ./src/floorwarp/shell/window-controls.jsx ***!
  \*************************************************/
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
/* harmony import */ var _desktop_js__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../desktop.js */ "./src/floorwarp/desktop.js");
/* harmony import */ var _shell_css__WEBPACK_IMPORTED_MODULE_4__ = __webpack_require__(/*! ./shell.css */ "./src/floorwarp/shell/shell.css");





const MinimizeIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "currentColor",
  height: "1",
  width: "8",
  x: "1",
  y: "4.5"
}));
const MaximizeIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "none",
  height: "7",
  stroke: "currentColor",
  strokeWidth: "1",
  width: "7",
  x: "1.5",
  y: "1.5"
}));

/** 已最大化时显示「还原」图标：两个叠起来的小方块 */
const RestoreIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("rect", {
  fill: "none",
  height: "6",
  stroke: "currentColor",
  strokeWidth: "1",
  width: "6",
  x: "1",
  y: "3"
}), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M3 3V1.5h5.5V7H7",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1"
}));
const CloseIcon = () => /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("svg", {
  height: "10",
  viewBox: "0 0 10 10",
  width: "10"
}, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("path", {
  d: "M1.5 1.5 8.5 8.5M8.5 1.5 1.5 8.5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.2"
}));

/**
 * 桌面版窗口按钮（最小化 / 最大化-还原 / 关闭）。
 *
 * 3.8.1 起不再依赖 React 的事件委托：直接给按钮挂原生 click 监听。
 * 之前顶栏被登记成系统拖拽区，点击在命中测试阶段就被吞掉，
 * 现在顶栏改成 no-drag，再加上原生监听，两条路都通。
 */
class WindowControls extends react__WEBPACK_IMPORTED_MODULE_2__.Component {
  constructor(props) {
    super(props);
    this.state = {
      maximized: false
    };
    this.api = null;
    this.minRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.maxRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.closeRef = /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createRef();
    this.handleMinimize = this.handleMinimize.bind(this);
    this.handleMaximize = this.handleMaximize.bind(this);
    this.handleClose = this.handleClose.bind(this);
  }
  componentDidMount() {
    const api = (0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.desktopWindow)();
    if (!api) return;
    this.api = api;
    if (this.minRef.current) this.minRef.current.addEventListener('click', this.handleMinimize);
    if (this.maxRef.current) this.maxRef.current.addEventListener('click', this.handleMaximize);
    if (this.closeRef.current) this.closeRef.current.addEventListener('click', this.handleClose);
    if (api.state) {
      api.state().then(state => {
        if (state && typeof state.maximized === 'boolean') this.setState({
          maximized: state.maximized
        });
      }).catch(() => {});
    }
    if (api.onState) {
      this.unsubscribe = api.onState(state => {
        if (state && typeof state.maximized === 'boolean') this.setState({
          maximized: state.maximized
        });
      });
    }
  }
  componentWillUnmount() {
    if (this.minRef.current) this.minRef.current.removeEventListener('click', this.handleMinimize);
    if (this.maxRef.current) this.maxRef.current.removeEventListener('click', this.handleMaximize);
    if (this.closeRef.current) this.closeRef.current.removeEventListener('click', this.handleClose);
    if (this.unsubscribe) this.unsubscribe();
  }
  handleMinimize() {
    if (this.api) this.api.minimize();
  }
  handleMaximize() {
    if (this.api) this.api.maximize();
  }
  handleClose() {
    if (this.api) this.api.close();
  }
  render() {
    if (!(0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.isDesktop)() || !(0,_desktop_js__WEBPACK_IMPORTED_MODULE_3__.desktopWindow)()) return null;
    const {
      variant
    } = this.props;
    const {
      maximized
    } = this.state;
    return /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("div", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winControls, variant === 'light' && _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winControlsLight)
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn,
      ref: this.minRef,
      title: "最小化",
      type: "button"
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(MinimizeIcon, null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn,
      ref: this.maxRef,
      title: maximized ? '向下还原' : '最大化',
      type: "button"
    }, maximized ? /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(RestoreIcon, null) : /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(MaximizeIcon, null)), /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement("button", {
      className: classnames__WEBPACK_IMPORTED_MODULE_0___default()(_shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtn, _shell_css__WEBPACK_IMPORTED_MODULE_4__["default"].winBtnClose),
      ref: this.closeRef,
      title: "关闭",
      type: "button"
    }, /*#__PURE__*/react__WEBPACK_IMPORTED_MODULE_2__.createElement(CloseIcon, null)));
  }
}
WindowControls.propTypes = {
  variant: prop_types__WEBPACK_IMPORTED_MODULE_1___default().oneOf(['light', 'dark'])
};
WindowControls.defaultProps = {
  variant: 'dark'
};
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (WindowControls);

/***/ }

}]);
//# sourceMappingURL=src_floorwarp_shell_mode-chooser_jsx.js.map