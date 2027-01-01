import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import styles from './shell.css';
import {useEscapeClose} from './overlays.jsx';

const FAV_KEY = 'fw.ext.favs.v1';
const CUSTOM_KEY = 'fw.ext.custom.v1';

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
    {id: 'gdxfor', name: 'Go Direct Force', group: '硬件与实验', desc: '力与运动传感器'},
    {id: 'fwmath', name: '数学扩展', group: '计算与工具箱', desc: '取整、三角、幂、数论与随机数值'},
    {id: 'fwcolor', name: '颜色工具', group: '计算与工具箱', desc: '分量读取、混色、调明暗、灰度与互补色'},
    {id: 'fwtext', name: '文本与编码', group: '计算与工具箱', desc: '反转、统计、字符码、Base64 与 URL 编解码'},
    {id: 'fwtime', name: '时间与计时', group: '计算与工具箱', desc: '读取日期时间，多个独立秒表'},
    {id: 'fwrandom', name: '随机与概率', group: '计算与工具箱', desc: '概率判定、随机取项、洗牌与随机标识'},
    {id: 'fwgeo', name: '2D 几何工具', group: '计算与工具箱', desc: '距离、中点、斜率、点旋转、插值与矩形判断'},
    {id: 'fwlist', name: '列表工具箱', group: '计算与工具箱', desc: '读写真实列表：增删改查、排序、去重、统计与随机取项'},
    {id: 'jgJSON', name: 'JSON 工具', group: '数据与文本扩充', desc: '对象/数组的读取改写、路径取值与字符串互转'},
    {id: 'jwStructs', name: '结构体', group: '数据与文本扩充', desc: '像写代码一样组装带字段的结构体'},
    {id: 'jwXML', name: 'XML 处理', group: '数据与文本扩充', desc: '解析与生成 XML 节点，读写标签与属性'},
    {id: 'jwArray', name: '数组', group: '数据结构扩充', desc: '真正的一维数组：增删、切片、映射、筛选与排序'},
    {id: 'jwVector', name: '向量', group: '数据结构扩充', desc: '二维向量运算：加减、点乘、长度、归一化'},
    {id: 'jwNum', name: '大数', group: '数据结构扩充', desc: '突破双精度上限的超大数值运算'},
    {id: 'jwInt', name: '大整数', group: '数据结构扩充', desc: '任意精度整数：加减乘除与进制转换'},
    {id: 'jwColor', name: '颜色对象', group: '数据结构扩充', desc: '用 HSV 对象存颜色，可淡入淡出与混合'},
    {id: 'jgTimers', name: '多计时器', group: '时间与缓动', desc: '同时开多个计时器，各自暂停与重置'},
    {id: 'jgTween', name: '缓动', group: '时间与缓动', desc: '让数值平滑过渡，支持多种缓动曲线'},
    {id: 'pmOperatorsExpansion', name: '运算扩充', group: '运算与逻辑', desc: '矩阵、单位、比较、字符串处理的进阶运算'},
    {id: 'pmEventsExpansion', name: '事件扩充', group: '运算与逻辑', desc: '更细的触发条件与事件派发'},
    {id: 'pmColors', name: '颜色运算', group: '运算与逻辑', desc: 'RGB、HSV、十六进制互转与混色计算'},
    {id: 'pmTempVars', name: '临时变量', group: '数据结构扩充', desc: '随手存值的临时槽位，不污染项目变量'},
    {id: 'jwProto', name: '对象原型', group: '数据结构扩充', desc: '给对象挂原型，做简易继承与复用'},
    {id: 'jgClones', name: '克隆通信', group: '控制与克隆', desc: '克隆体与本体之间传消息、对号通信'},
    {id: 'jgTailgating', name: '轨迹跟随', group: '控制与克隆', desc: '记录目标走过的位置，让角色按帧跟随'},
    {id: 'lmsutilsblocks', name: '通用工具合集', group: '计算与工具箱', desc: '键鼠判定、条件取值、克隆计数、字符串切分等零散常备块'},
    {id: 'jwReflex', name: '响应式变量', group: '数据结构扩充', desc: '用函数表达式定义变量，随依赖自动重算'},
    {id: 'pmMotionExpansion', name: '运动扩充', group: '运动与外观', desc: '按坐标与角度精确移动、对齐与朝向控制'},
    {id: 'lmsTempVars2', name: '临时变量 2', group: '数据结构扩充', desc: '带类型的临时变量槽，可存数字、文本与列表'}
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
        // 忽略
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
    const [custom, setCustom] = React.useState(readCustom);
    const [customLoaded, setCustomLoaded] = React.useState(() => readCustom().filter(url => isLoaded(vm, url)));
    const [urlInput, setUrlInput] = React.useState('');
    const [busy, setBusy] = React.useState('');
    const [tip, setTip] = React.useState('');
    useEscapeClose(onClose);

    const loadUrl = raw => {
        if (busy) return;
        const url = String(raw || '').trim();
        if (!url) {
            setTip('先粘贴扩展地址，例如 https://…/extension.js');
            return;
        }
        if (!isHttpUrl(url)) {
            setTip('扩展地址需以 http:// 或 https:// 开头');
            return;
        }
        if (customLoaded.indexOf(url) !== -1) {
            setTip('这个扩展已经加载过了');
            return;
        }
        setBusy(url);
        setTip('');
        Promise.resolve(vm.extensionManager.loadExtensionURL(url))
            .then(() => {
                setCustomLoaded(list => (list.indexOf(url) === -1 ? list.concat(url) : list));
                setCustom(list => {
                    if (list.indexOf(url) !== -1) return list;
                    const next = list.concat(url);
                    writeCustom(next);
                    return next;
                });
                setUrlInput('');
                setTip('已加载自定义扩展，积木出现在左侧分类里');
            })
            .catch(() => setTip('加载失败：检查地址能否访问、是否为有效的 Scratch 扩展'))
            .then(() => setBusy(''));
    };

    const removeCustom = url => {
        setCustom(list => {
            const next = list.filter(item => item !== url);
            writeCustom(next);
            return next;
        });
    };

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
                    <div className={styles.helpSub}>内置扩展断网可用，也可粘贴地址加载第三方扩展</div>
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
            <div className={styles.extSearchRow}>
                <input
                    className={styles.extSearch}
                    placeholder="或粘贴扩展地址（https://…/extension.js）后回车"
                    type="url"
                    value={urlInput}
                    onChange={event => setUrlInput(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === 'Enter') loadUrl(urlInput);
                    }}
                />
                <button
                    className={styles.toolBtn}
                    disabled={Boolean(busy)}
                    type="button"
                    onClick={() => loadUrl(urlInput)}
                >加载地址</button>
            </div>
            <div className={styles.extHubBody}>
                {custom.length || customLoaded.length ? (
                    <div className={styles.extGroup}>
                        <div className={styles.extGroupTitle}>自定义扩展（URL）</div>
                        {custom.concat(customLoaded.filter(url => custom.indexOf(url) === -1)).map(url => (
                            <div
                                className={classNames(
                                    styles.extItem,
                                    customLoaded.indexOf(url) !== -1 && styles.extItemLoaded
                                )}
                                key={url}
                            >
                                <span className={styles.extItemText}>
                                    <span className={styles.extItemName}>{url}</span>
                                    <span className={styles.extItemDesc}>来自网络的扩展，需要联网才能加载</span>
                                </span>
                                <button
                                    className={classNames(
                                        styles.extLoad,
                                        customLoaded.indexOf(url) !== -1 && styles.extLoadDone
                                    )}
                                    disabled={busy === url}
                                    type="button"
                                    onClick={() => loadUrl(url)}
                                >{customLoaded.indexOf(url) !== -1 ? '已加载' : (busy === url ? '加载中' : '加载')}</button>
                                <button
                                    className={styles.extStar}
                                    title="从列表移除"
                                    type="button"
                                    onClick={() => removeCustom(url)}
                                >×</button>
                            </div>
                        ))}
                    </div>
                ) : null}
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
