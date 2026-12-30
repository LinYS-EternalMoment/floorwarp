import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import styles from './shell.css';
import {useEscapeClose} from './overlays.jsx';

const FAV_KEY = 'fw.ext.favs.v1';

/**
 * 扩展中心。
 * 只收录打包进 FloorWarp 的内置扩展，所以断网也能加载，不会像在线画廊那样一片空白。
 */
const CATALOG = [
    {id: 'floorwarp3d', name: '3D 引擎', group: 'FloorWarp 精选', desc: 'FloorWarp 的 3D 场景、摄像机与模型积木'},
    {id: 'vector', name: '向量与矩阵', group: 'FloorWarp 精选', desc: '点积、叉积、旋转矩阵，写 3D 数学省一半积木'},
    {id: 'json', name: 'JSON', group: 'FloorWarp 精选', desc: '存档、配置、接口返回值的解析与生成'},
    {id: 'string', name: '字符串工具箱', group: 'FloorWarp 精选', desc: '查找、替换、切分、正则等常用文本操作'},
    {id: 'tw', name: 'TurboWarp 工具', group: 'FloorWarp 精选', desc: 'TurboWarp 的额外积木合集'},
    {id: 'pen', name: '画笔', group: '图形与声音', desc: '画线、盖章、调色，做绘图与轨迹效果'},
    {id: 'music', name: '音乐', group: '图形与声音', desc: '乐器、鼓点与音效'},
    {id: 'videoSensing', name: '视频侦测', group: '感知与 AI', desc: '摄像头动作与亮度侦测'},
    {id: 'text2speech', name: '文字朗读', group: '感知与 AI', desc: '把文字念出来，可调语言与音色'},
    {id: 'translate', name: '翻译', group: '感知与 AI', desc: '多语言互译'},
    {id: 'microbit', name: 'micro:bit', group: '硬件与实验', desc: '连接 micro:bit 主板'},
    {id: 'ev3', name: 'LEGO EV3', group: '硬件与实验', desc: '连接乐高 EV3 主机'},
    {id: 'wedo2', name: 'LEGO WeDo 2.0', group: '硬件与实验', desc: '连接 WeDo 2.0 套装'},
    {id: 'makeymakey', name: 'Makey Makey', group: '硬件与实验', desc: '把任意导体变成按键'},
    {id: 'boost', name: 'LEGO BOOST', group: '硬件与实验', desc: '连接 BOOST 套装'},
    {id: 'gdxfor', name: 'Go Direct Force', group: '硬件与实验', desc: '力与运动传感器'}
];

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
        // 忽略
    }
};

const isLoaded = (vm, id) => {
    try {
        return vm.extensionManager.isExtensionLoaded(id);
    } catch (e) {
        return false;
    }
};

const ExtensionHub = props => {
    const {vm, onClose} = props;
    const [query, setQuery] = React.useState('');
    const [favs, setFavs] = React.useState(readFavs);
    const [loaded, setLoaded] = React.useState(() => CATALOG.filter(item => isLoaded(vm, item.id)).map(item => item.id));
    const [busy, setBusy] = React.useState('');
    const [tip, setTip] = React.useState('');
    useEscapeClose(onClose);

    const toggleFav = id => {
        const next = favs.indexOf(id) === -1 ? favs.concat(id) : favs.filter(item => item !== id);
        setFavs(next);
        writeFavs(next);
    };

    const load = item => {
        if (busy) return;
        if (loaded.indexOf(item.id) !== -1) {
            setTip(`「${item.name}」已经加载过了`);
            return;
        }
        setBusy(item.id);
        setTip('');
        Promise.resolve(vm.extensionManager.loadExtensionURL(item.id))
            .then(() => {
                setLoaded(list => (list.indexOf(item.id) === -1 ? list.concat(item.id) : list));
                setTip(`已加载「${item.name}」，积木出现在左侧分类里`);
            })
            .catch(() => setTip(`「${item.name}」加载失败，可换一个试试`))
            .then(() => setBusy(''));
    };

    const keyword = query.trim().toLowerCase();
    const match = item => !keyword ||
        item.name.toLowerCase().indexOf(keyword) !== -1 ||
        item.desc.toLowerCase().indexOf(keyword) !== -1 ||
        item.id.toLowerCase().indexOf(keyword) !== -1;
    const favorites = CATALOG.filter(item => favs.indexOf(item.id) !== -1 && match(item));

    const groups = [];
    CATALOG.filter(match).forEach(item => {
        let group = groups.filter(entry => entry.name === item.group)[0];
        if (!group) {
            group = {name: item.group, items: []};
            groups.push(group);
        }
        group.items.push(item);
    });

    const renderItem = item => (
        <div className={classNames(styles.extItem, loaded.indexOf(item.id) !== -1 && styles.extItemLoaded)} key={item.id}>
            <button
                className={classNames(styles.extStar, favs.indexOf(item.id) !== -1 && styles.extStarOn)}
                title={favs.indexOf(item.id) !== -1 ? '取消收藏' : '收藏'}
                type="button"
                onClick={() => toggleFav(item.id)}
            >{favs.indexOf(item.id) !== -1 ? '★' : '☆'}</button>
            <span className={styles.extItemText}>
                <span className={styles.extItemName}>{item.name}</span>
                <span className={styles.extItemDesc}>{item.desc}</span>
            </span>
            <button
                className={classNames(styles.extLoad, loaded.indexOf(item.id) !== -1 && styles.extLoadDone)}
                disabled={busy === item.id}
                type="button"
                onClick={() => load(item)}
            >{loaded.indexOf(item.id) !== -1 ? '已加载' : (busy === item.id ? '加载中' : '加载')}</button>
        </div>
    );

    return (
        <div className={styles.extHub} role="dialog">
            <div className={styles.helpHeader}>
                <div>
                    <div className={styles.helpTitle}>扩展中心</div>
                    <div className={styles.helpSub}>全部为随包内置，断网可用</div>
                </div>
                <button className={styles.helpClose} title="关闭（Esc）" aria-label="关闭" type="button" onClick={onClose}>×</button>
            </div>
            <div className={styles.extSearchRow}>
                <input
                    autoFocus
                    className={styles.extSearch}
                    placeholder="搜索扩展名或用途"
                    type="text"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                />
                {tip ? <span className={styles.extTip}>{tip}</span> : null}
            </div>
            <div className={styles.extHubBody}>
                {favorites.length ? (
                    <div className={styles.extGroup}>
                        <div className={styles.extGroupTitle}>收藏</div>
                        {favorites.map(renderItem)}
                    </div>
                ) : null}
                {groups.map(group => (
                    <div className={styles.extGroup} key={group.name}>
                        <div className={styles.extGroupTitle}>{group.name}</div>
                        {group.items.map(renderItem)}
                    </div>
                ))}
                {!groups.length && !favorites.length ? (
                    <div className={styles.extEmpty}>没有匹配的扩展</div>
                ) : null}
            </div>
        </div>
    );
};

ExtensionHub.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    onClose: PropTypes.func.isRequired
};

export default ExtensionHub;
