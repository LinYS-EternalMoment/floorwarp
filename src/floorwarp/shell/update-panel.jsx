import React from 'react';
import classNames from 'classnames';

import {desktopUpdater, isDesktop} from '../desktop.js';
import {FW_SITE_URLS} from './shell-common.jsx';
import {buildReleaseList, HISTORY_START} from './release-history.js';
import styles from './shell.css';

const openExternal = url => {
    if (!url) return;
    try {
        window.open(url, '_blank', 'noopener');
    } catch (e) {
        // ignore
    }
};

/**
 * 热更新面板：顶部固定检查更新与自动更新开关，下方是可滚动的历史版本列表。
 * 后端通道来自 electron/updater.js：fw:update:state / set / check / ask / releases。
 */
const UpdatePanel = () => {
    const updater = desktopUpdater();
    const desktop = isDesktop();

    const [state, setState] = React.useState(null);
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState(null);
    const [pending, setPending] = React.useState(null);
    const [remoteReleases, setRemoteReleases] = React.useState([]);
    const [historyBusy, setHistoryBusy] = React.useState(false);
    const [historyError, setHistoryError] = React.useState('');
    const [expanded, setExpanded] = React.useState(null);

    const refresh = React.useCallback(async () => {
        if (!updater) return;
        try {
            const next = await updater.state();
            setState(next);
        } catch (e) {
            setNotice({type: 'error', text: `读取更新状态失败：${e.message}`});
        }
    }, [updater]);

    const loadReleases = React.useCallback(async () => {
        if (!updater || typeof updater.releases !== 'function') return;
        setHistoryBusy(true);
        setHistoryError('');
        try {
            const res = await updater.releases();
            if (res && res.ok) {
                setRemoteReleases(Array.isArray(res.releases) ? res.releases : []);
            } else {
                setHistoryError((res && res.error) || '读取线上历史版本失败');
                setRemoteReleases([]);
            }
        } catch (e) {
            setHistoryError(String((e && e.message) || e));
            setRemoteReleases([]);
        } finally {
            setHistoryBusy(false);
        }
    }, [updater]);

    React.useEffect(() => {
        refresh();
        loadReleases();
    }, [refresh, loadReleases]);

    const version = state && state.version;
    const autoUpdate = state ? state.autoUpdate !== false : true;
    const releases = React.useMemo(() => buildReleaseList(remoteReleases, version), [remoteReleases, version]);

    React.useEffect(() => {
        if (!releases.length) return;
        setExpanded(prev => {
            if (prev && releases.some(item => item.version === prev)) return prev;
            const current = releases.find(item => item.version === version);
            return current ? current.version : null;
        });
    }, [releases, version]);

    const handleToggle = async event => {
        if (!updater) return;
        const enabled = event.target.checked;
        setBusy(true);
        try {
            await updater.set(enabled);
            setState(prev => prev ? Object.assign({}, prev, {autoUpdate: enabled}) : prev);
        } catch (e) {
            setNotice({type: 'error', text: `设置失败：${e.message}`});
        } finally {
            setBusy(false);
        }
    };

    const handleCheck = async () => {
        if (!updater) return;
        setBusy(true);
        setNotice(null);
        setPending(null);
        try {
            const result = await updater.check();
            if (!result) return;
            if (result.status === 'latest') {
                setNotice({type: 'ok', text: `已是最新版本（本地 ${result.current} 与线上 ${result.latest} 一致）。`});
            } else if (result.status === 'ahead') {
                setNotice({
                    type: 'ok',
                    text: `本地 ${result.current} 比线上公开版 ${result.latest} 新，说明这是内部构建版。` +
                        '等正式发布后，热更新会按 Release 版本更新。'
                });
            } else if (result.status === 'available') {
                setPending(result.latest);
                setNotice({type: 'ok', text: `线上有更新版本 ${result.latest}，可以立即更新。`});
                loadReleases();
            } else if (result.status === 'no-asset') {
                setNotice({type: 'warn', text: `最新版本 ${result.latest} 还没有可用的更新包。`});
            } else if (result.status === 'downloaded') {
                setNotice({type: 'ok', text: `FloorWarp ${result.latest} 已下载，重启后替换本体。`});
            } else if (result.status === 'unknown') {
                setNotice({type: 'warn', text: '线上 Release 里读不到版本号，稍后再试。'});
            }
        } catch (e) {
            setNotice({type: 'error', text: `检查更新失败：${e.message}`});
        } finally {
            setBusy(false);
        }
    };

    const handleApply = async () => {
        if (!updater || !updater.apply) return;
        setBusy(true);
        setNotice({type: 'ok', text: '正在下载更新，下载完会自动替换本体并重启。'});
        try {
            await updater.apply();
        } catch (e) {
            setNotice({type: 'error', text: `更新失败：${e.message}`});
            setBusy(false);
        }
    };

    if (!desktop) {
        return (
            <div className={styles.gitPanel}>
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyTitle}>版本更新与检测需要桌面版</div>
                    <div className={styles.gitEmptyText}>
                        版本更新与检测在 EXE 桌面版中可用，网页版无法访问本地安装目录。
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.gitPanel}>
            <div className={styles.gitHeader}>
                <span className={styles.gitHeaderTitle}>版本更新与检测</span>
                <span className={styles.gitHeaderSpacer} />
                {version ? <span className={styles.gitRepoPath}>{`当前版本 ${version}`}</span> : null}
                <button
                    className={styles.updHeadLink}
                    type="button"
                    onClick={() => openExternal(FW_SITE_URLS.download)}
                >官网下载页</button>
                <button
                    className={styles.updHeadLink}
                    type="button"
                    onClick={() => openExternal(`${FW_SITE_URLS.github}/releases`)}
                >GitHub Releases</button>
            </div>

            <div className={styles.updTopBar}>
                <div className={styles.updTopRow}>
                    <label className={styles.updAutoLine}>
                        <input
                            type="checkbox"
                            checked={autoUpdate}
                            disabled={busy}
                            onChange={handleToggle}
                        />
                        <span>自动更新：有新版本时自动下载并替换本体，不需要重新安装。</span>
                    </label>
                    <div className={styles.updTopActions}>
                        <button
                            className={styles.gitPrimaryBtn}
                            disabled={busy}
                            type="button"
                            onClick={handleCheck}
                        >{busy ? '检查中…' : '检查更新'}</button>
                        {pending ? (
                            <button
                                className={styles.gitPrimaryBtn}
                                disabled={busy}
                                type="button"
                                onClick={handleApply}
                            >{`立即更新到 ${pending}`}</button>
                        ) : null}
                    </div>
                </div>
                <div className={styles.updTopNote}>
                    检查更新会读取 GitHub 最新 Release；确认有新版本后可以立即下载。历史版本从 {HISTORY_START} 开始记录，可以展开后选择下载便携版或安装版。
                </div>
                {notice ? (
                    <div className={classNames(
                        styles.updateNotice,
                        styles.updNotice,
                        notice.type === 'warn' && styles.updateNoticeWarn,
                        notice.type === 'error' && styles.updateNoticeError
                    )}>{notice.text}</div>
                ) : null}
            </div>

            <div className={styles.updHistory}>
                <div className={styles.updHistoryHead}>
                    <span className={styles.updHistoryTitle}>历史版本</span>
                    <span className={styles.updHistoryMeta}>
                        {historyBusy ? '正在读取线上版本…' : `共 ${releases.length} 个版本 · 点击版本展开下载`}
                    </span>
                    <span className={styles.gitHeaderSpacer} />
                    {historyError ? <span className={styles.updHistoryError}>{historyError}</span> : null}
                    <button
                        className={styles.updHeadLink}
                        disabled={historyBusy}
                        type="button"
                        onClick={loadReleases}
                    >刷新列表</button>
                </div>
                <div className={styles.updHistoryList}>
                    {releases.length ? releases.map(item => {
                        const open = expanded === item.version;
                        const isCurrent = version && item.version === version;
                        return (
                            <div
                                className={classNames(styles.updRelease, open && styles.updReleaseOpen)}
                                key={item.version}
                            >
                                <button
                                    className={styles.updReleaseRow}
                                    type="button"
                                    onClick={() => setExpanded(open ? null : item.version)}
                                >
                                    <span className={styles.updReleaseVersion}>{`v${item.version}`}</span>
                                    {isCurrent ? <span className={styles.updReleaseBadge}>当前版本</span> : null}
                                    <span className={styles.updReleaseTitle}>{item.title}</span>
                                    <span className={styles.updReleaseDate}>{item.date || ''}</span>
                                    <span className={styles.updReleaseCaret}>{open ? '▾' : '▸'}</span>
                                </button>
                                {open ? (
                                    <div className={styles.updReleaseBody}>
                                        <div className={styles.updReleaseNotes}>
                                            {item.notes ? item.notes : '这个版本暂时没有填写更新说明。'}
                                        </div>
                                        <div className={styles.updReleaseActions}>
                                            {item.assets.map(asset => (
                                                <button
                                                    className={styles.updDownloadBtn}
                                                    key={asset.url}
                                                    type="button"
                                                    onClick={() => openExternal(asset.url)}
                                                >{`下载${asset.label || asset.name}`}</button>
                                            ))}
                                            <button
                                                className={styles.pmGhostBtn}
                                                type="button"
                                                onClick={() => openExternal(item.htmlUrl)}
                                            >打开 Release 页面</button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        );
                    }) : (
                        <div className={styles.updEmpty}>
                            {historyBusy ? '正在获取版本列表…' : '暂时没有可显示的历史版本。'}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UpdatePanel;
