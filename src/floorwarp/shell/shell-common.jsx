import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import Stage from '../../containers/stage.jsx';
import {isRendererSupported} from '../../lib/tw-environment-support-prober';
import {emptySprite} from '../../lib/empty-assets';
import getCostumeUrl from '../../lib/get-costume-url';
import {
    api,
    create3DSprite,
    get3DData,
    getCurrentModel,
    getState,
    is3DTarget,
    notify
} from '../engine.js';
import {PRIMITIVE_DEFINITIONS} from '../model.js';
import {
    NODE_CATEGORIES,
    NODE_KINDS,
    getKindDefaults,
    getNodeKindDef,
    getNodes,
    getSpriteWorldMap,
    isNodeDescendant,
    walkNodeTree
} from '../nodes.js';
import styles from './shell.css';
import StageHud from './stage-hud.jsx';
import {mountSonar} from '../sonar/sonar.jsx';
import {spriteUpload} from '../../lib/file-uploader.js';
import {FLOORWARP_EXTENSION_ITEMS} from '../extensions/catalog.js';

// 三套外壳都引用了本文件：模块加载完后把 Sonar 悬浮球挂到 body 上
if (typeof window !== 'undefined') {
    const startBalls = () => {
        setTimeout(mountSonar, 1200);
    };
    if (document.readyState === 'complete' || document.readyState === 'interactive') startBalls();
    else window.addEventListener('DOMContentLoaded', startBalls);
}

export const STAGE_WIDTH = 480;
export const STAGE_HEIGHT = 360;

/** 统计某个角色当前挂了多少积木（不含影子积木） */
export const countTargetBlocks = target => {
    const blocks = target && target.blocks && target.blocks._blocks;
    if (!blocks) return 0;
    return Object.keys(blocks).filter(id => blocks[id] && !blocks[id].shadow).length;
};

export const getTargets = vm => (
    vm && vm.runtime && Array.isArray(vm.runtime.targets) ? vm.runtime.targets : []
);

export const getEditingTarget = vm => (vm && vm.editingTarget) || null;

export const round2 = value => Math.round((Number(value) || 0) * 100) / 100;

export const isEditableElement = el => {
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

export const isInsideBlocks = el => Boolean(el && el.closest && (
    el.closest('.blocklySvg') ||
    el.closest('.blocklyWidgetDiv') ||
    el.closest('.blocklyTooltipDiv') ||
    el.closest('.injectionDiv')
));

export const getCostumeVisual = target => {
    try {
        const costumes = target.getCostumes();
        if (!costumes || !costumes.length) return {url: '', width: 80, height: 80, centerX: 40, centerY: 40};
        const index = Math.max(0, Math.min(costumes.length - 1, target.currentCostume || 0));
        const costume = costumes[index];
        const asset = costume && costume.asset;
        if (!asset) return {url: '', width: 80, height: 80, centerX: 40, centerY: 40};
        const url = getCostumeUrl(asset);
        // bitmapResolution：位图造型的像素 / 舞台单位比例，SVG 恒为 1
        const resolution = Number(costume.bitmapResolution) > 0 ? Number(costume.bitmapResolution) : 1;
        let width = 80;
        let height = 80;
        if (Array.isArray(asset.size) && asset.size[0] > 0 && asset.size[1] > 0) {
            [width, height] = asset.size;
        }
        width = Math.min(800, Math.max(8, width)) / resolution;
        height = Math.min(800, Math.max(8, height)) / resolution;
        // 造型的旋转中心决定角色 x/y 落在图片的哪个位置，用它做锚点才不会整体偏掉
        const centerX = Number.isFinite(Number(costume.rotationCenterX)) ?
            Number(costume.rotationCenterX) / resolution : width / 2;
        const centerY = Number.isFinite(Number(costume.rotationCenterY)) ?
            Number(costume.rotationCenterY) / resolution : height / 2;
        return {
            url,
            width,
            height,
            centerX: Math.max(0, Math.min(width, centerX)),
            centerY: Math.max(0, Math.min(height, centerY))
        };
    } catch (e) {
        return {url: '', width: 80, height: 80, centerX: 40, centerY: 40};
    }
};

export const create2DSprite = vm => {
    const targets = getTargets(vm);
    const names = new Set(targets.map(t => t.getName && t.getName()));
    let index = 1;
    while (names.has(`角色 ${index}`)) index++;
    const known = new Set(targets.map(t => t.id));
    const item = emptySprite(`角色 ${index}`, 'Pop', '造型1');
    return vm.addSprite(JSON.stringify(item)).then(() => {
        const created = getTargets(vm).find(t => !t.isStage && !known.has(t.id));
        if (created) vm.setEditingTarget(created.id);
        vm.emitTargetsUpdate();
        return created;
    });
};

export const create3DSpriteOfShape = (vm, shape) => {
    const targets = getTargets(vm);
    const names = new Set(targets.map(t => t.getName && t.getName()));
    let index = 1;
    while (names.has(`3D 角色 ${index}`)) index++;
    return create3DSprite(vm, {shape, name: `3D 角色 ${index}`});
};

export const useVmEvents = (vm, events) => {
    const [, setTick] = React.useState(0);
    React.useEffect(() => {
        let alive = true;
        const bump = () => {
            if (alive) setTick(tick => (tick + 1) % 1000000);
        };
        events.forEach(name => vm.on(name, bump));
        return () => {
            alive = false;
            events.forEach(name => vm.off(name, bump));
        };
    }, [vm]);
};

/* ------------------------------------------------------------------ */
/* Glyphs                                                              */
/* ------------------------------------------------------------------ */

export const CubeGlyph = ({size = 18}) => (
    <svg height={size} viewBox="0 0 24 24" width={size}>
        <path d="M12 2 21 7.5v9L12 22 3 16.5v-9z" fill="#855cd6" />
        <path d="M12 2 21 7.5 12 13 3 7.5z" fill="#b39ded" />
        <path d="M12 13v9L3 16.5v-9z" fill="#6a42b8" />
    </svg>
);

CubeGlyph.propTypes = {size: PropTypes.number};

export const NodeGlyph = ({kind = 'empty', color = '#4c9aff', size = 14}) => {
    const common = {width: size, height: size, viewBox: '0 0 16 16'};
    switch (kind) {
    case 'rect':
        return (
            <svg {...common}>
                <rect fill={color} height="9" rx="2" width="12" x="2" y="3.5" />
            </svg>
        );
    case 'circle':
        return (
            <svg {...common}>
                <circle cx="8" cy="8" fill={color} r="5.5" />
            </svg>
        );
    case 'sprite2d':
        return (
            <svg {...common}>
                <rect fill={color} height="11" rx="2" width="12" x="2" y="2.5" />
                <path d="M3.6 11 7 7.4l2 2 1.6-1.6 2 2.4" fill="none" stroke="#ffffff" strokeLinejoin="round" strokeWidth="1.2" />
            </svg>
        );
    case 'label':
        return (
            <svg {...common}>
                <rect fill="none" height="11" rx="2" stroke={color} strokeWidth="1.4" width="12" x="2" y="2.5" />
                <path d="M5 5.5h6M8 5.5v5" stroke={color} strokeLinecap="round" strokeWidth="1.5" />
            </svg>
        );
    case 'button':
        return (
            <svg {...common}>
                <rect fill={color} height="8" rx="2.5" width="12" x="2" y="4" />
                <path d="M5.5 8h5" stroke="#ffffff" strokeLinecap="round" strokeWidth="1.4" />
            </svg>
        );
    case 'progress':
        return (
            <svg {...common}>
                <rect fill="none" height="6" rx="3" stroke={color} strokeWidth="1.3" width="13" x="1.5" y="5" />
                <rect fill={color} height="3.2" rx="1.6" width="7" x="2.6" y="6.4" />
            </svg>
        );
    case 'audio':
        return (
            <svg {...common}>
                <path d="M3 6.2h2.2L8 3.8v8.4L5.2 9.8H3z" fill={color} />
                <path d="M10 5.4a3.4 3.4 0 0 1 0 5.2M12 3.6a6 6 0 0 1 0 8.8" fill="none" stroke={color} strokeLinecap="round" strokeWidth="1.3" />
            </svg>
        );
    case 'timer':
        return (
            <svg {...common}>
                <circle cx="8" cy="8.6" fill="none" r="5.3" stroke={color} strokeWidth="1.4" />
                <path d="M8 5.8v3l2 1.4M6 1.8h4" fill="none" stroke={color} strokeLinecap="round" strokeWidth="1.3" />
            </svg>
        );
    case 'camera2d':
        return (
            <svg {...common}>
                <rect fill="none" height="8" rx="2" stroke={color} strokeWidth="1.4" width="12" x="2" y="4.5" />
                <circle cx="8" cy="8.5" fill={color} r="2.2" />
                <path d="M5.4 4.5 6.4 2.8h3.2l1 1.7" fill="none" stroke={color} strokeWidth="1.3" />
            </svg>
        );
    case 'marker':
        return (
            <svg {...common}>
                <circle cx="8" cy="8" fill="none" r="3.4" stroke={color} strokeWidth="1.3" />
                <path d="M8 1.8v3.4M8 10.8v3.4M1.8 8h3.4M10.8 8h3.4" stroke={color} strokeLinecap="round" strokeWidth="1.3" />
            </svg>
        );
    case 'area2d':
        return (
            <svg {...common}>
                <rect fill="none" height="10" rx="2" stroke={color} strokeDasharray="2.6 1.8" strokeWidth="1.4" width="12" x="2" y="3" />
                <path d="M8 5.6v4.8M5.6 8h4.8" stroke={color} strokeLinecap="round" strokeWidth="1.2" />
            </svg>
        );
    case 'characterbody':
        return (
            <svg {...common}>
                <circle cx="8" cy="4.4" fill={color} r="2.4" />
                <path d="M5.6 7.2h4.8c1.4 0 2.4 1 2.4 2.4v3H3.2v-3c0-1.4 1-2.4 2.4-2.4z" fill={color} />
            </svg>
        );
    case 'particles':
        return (
            <svg {...common}>
                <circle cx="5" cy="5" fill={color} r="1.5" />
                <circle cx="10.6" cy="4.2" fill={color} opacity="0.7" r="1.1" />
                <circle cx="11.4" cy="9.6" fill={color} r="1.7" />
                <circle cx="5.6" cy="10.8" fill={color} opacity="0.55" r="1" />
                <circle cx="8" cy="7.6" fill={color} opacity="0.85" r="1.2" />
            </svg>
        );
    case 'light2d':
        return (
            <svg {...common}>
                <circle cx="8" cy="8" fill={color} r="3.4" />
                <path d="M8 1.4v2M8 12.6v2M1.4 8h2M12.6 8h2M3.3 3.3l1.4 1.4M11.3 11.3l1.4 1.4M12.7 3.3l-1.4 1.4M4.7 11.3l-1.4 1.4" stroke={color} strokeLinecap="round" strokeWidth="1.2" />
            </svg>
        );
    case 'line2d':
        return (
            <svg {...common}>
                <path d="M3 12.4 13 3.6" stroke={color} strokeLinecap="round" strokeWidth="1.6" />
                <circle cx="3" cy="12.4" fill={color} r="1.6" />
                <circle cx="13" cy="3.6" fill={color} r="1.6" />
            </svg>
        );
    case 'polygon2d':
        return (
            <svg {...common}>
                <path d="M8 1.6 13.6 4.9v6.2L8 14.4 2.4 11.1V4.9z" fill="none" stroke={color} strokeLinejoin="round" strokeWidth="1.4" />
                <circle cx="8" cy="8" fill={color} r="1.3" />
            </svg>
        );
    default:
        return (
            <svg {...common}>
                <path
                    d="M8 1.8 14.2 8 8 14.2 1.8 8z"
                    fill="none"
                    stroke={color}
                    strokeDasharray="2.4 1.8"
                    strokeWidth="1.4"
                />
                <circle cx="8" cy="8" fill={color} r="1.6" />
            </svg>
        );
    }
};

NodeGlyph.propTypes = {
    color: PropTypes.string,
    kind: PropTypes.string,
    size: PropTypes.number
};

/* ------------------------------------------------------------------ */
/* Godot 风格「创建节点」对话框                                          */
/* ------------------------------------------------------------------ */

export const NodePalette = ({onPick, onClose}) => {
    const [query, setQuery] = React.useState('');
    const keyword = query.trim().toLowerCase();
    const groups = NODE_CATEGORIES.map(category => ({
        ...category,
        kinds: NODE_KINDS.filter(kind => (
            kind.category === category.id &&
            (!keyword || `${kind.label} ${kind.short}`.toLowerCase().includes(keyword))
        ))
    })).filter(group => group.kinds.length);
    const pick = id => {
        if (onPick) onPick(id);
        if (onClose) onClose();
    };
    return (
        <div className={styles.nodePaletteBackdrop} onPointerDown={onClose}>
            <div
                className={styles.nodePalette}
                role="dialog"
                onPointerDown={event => event.stopPropagation()}
            >
                <div className={styles.nodePaletteHeader}>
                    <span className={styles.nodePaletteTitle}>创建新节点</span>
                    <button className={styles.nodePaletteClose} title="关闭" type="button" onClick={onClose}>×</button>
                </div>
                <input
                    autoFocus
                    className={styles.nodePaletteSearch}
                    placeholder="搜索节点（例如 音频 / Timer / 灯光）"
                    type="text"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                />
                <div className={styles.nodePaletteScroll}>
                    {groups.map(group => (
                        <div key={group.id} className={styles.nodePaletteGroup}>
                            <div className={styles.nodePaletteGroupTitle}>{group.label}</div>
                            {group.kinds.map(kind => (
                                <button
                                    key={kind.id}
                                    className={styles.nodePaletteItem}
                                    type="button"
                                    onClick={() => pick(kind.id)}
                                >
                                    <span className={styles.nodePaletteIcon}>
                                        <NodeGlyph color={kind.color} kind={kind.id} size={18} />
                                    </span>
                                    <span className={styles.nodePaletteItemText}>
                                        <span className={styles.nodePaletteItemName}>{kind.label}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    ))}
                    {!groups.length ? <div className={styles.nodePaletteEmpty}>没有匹配的节点</div> : null}
                </div>
            </div>
        </div>
    );
};

NodePalette.propTypes = {
    onPick: PropTypes.func.isRequired,
    onClose: PropTypes.func
};

NodePalette.defaultProps = {
    onClose: () => {}
};

/* ------------------------------------------------------------------ */
/* 节点交互辅助（音频试听 / 按钮广播）                                    */
/* ------------------------------------------------------------------ */

const getAudioContext = () => {
    if (typeof window === 'undefined') return null;
    if (!window.__fwAudioContext) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            window.__fwAudioContext = new Ctx();
        } catch (e) {
            return null;
        }
    }
    if (window.__fwAudioContext.state === 'suspended') {
        try {
            window.__fwAudioContext.resume();
        } catch (e) {
            // ignore
        }
    }
    return window.__fwAudioContext;
};

const WAVEFORMS = ['sine', 'square', 'sawtooth', 'triangle'];

export const playNodeTone = node => {
    const ctx = getAudioContext();
    if (!ctx || !node || !node.props) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const volume = Math.max(0, Math.min(1, Number(node.props.volume) / 100));
    oscillator.type = WAVEFORMS.includes(node.props.waveform) ? node.props.waveform : 'sine';
    oscillator.frequency.value = Math.max(40, Math.min(4000, Number(node.props.frequency) || 440));
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, volume) * 0.4, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.45);
};

/** FloorWarp 站点导航（A9 后）：官网 / 社区 / GitHub 外链，三壳顶栏共用 */
export const FW_SITE_URLS = {
    home: 'https://linys-eternalmoment.github.io/floorwarp/',
    download: 'https://linys-eternalmoment.github.io/floorwarp/download.html',
    editor: 'https://linys-eternalmoment.github.io/floorwarp/editor/',
    community: 'https://4mumqsc269z7a.doubao.link/app/app_17mybgb9dbe',
    github: 'https://github.com/LinYS-EternalMoment/floorwarp'
};

const openSite = url => {
    try {
        window.open(url, '_blank', 'noopener');
    } catch (e) {
        // ignore
    }
};

export const SiteLinks = ({className}) => (
    <React.Fragment>
        <button
            className={className}
            title="FloorWarp 官网（首页 / 下载）"
            type="button"
            onClick={() => openSite(FW_SITE_URLS.home)}
        >🏠</button>
        <button
            className={className}
            title="FloorWarp 社区（作品 / 论坛 / 教程）"
            type="button"
            onClick={() => openSite(FW_SITE_URLS.community)}
        >💬</button>
        <button
            className={className}
            title="GitHub 仓库（源码 / Releases）"
            type="button"
            onClick={() => openSite(FW_SITE_URLS.github)}
        >🐙</button>
    </React.Fragment>
);

SiteLinks.propTypes = {
    className: PropTypes.string
};

export const fireNodeSignal = (vm, name) => {
    const signal = String(name || '').trim();
    if (!vm || !vm.runtime || !signal) return;
    try {
        let value = signal;
        const stage = vm.runtime.getTargetForStage && vm.runtime.getTargetForStage();
        const broadcast = stage && stage.lookupBroadcastMsg ?
            stage.lookupBroadcastMsg(null, signal) : null;
        if (broadcast) value = broadcast.name;
        const threads = vm.runtime.startHats('event_whenbroadcastreceived', {
            BROADCAST_OPTION: value
        });
        if ((!threads || !threads.length) && value.toUpperCase() !== value) {
            vm.runtime.startHats('event_whenbroadcastreceived', {
                BROADCAST_OPTION: value.toUpperCase()
            });
        }
    } catch (e) {
        // ignore
    }
};

const shapeColors = {
    cube: ['#8fc1ff', '#4c9aff', '#2f6feb'],
    sphere: ['#d9c8ff', '#9966ff', '#6a42b8'],
    cylinder: ['#9af0c8', '#39d98a', '#1e9e61'],
    cone: ['#ffe59a', '#ffcc4d', '#d99b1c'],
    torus: ['#e3b8ff', '#c77dff', '#8f45c9'],
    plane: ['#cfdcef', '#8fa3bf', '#5d7190'],
    icosphere: ['#ffb3c4', '#ff6b8b', '#c9375b'],
    empty: ['#b9c4d4', '#7c8aa0', '#4d5a70']
};

export const ShapeGlyph = ({shape, size = 40}) => {
    const colors = shapeColors[shape] || shapeColors.cube;
    const common = {width: size, height: size, viewBox: '0 0 48 48'};
    switch (shape) {
    case 'sphere':
        return (
            <svg {...common}>
                <circle cx="24" cy="24" fill={colors[1]} r="16" />
                <ellipse cx="19" cy="18" fill={colors[0]} rx="6" ry="4" transform="rotate(-25 19 18)" />
                <path d="M36 20a14 14 0 0 1-20 18" fill="none" stroke={colors[2]} strokeLinecap="round" strokeWidth="3" />
            </svg>
        );
    case 'cylinder':
        return (
            <svg {...common}>
                <path d="M11 15v16c0 3.3 5.8 6 13 6s13-2.7 13-6V15z" fill={colors[1]} />
                <ellipse cx="24" cy="15" fill={colors[0]} rx="13" ry="6" />
                <path d="M11 25c0 3.3 5.8 6 13 6s13-2.7 13-6" fill="none" opacity="0.6" stroke={colors[2]} strokeWidth="2" />
            </svg>
        );
    case 'cone':
        return (
            <svg {...common}>
                <path d="M24 8 38 34c0 3-6.3 5-14 5s-14-2-14-5z" fill={colors[1]} />
                <path d="M24 8 24 39c-7.7 0-14-2-14-5z" fill={colors[2]} opacity="0.45" />
                <ellipse cx="24" cy="34" fill={colors[2]} opacity="0.55" rx="14" ry="5" />
            </svg>
        );
    case 'torus':
        return (
            <svg {...common}>
                <ellipse cx="24" cy="24" fill="none" rx="17" ry="11" stroke={colors[1]} strokeWidth="9" />
                <ellipse cx="24" cy="22" fill="none" rx="17" ry="11" stroke={colors[0]} strokeDasharray="26 60" strokeWidth="3" />
                <ellipse cx="24" cy="25" fill="none" rx="17" ry="11" stroke={colors[2]} strokeDasharray="18 70" strokeDashoffset="40" strokeWidth="2" />
            </svg>
        );
    case 'plane':
        return (
            <svg {...common}>
                <path d="M6 32 24 20l18 6-18 12z" fill={colors[1]} />
                <path d="M6 32 24 20l4 3-14 11z" fill={colors[0]} opacity="0.7" />
                <path d="M24 20l4 3 14 3-14 4-4-4z" fill={colors[2]} opacity="0.55" />
            </svg>
        );
    case 'icosphere':
        return (
            <svg {...common}>
                <path d="M24 7 39 16v16L24 41 9 32V16z" fill={colors[1]} />
                <path d="M24 7 39 16 24 24 9 16z" fill={colors[0]} />
                <path d="M24 24v17L9 32V16z" fill={colors[2]} opacity="0.7" />
                <path d="M24 24 9 16M24 24l15-8M24 24v17" fill="none" opacity="0.45" stroke="#ffffff" strokeWidth="1.4" />
            </svg>
        );
    default:
        return (
            <svg {...common}>
                <path d="M24 7 39 15.5v17L24 41 9 32.5v-17z" fill={colors[1]} />
                <path d="M24 7 39 15.5 24 24 9 15.5z" fill={colors[0]} />
                <path d="M24 24v17L9 32.5v-17z" fill={colors[2]} />
                <path d="M24 24 39 15.5v17L24 41z" fill={colors[1]} opacity="0.72" />
            </svg>
        );
    }
};

ShapeGlyph.propTypes = {
    shape: PropTypes.string.isRequired,
    size: PropTypes.number
};

/* ------------------------------------------------------------------ */
/* Stage view: 按舞台真实比例缩放，mode="fill" 时铺满整个可用区域         */
/* ------------------------------------------------------------------ */

const STAGE_BORDER = 2;

/**
 * 舞台预览。
 * dock：右侧常驻小舞台，最多按 1:1 显示，不放大。
 * fill：「放大」后的舞台视图，等比铺满整个区域（和 TurboWarp 全屏舞台一致），
 *       宽高都参与适配，所以永远不会被拉成竖屏。
 */
export class StageView extends React.Component {
    constructor (props) {
        super(props);
        this.state = {scale: 1, boxWidth: STAGE_WIDTH + STAGE_BORDER, boxHeight: STAGE_HEIGHT + STAGE_BORDER};
        this.outer = null;
        this.observer = null;
        this.setOuter = this.setOuter.bind(this);
        this.measure = this.measure.bind(this);
        this.getAspect = this.getAspect.bind(this);
    }
    componentDidMount () {
        this.measure();
        window.addEventListener('resize', this.measure);
        // 舞台是在项目加载之后才挂载的，补一次重绘，否则画布会停在初始的白底
        this.redraw();
        this.redrawTimer = setTimeout(() => this.redraw(), 120);
    }
    componentDidUpdate (prevProps) {
        if (prevProps.mode !== this.props.mode) {
            this.measure();
        }
    }
    redraw () {
        const {vm} = this.props;
        if (!vm || !vm.runtime) return;
        const runtime = vm.runtime;
        const renderer = runtime.renderer;
        if (!renderer) return;
        try {
            // 渲染器是进入这个界面后才建的，之前的角色都没有 drawable，需要补建
            (runtime.targets || []).forEach(target => {
                if (!target.renderer) target.renderer = renderer;
                if (target.drawableID === null || target.drawableID === undefined) {
                    target.initDrawable(target.isStage ? 'background' : 'sprite');
                }
                if (typeof target.updateAllDrawableProperties === 'function') {
                    target.updateAllDrawableProperties();
                }
            });
            if (typeof renderer.draw === 'function') renderer.draw();
            if (typeof runtime.requestRedraw === 'function') runtime.requestRedraw();
        } catch (e) {
            // ignore
        }
    }
    componentWillUnmount () {
        window.removeEventListener('resize', this.measure);
        if (this.redrawTimer) clearTimeout(this.redrawTimer);
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
    }
    getAspect () {
        const runtime = this.props.vm && this.props.vm.runtime;
        const width = runtime && Number(runtime.stageWidth) > 0 ? Number(runtime.stageWidth) : STAGE_WIDTH;
        const height = runtime && Number(runtime.stageHeight) > 0 ? Number(runtime.stageHeight) : STAGE_HEIGHT;
        return {width, height};
    }
    setOuter (node) {
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
        this.outer = node;
        if (node && typeof ResizeObserver !== 'undefined') {
            this.observer = new ResizeObserver(() => this.measure());
            this.observer.observe(node);
        }
    }
    measure () {
        if (!this.outer) return;
        const aspect = this.getAspect();
        const boxWidth = STAGE_WIDTH + STAGE_BORDER;
        const boxHeight = Math.round((STAGE_WIDTH * aspect.height) / aspect.width) + STAGE_BORDER;
        const available = this.outer.clientWidth || boxWidth;
        const availableHeight = this.outer.clientHeight || boxHeight;
        const fitWidth = available / boxWidth;
        const fitHeight = availableHeight / boxHeight;
        // fill 模式宽高都要适配；dock 模式不放大（保持 1:1 清晰度），但也不能溢出高度
        const scale = this.props.mode === 'fill' ?
            Math.max(0.05, Math.min(fitWidth, fitHeight)) :
            Math.max(0.2, Math.min(1, fitWidth, fitHeight));
        const nextScale = Math.round(scale * 1000) / 1000;
        if (Math.abs(nextScale - this.state.scale) > 0.002 ||
            boxHeight !== this.state.boxHeight ||
            boxWidth !== this.state.boxWidth) {
            this.setState({scale: nextScale, boxWidth, boxHeight});
        }
        // CSS transform 放大后 Stage 组件不会重新渲染，renderer 背衬分辨率仍是挂载时的旧值，
        // 舞台放大看就会糊。这里主动把分辨率同步到当前显示尺寸（renderer.resize 内部乘 dpr）。
        this.syncRendererResolution(nextScale);
    }
    /** 让 WebGL 背衬分辨率匹配当前视觉尺寸，放大后保持清晰 */
    syncRendererResolution (scale) {
        const vm = this.props.vm;
        const renderer = vm && vm.runtime && vm.runtime.renderer;
        if (!renderer || typeof renderer.resize !== 'function') return;
        const aspect = this.getAspect();
        // 限制背衬宽度上限，避免超大窗口把 GPU 内存吃满
        const width = Math.min(aspect.width * scale, 1920);
        const height = Math.min(aspect.height * (width / aspect.width), 1440);
        try {
            renderer.resize(Math.round(width), Math.round(height));
        } catch (e) {
            // 渲染器还没就绪时忽略
        }
    }
    render () {
        const {vm, mode, hud} = this.props;
        const {scale, boxWidth, boxHeight} = this.state;
        const fill = mode === 'fill';
        return (
            <div
                className={classNames(styles.stageView, fill && styles.stageViewFull)}
                ref={this.setOuter}
            >
                <div
                    className={styles.stageViewFrame}
                    style={{width: Math.ceil(boxWidth * scale), height: Math.ceil(boxHeight * scale)}}
                >
                    {hud ? <StageHud vm={vm} /> : null}
                    <div
                        className={styles.stageViewInner}
                        style={{width: boxWidth, height: boxHeight, transform: `scale(${scale})`}}
                    >
                        {/* 渲染器由 Stage 自己创建（vm.renderer 为空时在构造函数里 new Renderer），
                            这里不能提前拦截，否则舞台永远起不来 */}
                        {isRendererSupported() ? (
                            <Stage stageSize="large" vm={vm} />
                        ) : (
                            <div className={styles.stageViewFallback}>
                                当前环境不支持 WebGL，无法显示舞台
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }
}

StageView.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    mode: PropTypes.oneOf(['dock', 'fill']),
    hud: PropTypes.bool
};

StageView.defaultProps = {
    mode: 'dock',
    hud: false
};

/** 旧名字保留，避免其它地方引用时炸掉 */
export const ScaledStage = props => <StageView mode="dock" vm={props.vm} />;

ScaledStage.propTypes = {vm: PropTypes.instanceOf(VM).isRequired};

/* ------------------------------------------------------------------ */
/* Scene tree (nodes + sprites)                                        */
/* ------------------------------------------------------------------ */

const SCENE_FOLDERS_KEY = 'fw.sceneTree.folders.v1';
const IMAGE_FILE_RE = /\.(png|jpe?g|gif|svg|webp|bmp)$/i;

const loadSceneFolders = () => {
    try {
        const raw = window.localStorage.getItem(SCENE_FOLDERS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(item => item && typeof item.name === 'string').map(item => ({
            name: item.name,
            sprites: Array.isArray(item.sprites) ? item.sprites.filter(n => typeof n === 'string') : []
        }));
    } catch (e) {
        return [];
    }
};

const saveSceneFolders = folders => {
    try {
        window.localStorage.setItem(SCENE_FOLDERS_KEY, JSON.stringify(folders));
    } catch (e) {
        // ignore
    }
};

const imageMimeFor = (fileName, fileType) => {
    if (fileType && /^image\/(png|jpeg|gif|svg\+xml|webp|bmp)$/i.test(fileType)) return fileType;
    const ext = (String(fileName || '').match(IMAGE_FILE_RE) || [])[1];
    switch (String(ext || '').toLowerCase()) {
    case 'png': return 'image/png';
    case 'jpg':
    case 'jpeg': return 'image/jpeg';
    case 'gif': return 'image/gif';
    case 'svg': return 'image/svg+xml';
    case 'webp': return 'image/webp';
    case 'bmp': return 'image/bmp';
    default: return '';
    }
};

const readDirectoryEntries = dirEntry => new Promise(resolve => {
    const reader = dirEntry.createReader();
    const all = [];
    const next = () => {
        reader.readEntries(entries => {
            if (!entries.length) {
                resolve(all);
                return;
            }
            all.push(...entries);
            next();
        }, () => resolve(all));
    };
    next();
});

/** 递归收集拖入的目录/文件（通过 webkitGetAsEntry，不依赖 Electron path） */
const collectDroppedEntries = async (entry, folderName, out) => {
    if (!entry) return;
    if (entry.isFile) {
        const file = await new Promise(resolve => entry.file(f => resolve(f), () => resolve(null)));
        if (file) out.push({file, folderName});
        return;
    }
    if (entry.isDirectory) {
        const name = folderName || entry.name;
        const children = await readDirectoryEntries(entry);
        for (const child of children) {
            await collectDroppedEntries(child, name, out);
        }
    }
};

const importImageAsSprite = (vm, file, spriteName, fallbackName) => new Promise((resolve, reject) => {
    const mime = imageMimeFor(file.name, file.type);
    if (!mime) {
        reject(new Error('unsupported'));
        return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = () => {
        const before = new Set(getTargets(vm).map(target => target.id));
        spriteUpload(reader.result, mime, spriteName || fallbackName, vm, spriteJson => {
            let parsed;
            try {
                parsed = JSON.parse(spriteJson);
            } catch (e) {
                reject(e);
                return;
            }
            if (spriteName) parsed.name = spriteName;
            vm.addSprite(JSON.stringify(parsed)).then(() => {
                const created = getTargets(vm).find(target => !target.isStage && !before.has(target.id));
                if (created) vm.setEditingTarget(created.id);
                vm.emitTargetsUpdate();
                resolve(created);
            }).catch(reject);
        }, err => reject(new Error(String(err))));
    };
    reader.readAsArrayBuffer(file);
});

export class SceneTree extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            paletteOpen: false,
            paletteParent: null,
            query: '',
            dragId: null,
            dropId: null,
            confirmTargetId: null,
            folders: loadSceneFolders(),
            fileDragOver: false,
            importing: false,
            importNotice: ''
        };
        // 折叠状态用实例字段保存，避免每个节点 id 都塞进 state
        this.collapsed = new Set();
        this.handleSelectStage = this.handleSelectStage.bind(this);
        this.handleAdd2D = this.handleAdd2D.bind(this);
        this.handleAdd3D = this.handleAdd3D.bind(this);
        this.handleAddNode = this.handleAddNode.bind(this);
        this.handleRemoveTarget = this.handleRemoveTarget.bind(this);
        this.openPalette = this.openPalette.bind(this);
        this.closePalette = this.closePalette.bind(this);
        this.renderNodeRow = this.renderNodeRow.bind(this);
        this.handleFileDragOver = this.handleFileDragOver.bind(this);
        this.handleFileDragLeave = this.handleFileDragLeave.bind(this);
        this.handleFileDrop = this.handleFileDrop.bind(this);
    }
    hasDraggedFiles (event) {
        const dt = event && event.dataTransfer;
        if (!dt) return false;
        const types = Array.from(dt.types || []);
        return types.indexOf('Files') >= 0;
    }
    showImportNotice (text) {
        window.clearTimeout(this.importNoticeTimer);
        this.setState({importNotice: text});
        this.importNoticeTimer = window.setTimeout(() => {
            this.setState({importNotice: ''});
        }, 5000);
    }
    handleFileDragOver (event) {
        if (this.state.dragId || !this.hasDraggedFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        try {
            event.dataTransfer.dropEffect = 'copy';
        } catch (e) {
            // ignore
        }
        if (!this.state.fileDragOver) this.setState({fileDragOver: true});
    }
    handleFileDragLeave (event) {
        if (this.state.dragId) return;
        const related = event.relatedTarget;
        if (related && event.currentTarget.contains(related)) return;
        if (this.state.fileDragOver) this.setState({fileDragOver: false});
    }
    async handleFileDrop (event) {
        if (this.state.dragId || !this.hasDraggedFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        const dt = event.dataTransfer;
        this.setState({fileDragOver: false});
        if (this.state.importing) return;
        const entries = [];
        if (dt.items && dt.items.length && typeof dt.items[0].webkitGetAsEntry === 'function') {
            for (const item of Array.from(dt.items)) {
                if (item.kind !== 'file') continue;
                let entry;
                try {
                    entry = item.webkitGetAsEntry();
                } catch (e) {
                    entry = null;
                }
                if (entry) entries.push(entry);
            }
        }
        const collected = [];
        if (entries.length) {
            for (const entry of entries) {
                if (entry.isDirectory) {
                    await collectDroppedEntries(entry, entry.name, collected);
                } else if (entry.isFile) {
                    await collectDroppedEntries(entry, null, collected);
                }
            }
        } else {
            for (const file of Array.from(dt.files || [])) {
                collected.push({file, folderName: null});
            }
        }
        const images = collected.filter(item => imageMimeFor(item.file.name, item.file.type));
        const folderNames = Array.from(new Set(
            collected.map(item => item.folderName).filter(Boolean)
        ));
        if (!images.length && !folderNames.length) {
            this.showImportNotice('拖入的内容里没有可导入的图片（支持 PNG / JPG / GIF / SVG / WebP / BMP）');
            return;
        }
        const nextFolders = this.state.folders.map(folder => ({
            name: folder.name,
            sprites: folder.sprites.slice()
        }));
        folderNames.forEach(name => {
            if (!nextFolders.some(folder => folder.name === name)) {
                nextFolders.push({name, sprites: []});
            }
        });
        if (images.length) {
            this.setState({importing: true});
            let imported = 0;
            const failed = [];
            const pending = [];
            for (const item of images) {
                const baseName = String(item.file.name || '').replace(IMAGE_FILE_RE, '') || '图片';
                const spriteName = baseName;
                try {
                    const created = await importImageAsSprite(this.props.vm, item.file, spriteName, '图片');
                    imported++;
                    if (item.folderName && created) {
                        const folder = nextFolders.find(f => f.name === item.folderName);
                        if (folder && !folder.sprites.includes(created.getName())) {
                            folder.sprites.push(created.getName());
                        }
                    }
                    if (created) pending.push(created);
                } catch (e) {
                    failed.push(item.file.name);
                }
            }
            saveSceneFolders(nextFolders);
            this.setState({folders: nextFolders, importing: false});
            const parts = [];
            if (imported) parts.push(`已从${folderNames.length ? '文件夹' : '拖入文件'}导入 ${imported} 个 2D 角色`);
            if (folderNames.length) parts.push(`文件夹：${folderNames.join('、')}`);
            if (failed.length) parts.push(`${failed.length} 个文件未能导入`);
            if (parts.length) this.showImportNotice(parts.join('；'));
            if (imported && this.props.onCreated2D) this.props.onCreated2D();
        } else {
            saveSceneFolders(nextFolders);
            this.setState({folders: nextFolders});
            this.showImportNotice(`已添加文件夹：${folderNames.join('、')}（把图片拖进来可自动导入成 2D 角色）`);
        }
        this.props.vm.emitTargetsUpdate();
        notify(this.props.vm, {projectChanged: true});
    }
    // 删除角色：第一次点变成“删?”，3 秒内再点一次才真正删掉；外壳可通过 onRemoveTarget 接管（顺带清理挂在它下面的节点）
    handleRemoveTarget (target) {
        if (this.state.confirmTargetId !== target.id) {
            this.setState({confirmTargetId: target.id});
            window.clearTimeout(this.confirmTargetTimer);
            this.confirmTargetTimer = window.setTimeout(() => {
                this.setState({confirmTargetId: null});
            }, 3000);
            return;
        }
        window.clearTimeout(this.confirmTargetTimer);
        this.setState({confirmTargetId: null});
        if (this.props.onRemoveTarget) {
            this.props.onRemoveTarget(target.id);
            return;
        }
        const {vm} = this.props;
        vm.deleteSprite(target.id);
        vm.emitTargetsUpdate();
    }
    componentWillUnmount () {
        window.clearTimeout(this.confirmTargetTimer);
        window.clearTimeout(this.importNoticeTimer);
    }
    openPalette (parentId = null) {
        this.setState({paletteOpen: true, paletteParent: parentId || null});
    }
    closePalette () {
        this.setState({paletteOpen: false, paletteParent: null});
    }
    handleSelectStage () {
        const {vm} = this.props;
        const stage = getTargets(vm).find(target => target.isStage);
        if (!stage) return;
        if (this.props.onSelectNode) this.props.onSelectNode(null);
        vm.setEditingTarget(stage.id);
        vm.emitTargetsUpdate();
    }
    handleAdd2D () {
        if (this.props.onSelectNode) this.props.onSelectNode(null);
        create2DSprite(this.props.vm).then(() => {
            if (this.props.onCreated2D) this.props.onCreated2D();
        }).catch(() => {});
    }
    handleAdd3D () {
        if (this.props.onSelectNode) this.props.onSelectNode(null);
        create3DSpriteOfShape(this.props.vm, 'cube').then(() => {
            if (this.props.onCreated3D) this.props.onCreated3D();
        }).catch(() => {});
    }
    handleAddNode (kind) {
        if (kind && this.props.onAddNode) this.props.onAddNode(kind, undefined, this.state.paletteParent);
        this.closePalette();
    }
    toggleCollapse (id, event) {
        event.stopPropagation();
        if (this.collapsed.has(id)) this.collapsed.delete(id);
        else this.collapsed.add(id);
        this.forceUpdate();
    }
    setDrag (id) {
        this.setState({dragId: id, dropId: null});
    }
    setDrop (id, event) {
        if (!this.state.dragId) return;
        if (this.state.dropId === id) return;
        event.preventDefault();
        this.setState({dropId: id});
    }
    clearDrag () {
        this.setState({dragId: null, dropId: null});
    }
    handleDrop (parentId, event) {
        const dragId = this.state.dragId;
        if (!dragId) return;
        event.preventDefault();
        event.stopPropagation();
        this.clearDrag();
        if (dragId === parentId) return;
        if (this.props.onReparent) this.props.onReparent(dragId, parentId || null);
    }
    renderNodeRow (entry) {
        const {selectedNodeId, onSelectNode, onRemoveNode} = this.props;
        const {node, depth, hasChildren} = entry;
        const collapsed = this.collapsed.has(node.id);
        const selected = selectedNodeId === node.id;
        const dropping = this.state.dropId === node.id;
        return (
            <div
                key={node.id}
                className={classNames(
                    styles.treeRow,
                    selected && styles.treeRowSelected,
                    dropping && styles.treeRowDrop,
                    this.state.dragId === node.id && styles.treeRowDragging
                )}
                draggable
                role="button"
                style={{paddingLeft: 4 + depth * 14}}
                tabIndex={0}
                title={`${getNodeKindDef(node.kind).label} · 拖动可更改父节点`}
                onClick={() => onSelectNode && onSelectNode(node.id)}
                onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move';
                    try {
                        e.dataTransfer.setData('text/plain', node.id);
                    } catch (err) {
                        // ignore
                    }
                    this.setDrag(node.id);
                }}
                onDragEnd={() => this.clearDrag()}
                onDragOver={e => this.setDrop(node.id, e)}
                onDragLeave={() => {
                    if (this.state.dropId === node.id) this.setState({dropId: null});
                }}
                onDrop={e => this.handleDrop(node.id, e)}
                onContextMenu={e => {
                    if (this.props.onRowMenu) {
                        this.props.onRowMenu(e, {type: 'node', id: node.id, name: node.name});
                    }
                }}
                onKeyDown={e => {
                    if (e.key === 'Enter' && onSelectNode) onSelectNode(node.id);
                }}
            >
                {hasChildren ? (
                    <button
                        className={styles.treeCaret}
                        title={collapsed ? '展开子节点' : '折叠子节点'}
                        type="button"
                        onClick={e => this.toggleCollapse(node.id, e)}
                    >{collapsed ? '▸' : '▾'}</button>
                ) : <span className={styles.treeCaretSpace} />}
                <NodeGlyph color={node.color} kind={node.kind} />
                <span className={styles.treeName}>{node.name}</span>
                {node.parent ? <span className={styles.treeChildTag}>子</span> : null}
                {node.visible === false ? <span className={styles.treeHidden}>隐藏</span> : null}
                <span className={styles.treeRowTools}>
                    <button
                        className={styles.treeToolBtn}
                        title="在选中节点下新建子节点"
                        type="button"
                        onClick={e => {
                            e.stopPropagation();
                            this.openPalette(node.id);
                        }}
                    >＋</button>
                    <button
                        className={styles.treeToolBtn}
                        title={node.parent ? '移出父节点，挂回舞台' : '删除节点及其子节点'}
                        type="button"
                        onClick={e => {
                            e.stopPropagation();
                            if (node.parent) {
                                if (this.props.onReparent) this.props.onReparent(node.id, null);
                            } else if (onRemoveNode) {
                                onRemoveNode(node.id);
                            }
                        }}
                    >{node.parent ? '⤴' : '×'}</button>
                </span>
            </div>
        );
    }
    renderSpriteRow (target, depth, hasChild, childCount) {
        const {vm, selectedNodeId, onSelectNode} = this.props;
        const editing = getEditingTarget(vm);
        const is3d = is3DTarget(target);
        const visual = is3d ? null : getCostumeVisual(target);
        const selected = editing && editing.id === target.id && !selectedNodeId;
        const collapsed = this.collapsed.has(target.id);
        const dropping = this.state.dropId === target.id;
        const selectSprite = () => {
            if (onSelectNode) onSelectNode(null);
            vm.setEditingTarget(target.id);
            vm.emitTargetsUpdate();
        };
        return (
            <div
                key={target.id}
                className={classNames(
                    styles.treeRow,
                    selected && styles.treeRowSelected,
                    dropping && styles.treeRowDrop
                )}
                role="button"
                style={{paddingLeft: 4 + depth * 14}}
                tabIndex={0}
                title={`${target.getName()}（角色）· 把其它节点拖进来可成为它的子节点`}
                onClick={selectSprite}
                onDragOver={e => this.setDrop(target.id, e)}
                onDragLeave={() => {
                    if (this.state.dropId === target.id) this.setState({dropId: null});
                }}
                onDrop={e => this.handleDrop(target.id, e)}
                onContextMenu={e => {
                    if (this.props.onRowMenu) {
                        this.props.onRowMenu(e, {type: 'sprite', id: target.id, name: target.getName()});
                    }
                }}
                onKeyDown={e => {
                    if (e.key === 'Enter') selectSprite();
                }}
            >
                {hasChild ? (
                    <button
                        className={styles.treeCaret}
                        title={collapsed ? '展开子节点' : '折叠子节点'}
                        type="button"
                        onClick={e => this.toggleCollapse(target.id, e)}
                    >{collapsed ? '▸' : '▾'}</button>
                ) : <span className={styles.treeCaretSpace} />}
                {is3d ? (
                    <span className={styles.treeCube}><CubeGlyph size={18} /></span>
                ) : (visual.url ? (
                    <img
                        alt=""
                        className={styles.treeThumb}
                        draggable={false}
                        src={visual.url}
                    />
                ) : <span className={styles.treeThumb} />)}
                <span className={styles.treeName}>{target.getName()}</span>
                {is3d ? <span className={styles.badge3d}>3D</span> : null}
                {childCount ? <span className={styles.treeCount}>{childCount}</span> : null}
                <span className={styles.treeRowTools}>
                    <button
                        className={styles.treeToolBtn}
                        title="在该角色下新建子节点"
                        type="button"
                        onClick={e => {
                            e.stopPropagation();
                            this.openPalette(target.id);
                        }}
                    >＋</button>
                    <button
                        className={classNames(
                            styles.treeToolBtn,
                            this.state.confirmTargetId === target.id && styles.treeToolBtnArmed
                        )}
                        title={this.state.confirmTargetId === target.id ?
                            '再点一次即可删除这个角色' : `删除角色「${target.getName()}」`}
                        type="button"
                        onClick={e => {
                            e.stopPropagation();
                            this.handleRemoveTarget(target);
                        }}
                    >{this.state.confirmTargetId === target.id ? '删?' : '×'}</button>
                </span>
            </div>
        );
    }
    render () {
        const {vm, selectedNodeId, variant} = this.props;
        const targets = getTargets(vm);
        const stage = targets.find(target => target.isStage);
        const editing = getEditingTarget(vm);
        const keyword = this.state.query.trim().toLowerCase();
        const matchName = name => !keyword || String(name).toLowerCase().indexOf(keyword) >= 0;
        const nodes = getNodes(vm);
        const spriteWorld = getSpriteWorldMap(vm);
        const sprites = targets.filter(target => !target.isStage);
        const rowMatches = entry => matchName(`${entry.node.name} ${getNodeKindDef(entry.node.kind).label}`);
        // 树的根：挂在舞台上的节点（角色也是舞台的子节点，单独渲染）
        const rootNodes = walkNodeTree(nodes, {}).filter(entry => !entry.node.parent);
        const shownRoots = rootNodes.filter(rowMatches);
        const spriteRows = sprites.filter(target => {
            if (!keyword) return true;
            if (matchName(target.getName())) return true;
            return walkNodeTree(nodes, {parentId: target.id}).some(rowMatches);
        }).map(target => {
            const baseWorld = spriteWorld.get(target.id);
            const all = walkNodeTree(nodes, {parentId: target.id, baseWorld});
            const collapsed = this.collapsed.has(target.id);
            const visible = collapsed ? [] : walkNodeTree(nodes, {
                collapsed: this.collapsed,
                parentId: target.id,
                baseWorld
            }).filter(entry => !keyword || rowMatches(entry) || all.some(other => (
                rowMatches(other) && isNodeDescendant(nodes, other.node.id, entry.node.id)
            )));
            return {target, visible, total: all.length};
        });
        const claimedIds = new Set();
        const folderSections = [];
        this.state.folders.forEach(folder => {
            const items = [];
            (folder.sprites || []).forEach(name => {
                const row = spriteRows.find(entry => (
                    entry.target.getName() === name && !claimedIds.has(entry.target.id)
                ));
                if (row) {
                    claimedIds.add(row.target.id);
                    items.push(row);
                }
            });
            if (!items.length && keyword && !matchName(folder.name)) return;
            folderSections.push({folder, items});
        });
        const looseSpriteRows = spriteRows.filter(entry => !claimedIds.has(entry.target.id));
        return (
            <div
                className={classNames(
                    styles.sceneTree,
                    variant === 'vscode' && styles.sceneTreeVscode,
                    this.state.fileDragOver && styles.sceneTreeFileOver,
                    this.state.importing && styles.sceneTreeImporting
                )}
                onDragOver={this.handleFileDragOver}
                onDragLeave={this.handleFileDragLeave}
                onDrop={this.handleFileDrop}
            >
                <input
                    className={styles.treeSearch}
                    placeholder="搜索角色或节点"
                    type="text"
                    value={this.state.query}
                    onChange={event => this.setState({query: event.target.value})}
                    onKeyDown={event => {
                        if (event.key === 'Escape') {
                            this.setState({query: ''});
                            event.target.blur();
                        }
                    }}
                />
                <div className={styles.treeSection}>
                    <div className={styles.treeSectionTitle}>
                        <span>场景</span>
                        <span className={styles.treeActions}>
                            <button
                                className={styles.treeAddBtn}
                                title="新建 2D 角色"
                                type="button"
                                onClick={this.handleAdd2D}
                            ><NodeGlyph color="#4c97ff" kind="sprite2d" /></button>
                            <button
                                className={styles.treeAddBtn}
                                title="新建 3D 角色"
                                type="button"
                                onClick={this.handleAdd3D}
                            ><CubeGlyph size={15} /></button>
                            <button
                                className={styles.treeAddBtn}
                                title="新建节点（挂到舞台）"
                                type="button"
                                onClick={() => this.openPalette(null)}
                            ><span className={styles.plusGlyph}>＋</span></button>
                        </span>
                    </div>
                    <div className={styles.treeList}>
                        {stage ? (
                            <div
                                className={classNames(
                                    styles.treeRow,
                                    styles.treeRootRow,
                                    editing && editing.isStage && !selectedNodeId && styles.treeRowSelected,
                                    this.state.dropId === '__root__' && styles.treeRowDrop
                                )}
                                role="button"
                                tabIndex={0}
                                title="舞台（把节点拖到这里可挂到根节点；支持把文件夹或图片拖进场景树导入 2D 角色）"
                                onClick={this.handleSelectStage}
                                onDragOver={e => this.setDrop('__root__', e)}
                                onDragLeave={() => {
                                    if (this.state.dropId === '__root__') this.setState({dropId: null});
                                }}
                                onDrop={e => this.handleDrop(null, e)}
                                onContextMenu={e => {
                                    if (this.props.onRowMenu) {
                                        this.props.onRowMenu(e, {type: 'stage', name: '舞台'});
                                    }
                                }}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') this.handleSelectStage();
                                }}
                            >
                                <span className={styles.treeStageIcon}>▣</span>
                                <span className={styles.treeName}>舞台</span>
                                <span className={styles.treeCount}>
                                    {sprites.length + rootNodes.length}
                                </span>
                            </div>
                        ) : null}
                        {folderSections.map(({folder, items}) => {
                            const folderKey = `folder:${folder.name}`;
                            const collapsed = this.collapsed.has(folderKey);
                            return (
                                <React.Fragment key={folderKey}>
                                    <div
                                        className={classNames(styles.treeRow, styles.treeFolderRow)}
                                        role="button"
                                        style={{paddingLeft: 4}}
                                        tabIndex={0}
                                        title={`文件夹「${folder.name}」· 点击折叠/展开`}
                                        onClick={() => this.toggleCollapse(folderKey, {stopPropagation: () => {}})}
                                        onContextMenu={e => {
                                            if (this.props.onRowMenu) {
                                                this.props.onRowMenu(e, {type: 'folder', name: folder.name});
                                            }
                                        }}
                                    >
                                        <button
                                            className={styles.treeCaret}
                                            title={collapsed ? '展开文件夹' : '折叠文件夹'}
                                            type="button"
                                            onClick={e => this.toggleCollapse(folderKey, e)}
                                        >{collapsed ? '▸' : '▾'}</button>
                                        <span className={styles.treeFolderIcon} aria-hidden="true">
                                            <svg height="14" viewBox="0 0 16 16" width="14">
                                                <path d="M1.5 3.5h4l1.4 1.5h7.6v7.5H1.5z" fill="#e0a93b" />
                                                <path d="M1.5 5.5h13v7H1.5z" fill="#f0be57" />
                                            </svg>
                                        </span>
                                        <span className={styles.treeName}>{folder.name}</span>
                                        <span className={styles.treeCount}>{items.length}</span>
                                    </div>
                                    {!collapsed ? items.map(({target, visible, total}) => (
                                        <React.Fragment key={target.id}>
                                            {this.renderSpriteRow(target, 2, total > 0, total)}
                                            {visible.map(entry => this.renderNodeRow({...entry, depth: entry.depth + 3}))}
                                        </React.Fragment>
                                    )) : null}
                                </React.Fragment>
                            );
                        })}
                        {looseSpriteRows.map(({target, visible, total}) => (
                            <React.Fragment key={target.id}>
                                {this.renderSpriteRow(target, 1, total > 0, total)}
                                {visible.map(entry => this.renderNodeRow({...entry, depth: entry.depth + 2}))}
                            </React.Fragment>
                        ))}
                        {shownRoots.map(entry => this.renderNodeRow({...entry, depth: entry.depth + 1}))}
                        {!sprites.length && !rootNodes.length && !folderSections.length ? (
                            <div className={styles.treeEmpty}>
                                {keyword ? '没有匹配的角色或节点' : '还没有角色，可以把文件夹或图片拖到这里导入'}
                            </div>
                        ) : null}
                        {sprites.length && !shownRoots.length && !spriteRows.length ? (
                            <div className={styles.treeEmpty}>没有匹配的角色或节点</div>
                        ) : null}
                    </div>
                </div>
                {this.state.importNotice ? (
                    <div className={styles.treeImportNotice}>{this.state.importNotice}</div>
                ) : null}
                {this.state.paletteOpen ? (
                    <NodePalette onClose={this.closePalette} onPick={this.handleAddNode} />
                ) : null}
            </div>
        );
    }
}

SceneTree.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    selectedNodeId: PropTypes.string,
    onSelectNode: PropTypes.func,
    onAddNode: PropTypes.func,
    onRemoveNode: PropTypes.func,
    onReparent: PropTypes.func,
    onCreated2D: PropTypes.func,
    onCreated3D: PropTypes.func,
    onRemoveTarget: PropTypes.func,
    onRowMenu: PropTypes.func,
    variant: PropTypes.string
};

/* ------------------------------------------------------------------ */
/* Inspector                                                           */
/* ------------------------------------------------------------------ */

const formatNum = value => String(round2(value));

/** 2D 角色在检查器里可调的外观特效（与 Scratch 的「将特效增加/设定为」一一对应） */
const SCRATCH_EFFECTS = [
    {id: 'color', label: '颜色'},
    {id: 'fisheye', label: '鱼眼'},
    {id: 'whirl', label: '漩涡'},
    {id: 'pixelate', label: '像素化'},
    {id: 'mosaic', label: '马赛克'},
    {id: 'brightness', label: '亮度'},
    {id: 'ghost', label: '幽灵'}
];

const ROTATION_STYLES = [
    {id: 'all around', label: '任意旋转'},
    {id: 'left-right', label: '左右翻转'},
    {id: 'don\'t rotate', label: '不可旋转'}
];

class NumField extends React.Component {
    constructor (props) {
        super(props);
        this.state = {text: formatNum(props.value)};
        this.focused = false;
        this.handleChange = this.handleChange.bind(this);
        this.handleBlur = this.handleBlur.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleFocus = this.handleFocus.bind(this);
    }
    componentDidUpdate (prevProps) {
        if (prevProps.value !== this.props.value && !this.focused) {
            this.setState({text: formatNum(this.props.value)});
        }
    }
    commit (text) {
        const value = Number(text);
        if (text !== '' && Number.isFinite(value)) {
            this.setState({text: formatNum(value)});
            if (value !== Number(this.props.value)) this.props.onChange(value);
        } else {
            this.setState({text: formatNum(this.props.value)});
        }
    }
    handleFocus () {
        this.focused = true;
    }
    handleChange (event) {
        this.setState({text: event.target.value});
    }
    handleBlur (event) {
        this.focused = false;
        this.commit(event.target.value);
    }
    handleKeyDown (event) {
        if (event.key === 'Enter') {
            this.commit(event.target.value);
            event.target.blur();
        } else if (event.key === 'Escape') {
            this.setState({text: formatNum(this.props.value)});
            event.target.blur();
        }
    }
    render () {
        return (
            <input
                className={styles.propInput}
                step={this.props.step || 1}
                type="number"
                value={this.state.text}
                onBlur={this.handleBlur}
                onChange={this.handleChange}
                onFocus={this.handleFocus}
                onKeyDown={this.handleKeyDown}
            />
        );
    }
}

NumField.propTypes = {
    value: PropTypes.number,
    step: PropTypes.number,
    onChange: PropTypes.func.isRequired
};

const PropRow = ({label, children}) => (
    <div className={styles.propRow}>
        <span className={styles.propLabel}>{label}</span>
        <div className={styles.propControl}>{children}</div>
    </div>
);

PropRow.propTypes = {
    label: PropTypes.string.isRequired,
    children: PropTypes.node
};

const PropPair = ({labelA, a, labelB, b}) => (
    <div className={styles.propPair}>
        <span className={styles.propLabel}>{labelA}</span>
        <div className={styles.propControl}>{a}</div>
        <span className={styles.propLabel}>{labelB}</span>
        <div className={styles.propControl}>{b}</div>
    </div>
);

PropPair.propTypes = {
    labelA: PropTypes.string,
    a: PropTypes.node,
    labelB: PropTypes.string,
    b: PropTypes.node
};

export class Inspector extends React.Component {
    constructor (props) {
        super(props);
        this.refresh = this.refresh.bind(this);
    }
    refresh () {
        const {vm} = this.props;
        try {
            vm.emitTargetsUpdate(false);
        } catch (e) {
            // ignore
        }
        this.forceUpdate();
    }
    patchProp (key, value) {
        const {node, onNodeChange} = this.props;
        if (!node || !onNodeChange) return;
        onNodeChange({props: {...node.props, [key]: value}});
    }
    renderNodeSpecific (node) {
        const props = node.props || {};
        switch (node.kind) {
        case 'label':
        case 'button':
            return (
                <React.Fragment>
                    <PropRow label="文字">
                        <input
                            className={styles.propInput}
                            type="text"
                            value={node.text}
                            onChange={e => this.props.onNodeChange({text: e.target.value})}
                        />
                    </PropRow>
                    <PropRow label="字号">
                        <NumField value={props.fontSize} onChange={fontSize => this.patchProp('fontSize', Math.max(8, fontSize))} />
                    </PropRow>
                </React.Fragment>
            );
        case 'progress':
            return (
                <React.Fragment>
                    <PropPair
                        a={<NumField value={props.value} onChange={value => this.patchProp('value', value)} />}
                        b={<NumField value={props.max} onChange={max => this.patchProp('max', Math.max(1, max))} />}
                        labelA="当前"
                        labelB="最大"
                    />
                </React.Fragment>
            );
        case 'audio':
            return (
                <React.Fragment>
                    <PropRow label="频率 Hz">
                        <NumField value={props.frequency} onChange={frequency => this.patchProp('frequency', frequency)} />
                    </PropRow>
                    <PropRow label="音量 %">
                        <NumField value={props.volume} onChange={volume => this.patchProp('volume', Math.max(0, Math.min(100, volume)))} />
                    </PropRow>
                    <PropRow label="波形">
                        <select
                            className={styles.propInput}
                            value={props.waveform}
                            onChange={e => this.patchProp('waveform', e.target.value)}
                        >
                            <option value="sine">正弦波</option>
                            <option value="square">方波</option>
                            <option value="sawtooth">锯齿波</option>
                            <option value="triangle">三角波</option>
                        </select>
                    </PropRow>
                    <PropRow label="循环播放">
                        <input
                            checked={Boolean(props.loop)}
                            type="checkbox"
                            onChange={e => this.patchProp('loop', e.target.checked)}
                        />
                    </PropRow>
                    <PropRow label="自动播放">
                        <input
                            checked={Boolean(props.autoplay)}
                            type="checkbox"
                            onChange={e => this.patchProp('autoplay', e.target.checked)}
                        />
                    </PropRow>
                    <div className={styles.inspectorActions}>
                        <button
                            className={styles.smallBtn}
                            type="button"
                            onClick={() => playNodeTone(this.props.node)}
                        >试听</button>
                    </div>
                </React.Fragment>
            );
        case 'timer':
            return (
                <React.Fragment>
                    <PropRow label="等待秒数">
                        <NumField
                            step={0.1}
                            value={props.waitTime}
                            onChange={waitTime => this.patchProp('waitTime', Math.max(0.05, waitTime))}
                        />
                    </PropRow>
                    <PropRow label="自动启动">
                        <input
                            checked={Boolean(props.autostart)}
                            type="checkbox"
                            onChange={e => this.patchProp('autostart', e.target.checked)}
                        />
                    </PropRow>
                    <PropRow label="只触发一次">
                        <input
                            checked={Boolean(props.oneShot)}
                            type="checkbox"
                            onChange={e => this.patchProp('oneShot', e.target.checked)}
                        />
                    </PropRow>
                </React.Fragment>
            );
        case 'camera2d':
            return (
                <PropRow label="缩放">
                    <NumField
                        step={0.1}
                        value={props.zoom}
                        onChange={zoom => this.patchProp('zoom', Math.max(0.2, zoom))}
                    />
                </PropRow>
            );
        case 'light2d':
            return (
                <PropPair
                    a={<NumField value={props.radius} onChange={radius => this.patchProp('radius', Math.max(4, radius))} />}
                    b={<NumField step={0.1} value={props.energy} onChange={energy => this.patchProp('energy', Math.max(0, energy))} />}
                    labelA="半径"
                    labelB="能量"
                />
            );
        case 'particles':
            return (
                <PropRow label="粒子数量">
                    <NumField
                        value={props.amount}
                        onChange={amount => this.patchProp('amount', Math.max(1, Math.min(80, Math.round(amount))))}
                    />
                </PropRow>
            );
        case 'polygon2d':
            return (
                <PropRow label="边数">
                    <NumField
                        value={props.sides}
                        onChange={sides => this.patchProp('sides', Math.max(3, Math.min(12, Math.round(sides))))}
                    />
                </PropRow>
            );
        case 'line2d':
            return (
                <PropRow label="长度">
                    <NumField value={props.length} onChange={length => this.patchProp('length', Math.max(8, length))} />
                </PropRow>
            );
        default:
            return null;
        }
    }
    renderNodeChildren (node) {
        const {nodes, onSelectNode} = this.props;
        const children = (nodes || []).filter(item => item.parent === node.id);
        if (!children.length) return <span className={styles.inspectorValue}>没有子节点</span>;
        return (
            <div className={styles.inspectorChildren}>
                {children.map(child => (
                    <button
                        key={child.id}
                        className={styles.inspectorChild}
                        title={getNodeKindDef(child.kind).label}
                        type="button"
                        onClick={() => onSelectNode && onSelectNode(child.id)}
                    >
                        <span
                            className={styles.inspectorChildDot}
                            style={{background: child.color}}
                        />
                        {child.name}
                    </button>
                ))}
            </div>
        );
    }
    renderNode () {
        const {node, onNodeChange, onNodeDelete} = this.props;
        const defaults = getKindDefaults(node.kind);
        return (
            <React.Fragment>
                <div className={styles.inspectorHeader}>
                    <NodeGlyph color={node.color} kind={node.kind} size={16} />
                    <span>节点 · {node.name}</span>
                    <span className={styles.dockHint}>{getNodeKindDef(node.kind).short}</span>
                </div>
                <PropRow label="名称">
                    <input
                        className={styles.propInput}
                        type="text"
                        value={node.name}
                        onChange={e => onNodeChange({name: e.target.value})}
                    />
                </PropRow>
                <PropRow label="类型">
                    <select
                        className={styles.propInput}
                        value={node.kind}
                        onChange={e => onNodeChange({kind: e.target.value})}
                    >
                        {NODE_KINDS.map(kind => (
                            <option key={kind.id} value={kind.id}>{kind.label}</option>
                        ))}
                    </select>
                </PropRow>
                <PropRow label="父节点">
                    <select
                        className={styles.propInput}
                        value={node.parent || ''}
                        onChange={e => {
                            if (this.props.onNodeReparent) {
                                this.props.onNodeReparent(node.id, e.target.value || null);
                            }
                        }}
                    >
                        <option value="">舞台（根节点）</option>
                        {(this.props.sprites || []).map(sprite => (
                            <option key={sprite.id} value={sprite.id}>{sprite.name}</option>
                        ))}
                        {(this.props.nodes || [])
                            .filter(item => item.id !== node.id && !isNodeDescendant(this.props.nodes, item.id, node.id))
                            .map(item => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                    </select>
                </PropRow>
                <div className={styles.propSubTitle}>变换（相对父节点）</div>
                <PropPair
                    a={<NumField value={node.x} onChange={x => onNodeChange({x})} />}
                    b={<NumField value={node.y} onChange={y => onNodeChange({y})} />}
                    labelA="X"
                    labelB="Y"
                />
                <PropPair
                    a={<NumField value={node.width} onChange={width => onNodeChange({width: Math.max(8, width)})} />}
                    b={<NumField value={node.height} onChange={height => onNodeChange({height: Math.max(8, height)})} />}
                    labelA="宽"
                    labelB="高"
                />
                <PropRow label="旋转">
                    <NumField value={node.rotation} onChange={rotation => onNodeChange({rotation})} />
                </PropRow>
                <div className={styles.inspectorInlineButtons}>
                    <button
                        className={styles.smallBtn}
                        title="把节点放回父节点的原点"
                        type="button"
                        onClick={() => onNodeChange({x: 0, y: 0})}
                    >坐标归零</button>
                    <button
                        className={styles.smallBtn}
                        title="恢复这种节点类型的默认尺寸"
                        type="button"
                        onClick={() => onNodeChange({width: defaults.width, height: defaults.height})}
                    >尺寸复位</button>
                    <button
                        className={styles.smallBtn}
                        title="旋转角度清零"
                        type="button"
                        onClick={() => onNodeChange({rotation: 0})}
                    >角度归零</button>
                </div>
                <div className={styles.propSubTitle}>显示</div>
                <PropRow label="颜色">
                    <input
                        className={styles.propColor}
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(node.color) ? node.color : '#4c9aff'}
                        onChange={e => onNodeChange({color: e.target.value})}
                    />
                </PropRow>
                <PropRow label="不透明度 %">
                    <NumField
                        value={node.opacity === undefined ? 100 : node.opacity}
                        onChange={opacity => onNodeChange({opacity: Math.max(0, Math.min(100, opacity))})}
                    />
                </PropRow>
                <PropRow label="Z 序">
                    <NumField
                        step={1}
                        value={node.zIndex || 0}
                        onChange={zIndex => onNodeChange({zIndex: Math.round(zIndex)})}
                    />
                </PropRow>
                <PropRow label="可见">
                    <input
                        checked={node.visible !== false}
                        type="checkbox"
                        onChange={e => onNodeChange({visible: e.target.checked})}
                    />
                </PropRow>
                <PropRow label="锁定">
                    <input
                        checked={node.locked === true}
                        type="checkbox"
                        onChange={e => onNodeChange({locked: e.target.checked})}
                    />
                </PropRow>
                {this.renderNodeSpecific(node)}
                <div className={styles.propSubTitle}>层级</div>
                <PropRow label="子节点">{this.renderNodeChildren(node)}</PropRow>
                <div className={styles.inspectorActions}>
                    {this.props.onNodeDuplicate ? (
                        <button
                            className={styles.smallBtn}
                            type="button"
                            onClick={this.props.onNodeDuplicate}
                        >复制节点</button>
                    ) : null}
                    <button className={styles.dangerBtn} type="button" onClick={onNodeDelete}>删除节点</button>
                </div>
            </React.Fragment>
        );
    }
    renderStage () {
        const {vm} = this.props;
        const targets = getTargets(vm);
        const sprites = targets.filter(target => !target.isStage);
        const count3d = sprites.filter(target => is3DTarget(target)).length;
        const nodes = getNodes(vm);
        const stage = vm.runtime.getTargetForStage();
        const backdrops = stage && stage.getCostumes ? stage.getCostumes() : [];
        return (
            <React.Fragment>
                <div className={styles.inspectorHeader}>
                    <span className={styles.treeStageIcon}>▣</span>
                    <span>舞台</span>
                </div>
                {stage && backdrops.length ? (
                    <PropRow label="背景">
                        <select
                            className={styles.propInput}
                            value={String(stage.currentCostume || 0)}
                            onChange={e => {
                                stage.setCostume(Number(e.target.value));
                                vm.emitTargetsUpdate(false);
                                this.refresh();
                            }}
                        >
                            {backdrops.map((item, index) => (
                                <option key={`${item.name}-${index}`} value={String(index)}>{item.name}</option>
                            ))}
                        </select>
                    </PropRow>
                ) : null}
                <PropRow label="角色">{sprites.length} 个（其中 3D 角色 {count3d} 个）</PropRow>
                <PropRow label="2D 节点">{nodes.length} 个</PropRow>
                {NODE_CATEGORIES.map(category => {
                    const count = nodes.filter(node => getNodeKindDef(node.kind).category === category.id).length;
                    if (!count) return null;
                    return (
                        <PropRow key={category.id} label={category.label}>{count} 个</PropRow>
                    );
                })}
                <PropRow label="舞台尺寸">480 × 360（4:3）</PropRow>
                <div className={styles.inspectorActions}>
                    <button
                        className={styles.smallBtn}
                        title="把舞台上的所有 2D 角色和 3D 角色都停回初始状态"
                        type="button"
                        onClick={() => {
                            try {
                                vm.stopAll();
                            } catch (e) {
                                // 忽略
                            }
                            this.refresh();
                        }}
                    >全部停止</button>
                    <button
                        className={styles.smallBtn}
                        title="让所有 2D 角色回到舞台中心"
                        type="button"
                        onClick={() => {
                            sprites.filter(item => !is3DTarget(item)).forEach(item => {
                                try {
                                    item.setXY(0, 0, true);
                                } catch (e) {
                                    // 忽略单个角色的错误
                                }
                            });
                            this.refresh();
                        }}
                    >2D 角色归中</button>
                </div>
                <div className={styles.inspectorHint}>
                    在场景树或画布中选择一个角色或节点即可在这里查看和编辑它的属性。
                </div>
            </React.Fragment>
        );
    }
    renameTarget (target, name) {
        const {vm} = this.props;
        const next = String(name || '').trim();
        if (!next || next === target.getName()) return;
        try {
            if (typeof vm.renameSprite === 'function') vm.renameSprite(target.id, next);
            else target.sprite.name = next;
        } catch (e) {
            // 重名或非法名字时不改
        }
        vm.emitTargetsUpdate(false);
        this.refresh();
    }
    actOnTarget (fn) {
        try {
            fn();
        } catch (e) {
            // 渲染器没准备好时个别操作会抛错，忽略后照常刷新面板
        }
        this.refresh();
    }
    render2DEffects (target) {
        const {vm} = this.props;
        return SCRATCH_EFFECTS.map(effect => {
            const fx = (target.effects || {});
            const value = Math.round(Number(fx[effect.id]) || 0);
            return (
                <div key={effect.id} className={styles.effectRow}>
                    <span className={styles.effectName}>{effect.label}</span>
                    <input
                        className={styles.effectRange}
                        max="100"
                        min="-100"
                        type="range"
                        value={value}
                        onChange={e => {
                            target.setEffect(effect.id, Number(e.target.value));
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />
                    <span className={styles.effectValue}>{value}</span>
                </div>
            );
        });
    }
    render2DTarget (target) {
        const {vm} = this.props;
        const visual = getCostumeVisual(target);
        const costumes = target.getCostumes ? target.getCostumes() : [];
        const rotationStyle = target.rotationStyle || 'all around';
        return (
            <React.Fragment>
                <div className={styles.inspectorHeader}>
                    {visual.url ? (
                        <img alt="" className={styles.inspectorThumb} draggable={false} src={visual.url} />
                    ) : null}
                    <span>{target.getName()}</span>
                    <span className={styles.badge2d}>2D</span>
                </div>
                <PropRow label="名称">
                    <input
                        key={`name-${target.id}-${target.getName()}`}
                        className={styles.propInput}
                        defaultValue={target.getName()}
                        type="text"
                        onBlur={e => this.renameTarget(target, e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter') e.target.blur();
                        }}
                    />
                </PropRow>
                <PropPair
                    a={<NumField
                        value={target.x}
                        onChange={x => {
                            target.setXY(x, target.y, true);
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />}
                    b={<NumField
                        value={target.y}
                        onChange={y => {
                            target.setXY(target.x, y, true);
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />}
                    labelA="X"
                    labelB="Y"
                />
                <PropRow label="方向">
                    <NumField
                        value={target.direction}
                        onChange={direction => {
                            target.setDirection(direction);
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="大小 %">
                    <NumField
                        value={target.size}
                        onChange={size => {
                            target.setSize(size);
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="可见">
                    <input
                        checked={Boolean(target.visible)}
                        type="checkbox"
                        onChange={e => {
                            target.setVisible(e.target.checked);
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="旋转方式">
                    <select
                        className={styles.propInput}
                        value={rotationStyle}
                        onChange={e => this.actOnTarget(() => target.setRotationStyle(e.target.value))}
                    >
                        {ROTATION_STYLES.map(item => (
                            <option key={item.id} value={item.id}>{item.label}</option>
                        ))}
                    </select>
                </PropRow>
                <PropRow label="可拖动">
                    <input
                        checked={Boolean(target.draggable)}
                        type="checkbox"
                        onChange={e => this.actOnTarget(() => target.setDraggable(e.target.checked))}
                    />
                </PropRow>
                <PropRow label="造型">
                    <select
                        className={styles.propInput}
                        value={String(target.currentCostume || 0)}
                        onChange={e => {
                            target.setCostume(Number(e.target.value));
                            vm.emitTargetsUpdate(false);
                            this.refresh();
                        }}
                    >
                        {costumes.map((costume, index) => (
                            <option key={`${costume.name}-${index}`} value={String(index)}>{costume.name}</option>
                        ))}
                    </select>
                </PropRow>
                <div className={styles.inspectorInlineButtons}>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.setXY(0, 0, true))}
                    >回到中心</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.setDirection(90))}
                    >面向右方</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.setSize(100))}
                    >大小 100%</button>
                </div>
                <div className={styles.propSubTitle}>图层顺序</div>
                <div className={styles.inspectorInlineButtons}>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.goToFront())}
                    >移到最前</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.goForward())}
                    >上移一层</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.goBackward())}
                    >下移一层</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.goToBack())}
                    >移到最后</button>
                </div>
                <div className={styles.propSubTitle}>特效</div>
                {this.render2DEffects(target)}
                <div className={styles.inspectorInlineButtons}>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => this.actOnTarget(() => target.clearEffects())}
                    >清除所有特效</button>
                </div>
                <PropRow label="积木">{countTargetBlocks(target)} 块</PropRow>
            </React.Fragment>
        );
    }
    render3DTarget (target) {
        const {vm} = this.props;
        const data = get3DData(target);
        const state = getState(target);
        const model = getCurrentModel(target);
        const count = data.models.length;
        const modelIndex = Math.max(0, Math.min(count - 1, state.modelIndex || 0));
        const pose = {
            x: target.x / 60,
            y: target.y / 60,
            z: state.z
        };
        const firstColor = model && model.objects && model.objects[0] ? model.objects[0].color : '#4c9aff';
        const colorValue = state.colorOverride || firstColor || '#4c9aff';
        return (
            <React.Fragment>
                <div className={styles.inspectorHeader}>
                    <CubeGlyph size={20} />
                    <span>{target.getName()}</span>
                    <span className={styles.badge3d}>3D</span>
                </div>
                <PropRow label="名称">
                    <input
                        key={`name-${target.id}-${target.getName()}`}
                        className={styles.propInput}
                        defaultValue={target.getName()}
                        type="text"
                        onBlur={e => this.renameTarget(target, e.target.value)}
                        onKeyDown={e => {
                            if (e.key === 'Enter') e.target.blur();
                        }}
                    />
                </PropRow>
                <PropRow label="模型">
                    <div className={styles.modelRow}>
                        <button
                            className={styles.miniBtn}
                            disabled={count <= 1}
                            type="button"
                            onClick={() => {
                                api.setModel(vm, target, ((modelIndex - 1 + count) % count) + 1);
                                this.refresh();
                            }}
                        >‹</button>
                        <span className={styles.modelName}>
                            {model ? model.name : '—'}（{modelIndex + 1}/{count}）
                        </span>
                        <button
                            className={styles.miniBtn}
                            disabled={count <= 1}
                            type="button"
                            onClick={() => {
                                api.setModel(vm, target, ((modelIndex + 1) % count) + 1);
                                this.refresh();
                            }}
                        >›</button>
                    </div>
                </PropRow>
                <div className={styles.propSubTitle}>位置（单位：格）</div>
                <PropPair
                    a={<NumField
                        step={0.1}
                        value={pose.x}
                        onChange={x => {
                            api.setPosition(vm, target, x, pose.y, pose.z);
                            this.refresh();
                        }}
                    />}
                    b={<NumField
                        step={0.1}
                        value={pose.y}
                        onChange={y => {
                            api.setPosition(vm, target, pose.x, y, pose.z);
                            this.refresh();
                        }}
                    />}
                    labelA="X"
                    labelB="Y"
                />
                <PropRow label="Z">
                    <NumField
                        step={0.1}
                        value={pose.z}
                        onChange={z => {
                            api.setPosition(vm, target, pose.x, pose.y, z);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <div className={styles.propSubTitle}>旋转（度）</div>
                <PropPair
                    a={<NumField
                        value={state.rx}
                        onChange={rx => {
                            api.setRotation(vm, target, rx, state.ry, state.rz);
                            this.refresh();
                        }}
                    />}
                    b={<NumField
                        value={state.ry}
                        onChange={ry => {
                            api.setRotation(vm, target, state.rx, ry, state.rz);
                            this.refresh();
                        }}
                    />}
                    labelA="X"
                    labelB="Y"
                />
                <PropRow label="Z">
                    <NumField
                        value={state.rz}
                        onChange={rz => {
                            api.setRotation(vm, target, state.rx, state.ry, rz);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <div className={styles.propSubTitle}>外观</div>
                <PropRow label="可见">
                    <input
                        checked={api.getVisible3D(target)}
                        type="checkbox"
                        onChange={e => {
                            api.setVisible3D(vm, target, e.target.checked);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="缩放 %">
                    <NumField
                        value={state.scale3d}
                        onChange={value => {
                            api.setScale3D(vm, target, Math.max(0, value));
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="颜色">
                    <input
                        className={styles.propColor}
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(colorValue) ? colorValue : '#4c9aff'}
                        onChange={e => {
                            api.setColor(vm, target, e.target.value);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="不透明度 %">
                    <NumField
                        value={state.opacity}
                        onChange={value => {
                            api.setOpacity(vm, target, value);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <div className={styles.propSubTitle}>材质</div>
                <PropPair
                    a={<NumField
                        step={0.05}
                        value={api.getRoughness(target) == null ? 0.48 : api.getRoughness(target)}
                        onChange={value => {
                            api.setRoughness(vm, target, Math.max(0, Math.min(1, value)));
                            this.refresh();
                        }}
                    />}
                    b={<NumField
                        step={0.05}
                        value={api.getMetalness(target) == null ? 0.12 : api.getMetalness(target)}
                        onChange={value => {
                            api.setMetalness(vm, target, Math.max(0, Math.min(1, value)));
                            this.refresh();
                        }}
                    />}
                    labelA="粗糙度"
                    labelB="金属度"
                />
                {(() => {
                    const emissive = api.getEmissive(target);
                    return (
                        <PropRow label="自发光">
                            <div className={styles.modelRow}>
                                <input
                                    className={styles.propColor}
                                    type="color"
                                    value={/^#[0-9a-fA-F]{6}$/.test(emissive) ? emissive : '#ffffff'}
                                    onChange={e => {
                                        api.setEmissive(vm, target, e.target.value);
                                        this.refresh();
                                    }}
                                />
                                <button
                                    className={styles.miniBtn}
                                    title="清除自发光"
                                    type="button"
                                    onClick={() => {
                                        api.clearEmissive(vm, target);
                                        this.refresh();
                                    }}
                                >×</button>
                            </div>
                        </PropRow>
                    );
                })()}
                <PropRow label="线框">
                    <input
                        checked={Boolean(api.getWireframe(target))}
                        type="checkbox"
                        onChange={e => {
                            api.setWireframe(vm, target, e.target.checked);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="平面着色">
                    <input
                        checked={Boolean(api.getFlatShading(target))}
                        type="checkbox"
                        onChange={e => {
                            api.setFlatShading(vm, target, e.target.checked);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="材质模式">
                    <select
                        className={styles.propInput}
                        value={api.getMaterialMode(target) || 'standard'}
                        onChange={e => {
                            api.setMaterialMode(vm, target, e.target.value);
                            this.refresh();
                        }}
                    >
                        <option value="standard">标准</option>
                        <option value="unlit">不受光</option>
                    </select>
                </PropRow>
                <div className={styles.propSubTitle}>物理</div>
                <PropRow label="启用物理">
                    <input
                        checked={Boolean(state.physics)}
                        type="checkbox"
                        onChange={e => {
                            api.setPhysics(vm, target, e.target.checked);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropRow label="实体碰撞">
                    <input
                        checked={Boolean(state.solid)}
                        type="checkbox"
                        onChange={e => {
                            api.setSolid(vm, target, e.target.checked);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <PropPair
                    a={<NumField
                        step={0.1}
                        value={state.gravity}
                        onChange={value => {
                            api.setGravity(vm, target, value);
                            this.refresh();
                        }}
                    />}
                    b={<NumField
                        step={0.05}
                        value={state.bounce}
                        onChange={value => {
                            api.setBounce(vm, target, value);
                            this.refresh();
                        }}
                    />}
                    labelA="重力"
                    labelB="弹性"
                />
                <PropRow label="摩擦力">
                    <NumField
                        step={0.05}
                        value={state.friction}
                        onChange={value => {
                            api.setFriction(vm, target, value);
                            this.refresh();
                        }}
                    />
                </PropRow>
                <div className={styles.inspectorActions}>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.setPosition(vm, target, 0, pose.y, pose.z);
                            this.refresh();
                        }}
                    >位置居中</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.setRotation(vm, target, 0, 0, 0);
                            this.refresh();
                        }}
                    >旋转归零</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.setScale3D(vm, target, 100);
                            this.refresh();
                        }}
                    >缩放 100%</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.resetMaterial(vm, target);
                            this.refresh();
                        }}
                    >重置材质</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.snapToGround(vm, target);
                            this.refresh();
                        }}
                    >贴地</button>
                    <button
                        className={styles.smallBtn}
                        type="button"
                        onClick={() => {
                            api.stopMotion3D(vm, target);
                            this.refresh();
                        }}
                    >停止运动</button>
                </div>
                <div className={styles.inspectorHint}>
                    按空格键或点击 ▶ 运行项目，可以在右上角舞台预览中实时查看 3D 效果。
                </div>
            </React.Fragment>
        );
    }
    renderTarget () {
        const {vm} = this.props;
        const target = getEditingTarget(vm);
        if (!target) {
            return <div className={styles.inspectorHint}>没有选中的角色。</div>;
        }
        if (target.isStage) return this.renderStage();
        if (is3DTarget(target)) return this.render3DTarget(target);
        return this.render2DTarget(target);
    }
    render () {
        return (
            <div className={styles.inspectorBody}>
                {this.props.node ? this.renderNode() : this.renderTarget()}
            </div>
        );
    }
}

Inspector.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    node: PropTypes.object,
    nodes: PropTypes.array,
    sprites: PropTypes.array,
    onSelectNode: PropTypes.func,
    onNodeChange: PropTypes.func,
    onNodeDelete: PropTypes.func,
    onNodeDuplicate: PropTypes.func,
    onNodeReparent: PropTypes.func
};

/* ------------------------------------------------------------------ */
/* 2D canvas                                                           */
/* ------------------------------------------------------------------ */

export class Canvas2D extends React.Component {
    constructor (props) {
        super(props);
        // draft：拖动中的临时坐标。拖动过程只更新本地草稿，松手才写回项目，
        // 避免每一帧都触发 emitProjectChanged + 全界面重渲染（这是拖拽发涩的根因）。
        this.state = {fit: 1, zoom: null, draft: null, palette: null};
        this.outer = null;
        this.surface = null;
        this.drag = null;
        this.outerObserver = null;
        this.setOuter = this.setOuter.bind(this);
        this.setSurface = this.setSurface.bind(this);
        this.measure = this.measure.bind(this);
        this.handlePointerMove = this.handlePointerMove.bind(this);
        this.handlePointerUp = this.handlePointerUp.bind(this);
        this.handleSurfacePointerDown = this.handleSurfacePointerDown.bind(this);
        this.handleSurfaceDoubleClick = this.handleSurfaceDoubleClick.bind(this);
        this.pickFromPalette = this.pickFromPalette.bind(this);
        this.zoomIn = this.zoomIn.bind(this);
        this.zoomOut = this.zoomOut.bind(this);
        this.zoomFit = this.zoomFit.bind(this);
        this.handleWheel = this.handleWheel.bind(this);
    }
    componentDidMount () {
        this.measure();
        window.addEventListener('resize', this.measure);
        const {vm} = this.props;
        this.onProjectStart = () => {
            getNodes(vm)
                .filter(node => node.kind === 'audio' && node.props && node.props.autoplay)
                .forEach(node => playNodeTone(node));
        };
        if (vm) vm.on('PROJECT_RUN_START', this.onProjectStart);
    }
    componentWillUnmount () {
        window.removeEventListener('resize', this.measure);
        window.removeEventListener('pointermove', this.handlePointerMove);
        window.removeEventListener('pointerup', this.handlePointerUp);
        if (this.outerObserver) {
            this.outerObserver.disconnect();
            this.outerObserver = null;
        }
        const {vm} = this.props;
        if (vm && this.onProjectStart) vm.off('PROJECT_RUN_START', this.onProjectStart);
    }
    setOuter (node) {
        if (this.outerObserver) {
            this.outerObserver.disconnect();
            this.outerObserver = null;
        }
        this.outer = node;
        if (node && typeof ResizeObserver !== 'undefined') {
            this.outerObserver = new ResizeObserver(() => this.measure());
            this.outerObserver.observe(node);
        }
    }
    setSurface (node) {
        this.surface = node;
    }
    getScale () {
        return this.state.zoom === null ? this.state.fit : this.state.zoom;
    }
    measure () {
        if (!this.outer) return;
        const width = this.outer.clientWidth || STAGE_WIDTH;
        const height = this.outer.clientHeight || STAGE_HEIGHT;
        const fit = Math.max(0.3, Math.min(2,
            Math.min((width - 56) / STAGE_WIDTH, (height - 56) / STAGE_HEIGHT)));
        if (Math.abs(fit - this.state.fit) > 0.004) this.setState({fit});
    }
    zoomIn () {
        this.setState({zoom: Math.min(3, round2(this.getScale() + 0.15))});
    }
    zoomOut () {
        this.setState({zoom: Math.max(0.3, round2(this.getScale() - 0.15))});
    }
    zoomFit () {
        this.setState({zoom: null});
    }
    handleWheel (event) {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        if (event.deltaY < 0) this.zoomIn();
        else this.zoomOut();
    }
    toStagePoint (event) {
        const rect = this.surface.getBoundingClientRect();
        const scale = this.getScale();
        return {
            x: (event.clientX - rect.left) / scale - STAGE_WIDTH / 2,
            y: STAGE_HEIGHT / 2 - (event.clientY - rect.top) / scale
        };
    }
    handleSurfacePointerDown (event) {
        if (event.target !== this.surface && event.target !== event.currentTarget) return;
        this.focusCanvas();
        if (this.props.onSelectNode) this.props.onSelectNode(null);
    }
    /** 让焦点回到画布，这样 Ctrl+Z、方向键等编辑器快捷键不会被积木区抢走 */
    focusCanvas () {
        if (this.outer && typeof this.outer.focus === 'function') {
            try {
                this.outer.focus({preventScroll: true});
            } catch (e) {
                this.outer.focus();
            }
        }
    }
    handleSurfaceDoubleClick (event) {
        if (!this.props.onCreateNode) return;
        if (event.target !== this.surface && event.target !== event.currentTarget) return;
        const point = this.toStagePoint(event);
        this.setState({palette: {x: round2(point.x), y: round2(point.y)}});
    }
    pickFromPalette (kind) {
        const at = this.state.palette;
        this.setState({palette: null});
        if (at && this.props.onCreateNode) this.props.onCreateNode(kind, at);
    }
    startDrag (event, drag) {
        event.preventDefault();
        event.stopPropagation();
        this.focusCanvas();
        const point = this.toStagePoint(event);
        this.drag = {
            kind: drag.kind,
            node: drag.node,
            id: drag.id,
            initX: drag.initX,
            initY: drag.initY,
            startX: point.x,
            startY: point.y,
            moved: false
        };
        window.addEventListener('pointermove', this.handlePointerMove);
        window.addEventListener('pointerup', this.handlePointerUp);
    }
    handleSpritePointerDown (event, target) {
        const {vm, onSelectNode, onSelectTarget} = this.props;
        if (onSelectNode) onSelectNode(null);
        if (onSelectTarget) onSelectTarget(target.id);
        try {
            vm.setEditingTarget(target.id);
            vm.emitTargetsUpdate();
        } catch (e) {
            // ignore
        }
        this.startDrag(event, {kind: 'sprite', id: target.id, initX: target.x, initY: target.y});
    }
    handleNodePointerDown (event, node) {
        if (this.props.onSelectNode) this.props.onSelectNode(node.id);
        // 锁定的节点只能选中，不能拖动
        if (node.locked) return;
        this.startDrag(event, {kind: 'node', node, id: node.id, initX: node.x, initY: node.y, moved: false});
    }
    handlePointerMove (event) {
        if (!this.drag) return;
        const point = this.toStagePoint(event);
        const dx = point.x - this.drag.startX;
        const dy = point.y - this.drag.startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.drag.moved = true;
        if (this.drag.kind === 'node') {
            if (!this.drag.moved) return;
            this.setState({
                draft: {
                    id: this.drag.id,
                    x: round2(this.drag.initX + dx),
                    y: round2(this.drag.initY + dy)
                }
            });
            return;
        }
        const {vm} = this.props;
        let target;
        try {
            target = vm.runtime.getTargetById(this.drag.id);
        } catch (e) {
            target = null;
        }
        if (!target) return;
        target.setXY(round2(this.drag.initX + dx), round2(this.drag.initY + dy), true);
        if (is3DTarget(target)) notify(vm);
        vm.emitTargetsUpdate(false);
    }
    handlePointerUp () {
        if (!this.drag) return;
        const drag = this.drag;
        const draft = this.state.draft;
        this.drag = null;
        window.removeEventListener('pointermove', this.handlePointerMove);
        window.removeEventListener('pointerup', this.handlePointerUp);
        if (drag.kind === 'node') {
            if (drag.moved && draft && draft.id === drag.id) {
                if (this.props.onMoveNode) this.props.onMoveNode(draft.id, draft.x, draft.y);
            } else if (!drag.moved && drag.node) {
                if (drag.node.kind === 'button') {
                    fireNodeSignal(this.props.vm, drag.node.text);
                } else if (drag.node.kind === 'audio') {
                    playNodeTone(drag.node);
                }
            }
        }
        if (draft) this.setState({draft: null});
        this.props.onAfterDrag && this.props.onAfterDrag();
    }
    renderNode (node, world, order, selected) {
        const alpha = Math.max(0, Math.min(100, node.opacity === undefined ? 100 : node.opacity)) / 100;
        const style = {
            position: 'absolute',
            left: STAGE_WIDTH / 2 + world.x,
            top: STAGE_HEIGHT / 2 - world.y,
            width: node.width,
            height: node.height,
            transform: `translate(-50%, -50%) rotate(${node.rotation}deg)`,
            opacity: (node.visible === false ? 0.35 : 1) * alpha,
            boxSizing: 'border-box',
            cursor: node.locked ? 'default' : 'move',
            // 父节点在下、子节点在上，和 Godot 的绘制顺序一致；zIndex 可在检查器里微调
            zIndex: selected ? 60 : Math.max(8, Math.min(54, 20 + order + (node.zIndex || 0)))
        };
        const props = node.props || {};
        const selectedRing = selected ? {
            boxShadow: '0 0 0 2px #ffffff, 0 0 0 4px #855cd6'
        } : {};
        let inner = null;
        const centerCard = {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            background: '#ffffff',
            border: `2px solid ${node.color}`,
            borderRadius: 8,
            boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
            ...selectedRing
        };
        switch (node.kind) {
        case 'rect':
        case 'circle':
            Object.assign(style, {
                background: hexToRgba(node.color, 0.28),
                border: `2px solid ${node.color}`,
                borderRadius: node.kind === 'circle' ? '50%' : 6,
                ...selectedRing
            });
            break;
        case 'sprite2d':
            Object.assign(style, {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: `linear-gradient(160deg, ${node.color}, ${hexToRgba(node.color, 0.55)})`,
                border: `2px solid ${node.color}`,
                borderRadius: 8,
                overflow: 'hidden',
                ...selectedRing
            });
            inner = (
                <svg height="60%" viewBox="0 0 48 48" width="60%">
                    <path d="M5 39 18 21l8 11 6-7 11 14z" fill="#ffffff" opacity="0.85" />
                    <circle cx="33" cy="14" fill="#ffffff" opacity="0.9" r="4.5" />
                </svg>
            );
            break;
        case 'label':
            Object.assign(style, {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                color: node.color,
                fontSize: Math.max(10, Math.min(48, Math.round(props.fontSize || node.height * 0.55))),
                fontWeight: 700,
                lineHeight: 1.1,
                whiteSpace: 'pre-wrap',
                overflow: 'hidden',
                textShadow: '0 1px 0 rgba(255,255,255,0.6)',
                background: selected ? 'rgba(133,92,214,0.12)' : 'transparent',
                outline: selected ? '2px solid #855cd6' : 'none',
                ...selectedRing
            });
            inner = node.text || '标签';
            break;
        case 'button':
            Object.assign(style, {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                background: node.color,
                border: 'none',
                borderRadius: 8,
                fontSize: Math.max(9, Math.min(28, Math.round(props.fontSize || 14))),
                fontWeight: 700,
                boxShadow: selected ? '0 0 0 2px #ffffff, 0 0 0 4px #855cd6' : '0 2px 6px rgba(0,0,0,0.18)',
                overflow: 'hidden',
                ...selectedRing
            });
            inner = node.text || '按钮';
            break;
        case 'progress':
            Object.assign(style, {
                display: 'flex',
                alignItems: 'center',
                background: 'rgba(0,0,0,0.10)',
                border: `2px solid ${node.color}`,
                borderRadius: 999,
                overflow: 'hidden',
                ...selectedRing
            });
            inner = (
                <React.Fragment>
                    <span
                        style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: `${Math.max(0, Math.min(100, (props.value / Math.max(1, props.max)) * 100))}%`,
                            background: node.color,
                            opacity: 0.75
                        }}
                    />
                    <span
                        style={{
                            position: 'relative',
                            width: '100%',
                            textAlign: 'center',
                            fontSize: Math.max(8, Math.min(14, Math.round(node.height * 0.45))),
                            fontWeight: 700,
                            color: 'var(--fw-text)'
                        }}
                    >
                        {Math.round(props.value)} / {Math.round(props.max)}
                    </span>
                </React.Fragment>
            );
            break;
        case 'audio':
            Object.assign(style, centerCard);
            inner = (
                <React.Fragment>
                    <NodeGlyph color={node.color} kind="audio" size={Math.max(12, Math.min(20, node.height * 0.42))} />
                    <span
                        style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: 'var(--fw-text)',
                            maxWidth: node.width - 44,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {node.name}
                    </span>
                    <span style={{color: node.color, fontSize: 12, fontWeight: 800}}>▶</span>
                </React.Fragment>
            );
            break;
        case 'timer':
            Object.assign(style, centerCard);
            inner = (
                <React.Fragment>
                    <NodeGlyph color={node.color} kind="timer" size={Math.max(12, Math.min(20, node.height * 0.42))} />
                    <span style={{fontSize: 10, fontWeight: 700, color: 'var(--fw-text)'}}>
                        等待 {Number(props.waitTime).toFixed(1)}s
                    </span>
                </React.Fragment>
            );
            break;
        case 'camera2d':
            Object.assign(style, {
                border: `2px dashed ${node.color}`,
                borderRadius: 6,
                background: 'rgba(133,92,214,0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                ...selectedRing
            });
            inner = (
                <span style={{fontSize: 10, fontWeight: 700, color: node.color}}>
                    Camera2D ×{Number(props.zoom).toFixed(1)}
                </span>
            );
            break;
        case 'marker':
            Object.assign(style, {borderRadius: '50%', ...selectedRing});
            inner = (
                <React.Fragment>
                    <span style={{
                        position: 'absolute',
                        left: '50%',
                        top: 0,
                        bottom: 0,
                        width: 2,
                        marginLeft: -1,
                        background: node.color
                    }} />
                    <span style={{
                        position: 'absolute',
                        top: '50%',
                        left: 0,
                        right: 0,
                        height: 2,
                        marginTop: -1,
                        background: node.color
                    }} />
                </React.Fragment>
            );
            break;
        case 'area2d':
            Object.assign(style, {
                border: `2px dashed ${node.color}`,
                borderRadius: 8,
                background: hexToRgba(node.color, 0.16),
                ...selectedRing
            });
            break;
        case 'characterbody':
            Object.assign(style, {
                border: `2px solid ${node.color}`,
                background: hexToRgba(node.color, 0.18),
                borderRadius: '999px 999px 10px 10px',
                ...selectedRing
            });
            inner = (
                <span style={{
                    position: 'absolute',
                    left: '50%',
                    top: '12%',
                    width: '52%',
                    paddingBottom: '52%',
                    transform: 'translateX(-50%)',
                    borderRadius: '50%',
                    background: hexToRgba(node.color, 0.55)
                }} />
            );
            break;
        case 'particles': {
            const amount = Math.max(1, Math.min(80, Math.round(props.amount || 12)));
            const dots = [];
            for (let i = 0; i < amount; i++) {
                const x = 12 + ((i * 37) % 76);
                const y = 12 + ((i * 53) % 76);
                dots.push((
                    <span
                        key={i}
                        className={styles.nodeParticle}
                        style={{
                            left: `${x}%`,
                            top: `${y}%`,
                            width: 3 + (i % 3),
                            height: 3 + (i % 3),
                            background: node.color,
                            animationDelay: `${(i % 10) * 0.18}s`
                        }}
                    />
                ));
            }
            Object.assign(style, {
                border: `1px dashed ${node.color}`,
                borderRadius: 8,
                background: 'rgba(255,255,255,0.45)',
                overflow: 'hidden',
                ...selectedRing
            });
            inner = dots;
            break;
        }
        case 'light2d':
            Object.assign(style, {
                borderRadius: '50%',
                background: `radial-gradient(circle, ${hexToRgba(node.color, 0.8)} 0%, ${hexToRgba(node.color, 0.25)} 52%, rgba(255,255,255,0) 72%)`,
                ...selectedRing
            });
            break;
        case 'line2d':
            Object.assign(style, {height: Math.max(12, node.height), ...selectedRing});
            inner = (
                <React.Fragment>
                    <span style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: '50%',
                        height: 3,
                        marginTop: -1.5,
                        borderRadius: 2,
                        background: node.color
                    }} />
                    <span style={{
                        position: 'absolute',
                        left: -4,
                        top: '50%',
                        width: 8,
                        height: 8,
                        marginTop: -4,
                        borderRadius: '50%',
                        background: node.color
                    }} />
                    <span style={{
                        position: 'absolute',
                        right: -4,
                        top: '50%',
                        width: 8,
                        height: 8,
                        marginTop: -4,
                        borderRadius: '50%',
                        background: node.color
                    }} />
                </React.Fragment>
            );
            break;
        case 'polygon2d': {
            const sides = Math.max(3, Math.min(12, Math.round(props.sides || 6)));
            const points = [];
            for (let i = 0; i < sides; i++) {
                const angle = (Math.PI * 2 * i) / sides - Math.PI / 2;
                points.push(`${50 + Math.cos(angle) * 50}% ${50 + Math.sin(angle) * 50}%`);
            }
            Object.assign(style, {
                background: hexToRgba(node.color, 0.42),
                clipPath: `polygon(${points.join(', ')})`,
                ...selectedRing
            });
            break;
        }
        default:
            Object.assign(style, {
                border: `2px dashed ${node.color}`,
                borderRadius: 4,
                background: selected ? 'rgba(133,92,214,0.1)' : 'rgba(255,255,255,0.25)',
                ...selectedRing
            });
            inner = (
                <React.Fragment>
                    <span style={{
                        position: 'absolute',
                        left: '50%',
                        top: 0,
                        bottom: 0,
                        width: 1,
                        background: node.color,
                        opacity: 0.75
                    }} />
                    <span style={{
                        position: 'absolute',
                        top: '50%',
                        left: 0,
                        right: 0,
                        height: 1,
                        background: node.color,
                        opacity: 0.75
                    }} />
                </React.Fragment>
            );
            break;
        }
        return (
            <div
                key={node.id}
                data-fw-node={node.id}
                style={style}
                title={node.name}
                onPointerDown={e => this.handleNodePointerDown(e, node)}
            >
                {inner}
            </div>
        );
    }
    renderSprites () {
        const {vm, selectedNodeId, focusSpriteId} = this.props;
        const targets = getTargets(vm).filter(target => (
            !target.isStage && (!focusSpriteId || target.id === focusSpriteId)
        ));
        const editing = getEditingTarget(vm);
        return targets.map((target, index) => {
            const is3d = is3DTarget(target);
            const selected = !selectedNodeId && editing && editing.id === target.id;
            const left = STAGE_WIDTH / 2 + target.x;
            const top = STAGE_HEIGHT / 2 - target.y;
            const rotation = (Number(target.direction) || 90) - 90;
            if (is3d) {
                const poseScale = ((Number(target.size) || 100) / 100) * 0.9;
                return (
                    <div
                        key={target.id}
                        title={`${target.getName()}（3D 角色，拖动可移动）`}
                        style={{
                            position: 'absolute',
                            left,
                            top,
                            transform: `translate(-50%, -50%) scale(${Math.max(0.2, poseScale)})`,
                            zIndex: selected ? 55 : 10 + index,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 2,
                            cursor: 'move',
                            padding: '6px 10px',
                            borderRadius: 10,
                            background: 'rgba(244, 240, 255, 0.94)',
                            border: selected ? '2px solid #855cd6' : '1px dashed #9966ff',
                            boxShadow: selected ? '0 0 0 2px #ffffff, 0 0 0 4px #855cd6' : '0 4px 10px rgba(0,0,0,0.12)',
                            opacity: target.visible ? 1 : 0.5
                        }}
                        onPointerDown={e => this.handleSpritePointerDown(e, target)}
                    >
                        <CubeGlyph size={44} />
                        <span style={{fontSize: 11, fontWeight: 700, color: '#6a42b8', whiteSpace: 'nowrap'}}>
                            {target.getName()}
                        </span>
                    </div>
                );
            }
            const visual = getCostumeVisual(target);
            const size = Math.max(0, Number(target.size) || 100) / 100;
            const width = visual.width * size;
            const height = visual.height * size;
            // 锚点取造型旋转中心：角色坐标正好落在造型的这个点位上，和舞台里看到的位置一致
            const centerX = Math.min(width, visual.centerX * size);
            const centerY = Math.min(height, visual.centerY * size);
            return (
                <img
                    key={target.id}
                    alt={target.getName()}
                    className={classNames(styles.canvasSprite, selected && styles.canvasSpriteSelected)}
                    draggable={false}
                    src={visual.url}
                    style={{
                        left: left - centerX,
                        top: top - centerY,
                        width,
                        height,
                        transform: `rotate(${rotation}deg)`,
                        transformOrigin: `${centerX}px ${centerY}px`,
                        opacity: target.visible ? 1 : 0.45,
                        // 保持角色自身的图层顺序，叠放关系与舞台一致
                        zIndex: selected ? 55 : 10 + index
                    }}
                    onPointerDown={e => this.handleSpritePointerDown(e, target)}
                />
            );
        });
    }
    /** 画布上的节点行：舞台根节点 + 每个角色下的节点，带真实世界坐标
     *  focusSpriteId 指定时只看这个角色名下的节点（配合 VS Code 模式的画布标签页）
     */
    getNodeRows () {
        const {vm, focusSpriteId} = this.props;
        const nodes = getNodes(vm);
        const spriteWorld = getSpriteWorldMap(vm);
        if (focusSpriteId) {
            return walkNodeTree(nodes, {
                parentId: focusSpriteId,
                baseWorld: spriteWorld.get(focusSpriteId) || {x: 0, y: 0}
            });
        }
        const rows = walkNodeTree(nodes, {});
        getTargets(vm).filter(target => !target.isStage).forEach(target => {
            rows.push(...walkNodeTree(nodes, {parentId: target.id, baseWorld: spriteWorld.get(target.id)}));
        });
        return rows;
    }
    render () {
        const {selectedNodeId} = this.props;
        const scale = this.getScale();
        return (
            <div className={styles.canvas2dRoot} ref={this.setOuter} tabIndex={-1} onWheel={this.handleWheel}>
                <div className={styles.canvas2dStageWrap}>
                    <div
                        className={styles.canvas2dBox}
                        style={{width: STAGE_WIDTH * scale, height: STAGE_HEIGHT * scale}}
                    >
                        <div
                            className={styles.canvasSurface}
                            ref={this.setSurface}
                            style={{
                                width: STAGE_WIDTH,
                                height: STAGE_HEIGHT,
                                transform: `scale(${scale})`,
                                backgroundImage: this.props.showGrid ? [
                                    'repeating-linear-gradient(to right, rgba(120,120,120,0.16) 0 1px, transparent 1px 16px)',
                                    'repeating-linear-gradient(to bottom, rgba(120,120,120,0.16) 0 1px, transparent 1px 16px)'
                                ].join(',') : undefined
                            }}
                            onPointerDown={this.handleSurfacePointerDown}
                            onDoubleClick={this.handleSurfaceDoubleClick}
                            onContextMenu={event => {
                                if (this.props.onCanvasMenu) {
                                    this.props.onCanvasMenu(event, {
                                        scale,
                                        selectedNodeId
                                    });
                                } else {
                                    event.preventDefault();
                                }
                            }}
                        >
                            <span className={styles.canvasAxisV} />
                            <span className={styles.canvasAxisH} />
                            {this.getNodeRows().map((entry, order) => {
                                const {node, world} = entry;
                                const draft = this.state.draft;
                                if (node.visible === false && node.id !== selectedNodeId) return null;
                                const shown = draft && draft.id === node.id ? {
                                    x: round2(world.x - node.x + draft.x),
                                    y: round2(world.y - node.y + draft.y)
                                } : world;
                                return this.renderNode(node, shown, order, node.id === selectedNodeId);
                            })}
                            {this.renderSprites()}
                        </div>
                    </div>
                </div>
                <div className={styles.canvasZoom}>
                    <button title="缩小" type="button" onClick={this.zoomOut}>－</button>
                    <span title="当前缩放">{Math.round(scale * 100)}%</span>
                    <button title="放大" type="button" onClick={this.zoomIn}>＋</button>
                    <button title="适应当前窗口" type="button" onClick={this.zoomFit}>适应</button>
                </div>
                {this.state.palette ? (
                    <NodePalette
                        onClose={() => this.setState({palette: null})}
                        onPick={this.pickFromPalette}
                    />
                ) : null}
            </div>
        );
    }
}

Canvas2D.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    selectedNodeId: PropTypes.string,
    showGrid: PropTypes.bool,
    focusSpriteId: PropTypes.string,
    onSelectNode: PropTypes.func,
    onSelectTarget: PropTypes.func,
    onMoveNode: PropTypes.func,
    onCreateNode: PropTypes.func,
    onAfterDrag: PropTypes.func,
    onCanvasMenu: PropTypes.func
};

const hexToRgba = (hex, alpha) => {
    if (typeof hex !== 'string') return `rgba(76, 154, 255, ${alpha})`;
    let value = hex.replace('#', '');
    if (value.length === 3) {
        value = value.split('').map(ch => ch + ch).join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(value)) return `rgba(76, 154, 255, ${alpha})`;
    const num = parseInt(value, 16);
    return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
};

/* ------------------------------------------------------------------ */
/* 3D landing view (when the editing target is not a 3D sprite)        */
/* ------------------------------------------------------------------ */

export class Modeler3DLanding extends React.Component {
    constructor (props) {
        super(props);
        this.state = {busy: false, confirmId: null};
        this.handleCreate = this.handleCreate.bind(this);
        this.handleRemove = this.handleRemove.bind(this);
    }
    handleCreate (shape) {
        if (this.state.busy) return;
        this.setState({busy: true});
        create3DSpriteOfShape(this.props.vm, shape).then(() => {
            this.setState({busy: false});
        }).catch(() => {
            this.setState({busy: false});
        });
    }
    // 删除 3D 角色：第一次点变成“确认删除”，3 秒内再点一次才真正删掉
    handleRemove (target) {
        if (this.state.confirmId !== target.id) {
            this.setState({confirmId: target.id});
            window.clearTimeout(this.confirmTimer);
            this.confirmTimer = window.setTimeout(() => {
                this.setState({confirmId: null});
            }, 3000);
            return;
        }
        window.clearTimeout(this.confirmTimer);
        this.setState({confirmId: null});
        const {vm} = this.props;
        vm.deleteSprite(target.id);
        vm.emitTargetsUpdate();
    }
    componentWillUnmount () {
        window.clearTimeout(this.confirmTimer);
    }
    render () {
        const {vm} = this.props;
        const sprites3d = getTargets(vm).filter(target => !target.isStage && is3DTarget(target));
        const editing = getEditingTarget(vm);
        return (
            <div className={styles.landing3d}>
                <div className={styles.landingInner}>
                    <div className={styles.landingHeader}>
                        <CubeGlyph size={34} />
                        <div>
                            <div className={styles.landingTitle}>3D 工作区</div>
                        </div>
                    </div>
                    {editing && !editing.isStage && !is3DTarget(editing) ? (
                        <div className={styles.landingNotice}>
                            当前为 2D 角色，新建或选择 3D 角色进入建模。
                        </div>
                    ) : null}
                    <div className={styles.landingSectionTitle}>新建 3D 角色（基础几何体）</div>
                    <div className={styles.landingShapeGrid}>
                        {PRIMITIVE_DEFINITIONS.map(def => (
                            <button
                                key={def.id}
                                className={styles.landingShapeCard}
                                disabled={this.state.busy}
                                type="button"
                                onClick={() => this.handleCreate(def.id)}
                            >
                                <ShapeGlyph shape={def.id} size={42} />
                                <span>{def.label}</span>
                            </button>
                        ))}
                    </div>
                    <div className={styles.landingSectionTitle}>已有的 3D 角色</div>
                    {sprites3d.length ? (
                        <div className={styles.landingSpriteList}>
                            {sprites3d.map(target => (
                                <div className={styles.landingSpriteItem} key={target.id}>
                                    <button
                                        className={styles.landingSpriteCard}
                                        type="button"
                                        onClick={() => {
                                            vm.setEditingTarget(target.id);
                                            vm.emitTargetsUpdate();
                                        }}
                                    >
                                        <CubeGlyph size={22} />
                                        <span>{target.getName()}</span>
                                        <span className={styles.landingSpriteGo}>打开建模 →</span>
                                    </button>
                                    <button
                                        className={classNames(
                                            styles.landingSpriteDelete,
                                            this.state.confirmId === target.id && styles.landingSpriteDeleteArmed
                                        )}
                                        title={this.state.confirmId === target.id ?
                                            '再点一次即可删除这个 3D 角色' : `删除 3D 角色「${target.getName()}」`}
                                        type="button"
                                        onClick={() => this.handleRemove(target)}
                                    >
                                        {this.state.confirmId === target.id ? '确认删除' : '✕'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className={styles.landingEmpty}>还没有 3D 角色，点击上方任意几何体创建第一个吧。</div>
                    )}
                    <div className={styles.landingImportBox}>
                        <div className={styles.landingImportTitle}>导入 / 导出模型</div>
                        <div className={styles.landingImportText}>
                            支持 <b>.glb</b> / <b>.gltf</b> / <b>.obj</b>，可导出为 GLB / OBJ。
                        </div>
                    </div>
                </div>
            </div>
        );
    }
}

Modeler3DLanding.propTypes = {vm: PropTypes.instanceOf(VM).isRequired};

/* ------------------------------------------------------------------ */
/* Extensions & resources                                             */
/* ------------------------------------------------------------------ */

// 扩展就是资源：内置扩展在这里一键添加，素材 / 模板随后逐步补齐
const EXTENSION_ITEMS = [
    {
        id: 'floorwarp3d',
        title: 'FloorWarp 3D',
        desc: '3D 场景、模型、物理、灯光、粒子与相机积木，共 156 块。',
        tag: '内置',
        color: '#855cd6'
    },
    {
        id: 'vector',
        title: '矢量绘图',
        desc: '在舞台上画线、矩形、圆、三角形与文字，参考 PenguinMod Vector。',
        tag: '新增',
        color: '#ff6680'
    },
    {
        id: 'json',
        title: 'JSON 数据',
        desc: '解析、查询与修改 JSON 文本，方便和终端、后端接口交换数据。',
        tag: '新增',
        color: '#0fbd8c'
    },
    {
        id: 'string',
        title: '文本工具',
        desc: '截取、分割、替换、大小写与查找等常用文本处理积木。',
        tag: '新增',
        color: '#4c97ff'
    },
    {
        id: 'pen',
        title: '画笔',
        desc: '用积木在舞台上绘制彩色线条。',
        tag: '内置',
        color: '#0fbd8c'
    },
    {
        id: 'music',
        title: '音乐',
        desc: '演奏乐器、鼓点与音符。',
        tag: '内置',
        color: '#d65cd6'
    },
    {
        id: 'text2speech',
        title: '文字朗读',
        desc: '把文字读出来（需要联网）。',
        tag: '内置',
        color: '#ff8c1a'
    },
    {
        id: 'translate',
        title: '翻译',
        desc: '在多种语言之间翻译文本（需要联网）。',
        tag: '内置',
        color: '#4c97ff'
    },
    {
        id: 'videoSensing',
        title: '视频侦测',
        desc: '用摄像头侦测动作与方向。',
        tag: '内置',
        color: '#0fbd8c'
    },
    {
        id: 'tw',
        title: 'TurboWarp 积木',
        desc: '按键、鼠标、字符串等实用工具积木。',
        tag: '内置',
        color: '#ff4c4c'
    }
];

/** 原「即将上线」占位已全部兑现为真实 3D 主题扩展，与扩展中心共享同一份目录 */
const FEATURED_3D_ITEMS = FLOORWARP_EXTENSION_ITEMS.filter(item => item.group === '3D 主题');

/** 「扩展」页签的完整清单：常用内置扩展在前，后面接 FloorWarp 本地扩展库（与扩展中心弹窗同一份） */
const STORE_EXTENSION_ITEMS = EXTENSION_ITEMS
    .map(item => Object.assign({group: '常用内置'}, item))
    .concat(FLOORWARP_EXTENSION_ITEMS.filter(item =>
        item.group !== '3D 主题' && !EXTENSION_ITEMS.some(own => own.id === item.id)));

const STORE_EXTENSION_GROUPS = [];
STORE_EXTENSION_ITEMS.forEach(item => {
    let group = STORE_EXTENSION_GROUPS.filter(entry => entry.name === item.group)[0];
    if (!group) {
        group = {name: item.group, items: []};
        STORE_EXTENSION_GROUPS.push(group);
    }
    group.items.push(item);
});

const getLoadedExtensionIds = vm => {
    const ids = new Set();
    const info = vm && vm.runtime && vm.runtime._blockInfo;
    if (Array.isArray(info)) {
        info.forEach(entry => {
            if (entry && entry.id) ids.add(entry.id);
        });
    }
    return ids;
};

export class StorePanel extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            loaded: getLoadedExtensionIds(props.vm),
            busy: null,
            notice: null,
            error: null
        };
        this.handleExtensionAdded = this.handleExtensionAdded.bind(this);
        this.handleLoad = this.handleLoad.bind(this);
    }
    componentDidMount () {
        const {vm} = this.props;
        if (vm && typeof vm.on === 'function') vm.on('EXTENSION_ADDED', this.handleExtensionAdded);
        this.syncLoaded();
    }
    componentWillUnmount () {
        const {vm} = this.props;
        if (vm && typeof vm.off === 'function') vm.off('EXTENSION_ADDED', this.handleExtensionAdded);
    }
    handleExtensionAdded () {
        this.syncLoaded();
    }
    syncLoaded () {
        const loaded = getLoadedExtensionIds(this.props.vm);
        this.setState({loaded});
    }
    handleLoad (item) {
        const {vm} = this.props;
        if (!vm || !vm.extensionManager) return;
        this.setState({busy: item.id, error: null, notice: null});
        try {
            vm.extensionManager.loadExtensionIdSync(item.id);
            if (typeof vm.emitTargetsUpdate === 'function') vm.emitTargetsUpdate();
            this.syncLoaded();
            this.setState({busy: null, notice: `已添加扩展：${item.title}`});
        } catch (e) {
            this.setState({busy: null, error: `无法加载「${item.title}」：${e && e.message ? e.message : e}`});
        }
    }
    renderCard (item) {
        const {loaded, busy} = this.state;
        const added = loaded.has(item.id);
        return (
            <div key={item.id} className={styles.storeCard} data-fw-extension-id={item.id}>
                <div className={styles.storeCardTop}>
                    <span className={styles.storeCardIcon} style={{background: item.color}}>
                        {item.title.slice(0, 1)}
                    </span>
                    <span className={styles.storeCardTag}>{item.tag}</span>
                    {added ? <span className={styles.storeCardSoon}>已添加</span> : null}
                </div>
                <div className={styles.storeCardTitle}>{item.title}</div>
                <div className={styles.storeCardDesc}>{item.desc}</div>
                <button
                    className={added ? styles.storeCardBtnAdded : styles.storeCardBtnActive}
                    disabled={added || busy === item.id}
                    type="button"
                    onClick={() => this.handleLoad(item)}
                >{added ? '已添加' : busy === item.id ? '添加中…' : '添加到项目'}</button>
            </div>
        );
    }
    render () {
        const {onOpenLibrary} = this.props;
        const {notice, error} = this.state;
        return (
            <div className={styles.storePanel}>
                <div className={styles.storeHero}>
                    <div className={styles.storeHeroTitle}>扩展与资源</div>
                    <div className={styles.storeHeroSubtitle}>
                        {`共 ${STORE_EXTENSION_ITEMS.length} 个离线扩展，按分组排列，点「添加到项目」即可使用。`}
                    </div>
                </div>
                {error ? <div className={styles.storeNoticeError}>{error}</div> : null}
                {notice ? <div className={styles.storeNotice}>{notice}</div> : null}
                <div className={styles.storeSectionTitle}>3D 主题扩展 · FloorWarp 专属（{FEATURED_3D_ITEMS.length}）</div>
                <div className={styles.storeGrid}>
                    {FEATURED_3D_ITEMS.map(item => this.renderCard(item))}
                </div>
                <div className={styles.storeSectionTitle}>积木扩展</div>
                {STORE_EXTENSION_GROUPS.map(group => (
                    <React.Fragment key={group.name}>
                        <div className={styles.storeGroupTitle}>{`${group.name} · ${group.items.length}`}</div>
                        <div className={styles.storeGrid}>
                            {group.items.map(item => this.renderCard(item))}
                        </div>
                    </React.Fragment>
                ))}
                <div className={styles.storeSectionTitle}>统一扩展库</div>
                <div className={styles.storeMoreRow}>
                    <div className={styles.storeMoreText}>
                        本地扩展、3D 主题与 TurboWarp 在线库已完全合并：搜索即可连续批量添加，不关闭弹窗、不跳转网页。
                    </div>
                    <button className={styles.storeMoreBtn} type="button" onClick={onOpenLibrary}>
                        打开统一扩展库
                    </button>
                </div>
                <div className={styles.storeExamples}>
                    示例项目放在 FloorWarp 目录的 <b>projects</b> 文件夹里，也可以在「3D 模板库」扩展里一键载入平台跳跃、第一人称、物理弹球等 3D 场景。
                </div>
            </div>
        );
    }
}

StorePanel.propTypes = {
    onOpenLibrary: PropTypes.func,
    vm: PropTypes.instanceOf(VM).isRequired
};
