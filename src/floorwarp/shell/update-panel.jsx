import PropTypes from 'prop-types';
import React from 'react';

import {desktopUpdater, isDesktop} from '../desktop.js';
import styles from './shell.css';

/**
 * 热更新面板：查看当前版本、开关自动更新、手动检查并下载新版本。
 * 后端通道来自 electron/updater.js：fw:update:state / set / check / ask。
 */
const UpdatePanel = () => {
    const updater = desktopUpdater();
    const desktop = isDesktop();

    const [state, setState] = React.useState(null);
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState(null);

    const refresh = React.useCallback(async () => {
        if (!updater) return;
        try {
            const next = await updater.state();
            setState(next);
        } catch (e) {
            setNotice({type: 'error', text: `读取更新状态失败：${e.message}`});
        }
    }, [updater]);

    React.useEffect(() => {
        refresh();
    }, [refresh]);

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
        try {
            const result = await updater.check();
            if (!result) return;
            if (result.status === 'latest') {
                setNotice({type: 'ok', text: `已是最新版本（${result.current}）。`});
            } else if (result.status === 'no-asset') {
                setNotice({type: 'warn', text: `最新版本 ${result.latest} 还没有可用的更新包。`});
            } else if (result.status === 'downloaded') {
                setNotice({type: 'ok', text: `FloorWarp ${result.latest} 已下载，重启后替换本体。`});
            }
        } catch (e) {
            setNotice({type: 'error', text: `检查更新失败：${e.message}`});
        } finally {
            setBusy(false);
        }
    };

    if (!desktop) {
        return (
            <div className={styles.gitPanel}>
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyTitle}>热更新需要桌面版</div>
                    <div className={styles.gitEmptyText}>
                        热更新在 EXE 桌面版中可用，网页版无法访问本地安装目录。
                    </div>
                </div>
            </div>
        );
    }

    const version = state && state.version;
    const autoUpdate = state ? state.autoUpdate !== false : true;

    return (
        <div className={styles.gitPanel}>
            <div className={styles.gitHeader}>
                <span className={styles.gitHeaderTitle}>热更新</span>
                <span className={styles.gitHeaderSpacer} />
                {version ? <span className={styles.gitRepoPath}>当前版本 {version}</span> : null}
            </div>
            <div className={styles.gitEmptyState}>
                <div className={styles.gitSectionTitle}>自动更新</div>
                <label className={styles.gitEmptyText} style={{display: 'flex', alignItems: 'center', gap: 8}}>
                    <input
                        type="checkbox"
                        checked={autoUpdate}
                        disabled={busy}
                        onChange={handleToggle}
                    />
                    有新版本时自动下载并替换本体，不需要重新安装。
                </label>
                <div className={styles.gitActions}>
                    <button
                        className={styles.gitPrimaryBtn}
                        disabled={busy}
                        type="button"
                        onClick={handleCheck}
                    >检查更新</button>
                </div>
                {notice ? (
                    <div className={styles.gitEmptyText}>{notice.text}</div>
                ) : null}
            </div>
        </div>
    );
};

UpdatePanel.propTypes = {};

export default UpdatePanel;
