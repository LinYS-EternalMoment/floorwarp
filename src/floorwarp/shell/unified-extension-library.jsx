import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {FLOORWARP_CATALOG} from '../extensions/catalog.js';
import styles from './shell.css';

const TW_GALLERY_URL = 'https://extensions.turbowarp.org/generated-metadata/extensions-v0.json';
const FAV_KEY = 'fw.ext.favs.v1';
const CUSTOM_KEY = 'fw.ext.custom.v1';

const TABS = [
    {id: 'all', label: '全部'},
    {id: '3d', label: '3D 主题'},
    {id: 'local', label: '本地扩展'},
    {id: 'tw', label: 'TurboWarp 在线'},
    {id: 'loaded', label: '已加载'},
    {id: 'fav', label: '收藏'}
];

/** 常用内置 / VM 扩展（与扩展页签 EXTENSION_ITEMS 对齐） */
const BUILTIN_ITEMS = [
    {id: 'floorwarp3d', name: 'FloorWarp 3D', desc: '3D 场景、模型、物理、灯光、粒子与相机积木。', group: '3D 主题', color: '#855cd6'},
    {id: 'floorwarp2d', name: 'FloorWarp 2D 节点', desc: '2D 节点信号、运行时属性读写、计时器与节点创建删除。', group: '3D 主题', color: '#8b5cf6'},
    {id: 'vector', name: '矢量绘图', desc: '在舞台上绘制线、矩形、圆、三角形与文字。', group: '基础内置', color: '#4c97ff'},
    {id: 'json', name: 'JSON 数据', desc: '解析、查询、修改 JSON 文本。', group: '基础内置', color: '#5cb1d6'},
    {id: 'string', name: '文本工具', desc: '截取、分割、替换、大小写与查找。', group: '基础内置', color: '#4c97ff'},
    {id: 'tw', name: 'TurboWarp 积木', desc: '按键、鼠标、字符串等实用工具积木。', group: '基础内置', color: '#ff4c4c'},
    {id: 'pen', name: '画笔', desc: '用积木在舞台上绘制彩色线条。', group: '基础内置', color: '#0fbd8c'},
    {id: 'music', name: '音乐', desc: '演奏乐器、鼓点与音符。', group: '基础内置', color: '#d65cd6'},
    {id: 'text2speech', name: '文字朗读', desc: '把文字念出来（需要联网）。', group: '基础内置', color: '#ff8c1a'},
    {id: 'translate', name: '翻译', desc: '在多种语言之间翻译文本。', group: '基础内置', color: '#4c97ff'},
    {id: 'videoSensing', name: '视频侦测', desc: '用摄像头侦测动作与方向。', group: '基础内置', color: '#0fbd8c'},
    {id: 'microbit', name: 'micro:bit', desc: '连接 micro:bit 主板。', group: '硬件', color: '#ffab19'},
    {id: 'ev3', name: 'LEGO EV3', desc: '连接乐高 EV3 主机。', group: '硬件', color: '#ffab19'},
    {id: 'wedo2', name: 'LEGO WeDo 2.0', desc: '连接 WeDo 2.0 套装。', group: '硬件', color: '#ffab19'},
    {id: 'makeymakey', name: 'Makey Makey', desc: '把任意导体变成按键。', group: '硬件', color: '#ffab19'},
    {id: 'boost', name: 'LEGO BOOST', desc: '连接 BOOST 套装。', group: '硬件', color: '#ffab19'},
    {id: 'gdxfor', name: 'Go Direct Force', desc: '力与运动传感器。', group: '硬件', color: '#ffab19'}
].map(item => ({...item, kind: 'builtin', is3D: item.group === '3D 主题'}));

const LOCAL_ITEMS = FLOORWARP_CATALOG.map(item => ({
    id: item.id,
    name: item.name,
    desc: item.desc,
    group: item.group,
    color: item.color || '#855cd6',
    kind: 'local',
    is3D: /^3D/.test(item.group || '')
}));

const readFavs = () => {
    try {
        const raw = window.localStorage.getItem(FAV_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
    } catch (e) {
        return [];
    }
};

const writeFavs = list => {
    try {
        window.localStorage.setItem(FAV_KEY, JSON.stringify(list));
    } catch (e) {
        // ignore
    }
};

const readCustom = () => {
    try {
        const raw = window.localStorage.getItem(CUSTOM_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list.filter(item => typeof item === 'string' && item) : [];
    } catch (e) {
        return [];
    }
};

const writeCustom = list => {
    try {
        window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
    } catch (e) {
        // ignore
    }
};

const isHttpUrl = value => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (e) {
        return false;
    }
};

let cachedGallery = null;

/** 直接内联拉取 TurboWarp 在线扩展库元数据，不再跳转外部网页 */
const fetchTurboWarpGallery = () => {
    if (cachedGallery) return Promise.resolve(cachedGallery);
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    return window.fetch(TW_GALLERY_URL, {signal: ctrl ? ctrl.signal : undefined})
        .then(res => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        })
        .then(data => {
            const list = (data && Array.isArray(data.extensions) ? data.extensions : []).map(ext => ({
                id: ext.id,
                name: (ext.nameTranslations && (ext.nameTranslations['zh-cn'] || ext.nameTranslations.zh)) || ext.name,
                desc: (ext.descriptionTranslations && (ext.descriptionTranslations['zh-cn'] || ext.descriptionTranslations.zh)) || ext.description,
                extensionURL: `https://extensions.turbowarp.org/${ext.slug}.js`,
                iconURL: `https://extensions.turbowarp.org/${ext.image || 'images/unknown.svg'}`,
                group: 'TurboWarp 在线',
                color: '#4c97ff',
                kind: 'tw',
                is3D: /3d|three|webgl|voxel|mesh|shader/i.test(`${ext.name} ${ext.description} ${ext.id}`)
            }));
            cachedGallery = list;
            return list;
        })
        .finally(() => {
            if (timer) clearTimeout(timer);
        });
};

const isLoaded = (vm, id) => {
    try {
        return Boolean(vm && vm.extensionManager && vm.extensionManager.isExtensionLoaded(id));
    } catch (e) {
        return false;
    }
};

/**
 * 统一扩展库：FloorWarp 本地扩展 + 3D 主题扩展 + 内置扩展 + TurboWarp 在线库全在一个弹窗里。
 * 关键体验：
 *  - 添加扩展后**不关闭弹窗、不跳回代码页**，可连续批量添加；
 *  - TurboWarp 在线库直接内联加载，不再打开新网页；
 *  - 3D 主题一键批量添加。
 */
const UnifiedExtensionLibrary = props => {
    const {vm, onClose, className} = props;
    const [tab, setTab] = React.useState('all');
    const [query, setQuery] = React.useState('');
    const [favs, setFavs] = React.useState(readFavs);
    const [custom, setCustom] = React.useState(readCustom);
    const [urlInput, setUrlInput] = React.useState('');
    const [twItems, setTwItems] = React.useState(() => cachedGallery || []);
    const [twStatus, setTwStatus] = React.useState(cachedGallery ? 'ready' : 'loading');
    const [tip, setTip] = React.useState('');
    const [busy, setBusy] = React.useState('');
    const [addedCount, setAddedCount] = React.useState(0);
    const [loadedIds, setLoadedIds] = React.useState(() => (
        new Set((vm && vm.runtime && vm.runtime._blockInfo ? vm.runtime._blockInfo : []).map(c => c && c.id))
    ));

    const syncLoaded = React.useCallback(() => {
        setLoadedIds(new Set(
            (vm && vm.runtime && vm.runtime._blockInfo ? vm.runtime._blockInfo : []).map(c => c && c.id)
        ));
    }, [vm]);

    React.useEffect(() => {
        if (cachedGallery) return undefined;
        let alive = true;
        fetchTurboWarpGallery()
            .then(list => {
                if (alive) {
                    setTwItems(list);
                    setTwStatus('ready');
                }
            })
            .catch(() => {
                if (alive) setTwStatus('error');
            });
        return () => {
            alive = false;
        };
    }, []);

    React.useEffect(() => {
        const onKey = event => {
            if (event.key === 'Escape' && onClose) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const allItems = React.useMemo(() => {
        const customItems = custom.filter(url => !isLoaded(vm, url)).map(url => ({
            id: url,
            name: url,
            desc: '来自网络的自定义扩展，需要联网才能加载',
            group: '自定义 URL',
            color: '#0f8a6a',
            kind: 'custom',
            extensionURL: url,
            is3D: false
        }));
        return [...BUILTIN_ITEMS, ...LOCAL_ITEMS, ...twItems, ...customItems];
    }, [twItems, custom, vm, loadedIds]);

    const load = async item => {
        if (!vm || !vm.extensionManager || busy) return;
        if (isLoaded(vm, item.id)) {
            setTip(`「${item.name}」已经加载过了，可继续添加其它扩展`);
            return;
        }
        setBusy(item.id);
        setTip('');
        try {
            if (item.extensionURL) {
                await vm.extensionManager.loadExtensionURL(item.extensionURL);
            } else if (typeof vm.extensionManager.isBuiltinExtension === 'function' &&
                vm.extensionManager.isBuiltinExtension(item.id)) {
                vm.extensionManager.loadExtensionIdSync(item.id);
            } else {
                await vm.extensionManager.loadExtensionURL(item.id);
            }
            syncLoaded();
            setAddedCount(n => n + 1);
            setTip(`已添加「${item.name}」· 本次共添加 ${addedCount + 1} 个，弹窗保持打开可继续添加`);
        } catch (e) {
            setTip(`「${item.name}」加载失败：${(e && e.message) || e || '请检查网络或扩展地址'}`);
        } finally {
            setBusy('');
        }
    };

    const loadUrl = async () => {
        const url = String(urlInput || '').trim();
        if (!isHttpUrl(url)) {
            setTip('请输入以 http:// 或 https:// 开头的扩展地址');
            return;
        }
        await load({id: url, name: url, extensionURL: url});
        if (!isLoaded(vm, url)) return;
        setCustom(list => {
            if (list.indexOf(url) !== -1) return list;
            const next = list.concat(url);
            writeCustom(next);
            return next;
        });
        setUrlInput('');
    };

    const batchAdd3D = async () => {
        const items = allItems.filter(item => item.is3D && item.kind !== 'custom' && !isLoaded(vm, item.id));
        if (!items.length) {
            setTip('3D 主题扩展已经全部添加过了');
            return;
        }
        setTip(`正在批量添加 ${items.length} 个 3D 扩展…`);
        let ok = 0;
        for (const item of items) {
            try {
                if (item.extensionURL) await vm.extensionManager.loadExtensionURL(item.extensionURL);
                else if (typeof vm.extensionManager.isBuiltinExtension === 'function' &&
                    vm.extensionManager.isBuiltinExtension(item.id)) {
                    vm.extensionManager.loadExtensionIdSync(item.id);
                } else await vm.extensionManager.loadExtensionURL(item.id);
                ok += 1;
            } catch (e) {
                // 单个失败不影响其余批量添加
            }
        }
        syncLoaded();
        setAddedCount(n => n + ok);
        setTip(`批量添加完成：成功 ${ok} / ${items.length} 个 3D 扩展，弹窗保持打开`);
    };

    const toggleFav = id => {
        const next = favs.indexOf(id) === -1 ? favs.concat(id) : favs.filter(item => item !== id);
        setFavs(next);
        writeFavs(next);
    };

    const removeCustom = url => {
        const next = custom.filter(item => item !== url);
        setCustom(next);
        writeCustom(next);
    };

    const keyword = query.trim().toLowerCase();
    const match = item => {
        if (keyword && !(`${item.name} ${item.desc} ${item.id} ${item.group}`.toLowerCase().includes(keyword))) return false;
        if (tab === '3d') return Boolean(item.is3D);
        if (tab === 'local') return item.kind === 'local' || item.kind === '3d';
        if (tab === 'tw') return item.kind === 'tw' || item.kind === 'custom';
        if (tab === 'loaded') return loadedIds.has(item.id) || isLoaded(vm, item.id);
        if (tab === 'fav') return favs.indexOf(item.id) !== -1;
        return true;
    };

    const shown = allItems.filter(match);
    const groups = [];
    shown.forEach(item => {
        let group = groups.find(entry => entry.name === item.group);
        if (!group) {
            group = {name: item.group, items: []};
            groups.push(group);
        }
        group.items.push(item);
    });

    const renderCard = item => {
        const loaded = loadedIds.has(item.id) || isLoaded(vm, item.id);
        const fav = favs.indexOf(item.id) !== -1;
        return (
            <div
                className={classNames(styles.extItem, loaded && styles.extItemLoaded)}
                data-fw-extension-id={item.id}
                key={item.id}
            >
                <button
                    className={classNames(styles.extStar, fav && styles.extStarOn)}
                    title={fav ? '取消收藏' : '收藏'}
                    type="button"
                    onClick={() => toggleFav(item.id)}
                >{fav ? '★' : '☆'}</button>
                <span className={styles.uelBadge} style={{background: item.color || '#855cd6'}}>
                    {item.is3D ? '3D' : (item.kind === 'tw' ? 'TW' : (item.kind === 'custom' ? 'URL' : 'FW'))}
                </span>
                <span className={styles.extItemText}>
                    <span className={styles.extItemName}>
                        {item.name}
                        {loaded ? <span className={styles.uelLoaded}>已加载</span> : null}
                    </span>
                    <span className={styles.extItemDesc}>{item.desc}</span>
                </span>
                {item.kind === 'custom' ? (
                    <button
                        className={styles.extStar}
                        title="从列表移除"
                        type="button"
                        onClick={() => removeCustom(item.id)}
                    >×</button>
                ) : null}
                <button
                    className={classNames(styles.extLoad, loaded && styles.extLoadDone)}
                    disabled={loaded || busy === item.id}
                    type="button"
                    onClick={() => load(item)}
                >{loaded ? '✓ 已添加' : (busy === item.id ? '添加中…' : '添加')}</button>
            </div>
        );
    };

    return (
        <div className={classNames(styles.extHub, styles.uelRoot, className)} role="dialog" aria-label="FloorWarp 统一扩展库">
            <div className={styles.helpHeader}>
                <div>
                    <div className={styles.helpTitle}>统一扩展库 · 3D 主题优先</div>
                    <div className={styles.helpSub}>
                        本地扩展、3D 主题与 TurboWarp 在线库已完全一体 · 批量添加不关闭、不跳转
                    </div>
                </div>
                {onClose ? (
                    <button className={styles.helpClose} title="关闭（Esc）" aria-label="关闭" type="button" onClick={onClose}>×</button>
                ) : null}
            </div>
            <div className={styles.uelTabs}>
                {TABS.map(entry => (
                    <button
                        className={classNames(styles.uelTab, tab === entry.id && styles.uelTabActive)}
                        key={entry.id}
                        type="button"
                        onClick={() => setTab(entry.id)}
                    >{entry.label}</button>
                ))}
                <span className={styles.uelSpacer} />
                {tab === '3d' || tab === 'all' ? (
                    <button className={styles.uelBatchBtn} type="button" onClick={batchAdd3D}>
                        ⚡ 一键添加全部 3D 扩展
                    </button>
                ) : null}
            </div>
            <div className={styles.extSearchRow}>
                <input
                    autoFocus
                    className={styles.extSearch}
                    placeholder="搜索扩展名、用途或 ID（支持 3D / 天空 / 地形 / 粒子…）"
                    type="text"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                />
                {addedCount > 0 ? <span className={styles.extTip}>本次已添加 {addedCount} 个</span> : null}
            </div>
            <div className={styles.extSearchRow}>
                <input
                    className={styles.extSearch}
                    placeholder="自定义扩展 URL（https://…/extension.js）回车即加载，弹窗不会关闭"
                    type="url"
                    value={urlInput}
                    onChange={event => setUrlInput(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === 'Enter') loadUrl();
                    }}
                />
                <button className={styles.toolBtn} disabled={Boolean(busy)} type="button" onClick={loadUrl}>加载 URL</button>
            </div>
            <div className={styles.uelNotice}>
                {tip || (
                    twStatus === 'loading' ? '正在内联加载 TurboWarp 在线扩展库…（无需跳转外部网页）' :
                        twStatus === 'ready' ? `TurboWarp 在线库已内联（${twItems.length} 个），可直接搜索并连续添加` :
                            'TurboWarp 在线库暂时无法连接，本地 3D 与离线扩展仍可正常使用'
                )}
            </div>
            <div className={styles.extHubBody}>
                {groups.map(group => (
                    <div className={styles.extGroup} key={group.name}>
                        <div className={styles.extGroupTitle}>{`${group.name} · ${group.items.length}`}</div>
                        {group.items.map(renderCard)}
                    </div>
                ))}
                {!groups.length ? <div className={styles.extEmpty}>没有匹配的扩展</div> : null}
            </div>
        </div>
    );
};

UnifiedExtensionLibrary.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    onClose: PropTypes.func,
    className: PropTypes.string
};

export default UnifiedExtensionLibrary;
