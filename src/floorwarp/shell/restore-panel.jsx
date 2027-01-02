import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {
    createRestorePoint,
    deleteRestorePoint,
    listRestorePoints,
    restorePoint,
    clearRestorePoints,
    RESTORE_MAX
} from '../restore-points.js';
import {notify} from '../engine.js';
import styles from './shell.css';

const fmtTime = ts => {
    const d = new Date(ts);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const fmtSize = size => {
    if (!size) return '';
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

/**
 * 还原点面板（A9）：不依赖桌面版与 Git 的轻量项目快照，存 IndexedDB。
 * 嵌在「版本控制」页底部；网页版也显示（代替 Git 面板的空提示）。
 */
const RestorePanelSection = ({vm}) => {
    const [points, setPoints] = React.useState([]);
    const [label, setLabel] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState(null);

    const refresh = React.useCallback(async () => {
        try {
            setPoints(await listRestorePoints(vm));
        } catch (e) {
            // IndexedDB 不可用时静默降级
            setPoints([]);
        }
    }, [vm]);

    React.useEffect(() => {
        refresh();
        const timer = setInterval(refresh, 8000);
        return () => clearInterval(timer);
    }, [refresh]);

    const handleCreate = async () => {
        setBusy(true);
        setNotice(null);
        try {
            const res = await createRestorePoint(vm, label);
            setNotice({type: 'ok', text: `已创建还原点「${res.label}」（${fmtSize(res.size)}）`});
            setLabel('');
            await refresh();
        } catch (e) {
            setNotice({type: 'error', text: e.message || '创建还原点失败'});
        } finally {
            setBusy(false);
        }
    };

    const handleRestore = async point => {
        const ok = window.confirm(
            `恢复到还原点「${point.label}」？\n当前项目状态会先自动存为「恢复前」还原点，可再恢复回来。`
        );
        if (!ok) return;
        setBusy(true);
        setNotice(null);
        try {
            const res = await restorePoint(vm, point.id);
            if (res && res.error) {
                setNotice({type: 'error', text: res.error});
            } else {
                setNotice({type: 'ok', text: `已恢复到「${res.label}」`});
                try {
                    notify(vm);
                } catch (e) {
                    // ignore
                }
            }
        } catch (e) {
            setNotice({type: 'error', text: e.message || '恢复失败'});
        } finally {
            setBusy(false);
            await refresh();
        }
    };

    const handleDelete = async point => {
        if (!window.confirm(`删除还原点「${point.label}」？`)) return;
        await deleteRestorePoint(vm, point.id);
        await refresh();
    };

    const handleClear = async () => {
        if (!points.length) return;
        if (!window.confirm(`清空本项目的全部 ${points.length} 个还原点？此操作不可撤销。`)) return;
        await clearRestorePoints(vm);
        await refresh();
    };

    return (
        <div className={styles.rpSection}>
            <div className={styles.gitSectionTitle}>
                还原点（浏览器本地快照，最多 {RESTORE_MAX} 个）
            </div>
            <div className={styles.rpCompose}>
                <input
                    className={styles.gitInput}
                    disabled={busy}
                    placeholder="还原点标签，留空则用当前时间"
                    value={label}
                    onChange={e => setLabel(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter') handleCreate();
                    }}
                />
                <button
                    className={styles.gitPrimaryBtn}
                    disabled={busy}
                    type="button"
                    onClick={handleCreate}
                >{busy ? '处理中…' : '保存还原点'}</button>
                {points.length ? (
                    <button
                        className={styles.gitRestoreBtn}
                        disabled={busy}
                        type="button"
                        onClick={handleClear}
                    >清空</button>
                ) : null}
            </div>
            {notice ? (
                <div
                    className={classNames(
                        styles.gitNotice,
                        notice.type === 'error' && styles.gitNoticeError,
                        notice.type === 'ok' && styles.gitNoticeOk
                    )}
                >{notice.text}</div>
            ) : null}
            <div className={styles.rpList}>
                {points.length === 0 ? (
                    <div className={styles.gitEmpty}>还没有还原点。随时可以保存一份，之后一键回到当时的状态。</div>
                ) : points.map(point => (
                    <div key={point.id} className={styles.gitCommit}>
                        <div className={styles.gitCommitMain}>
                            <div className={styles.gitCommitSubject}>
                                {point.label}
                                {point.auto ? <span className={styles.rpAutoBadge}>自动</span> : null}
                            </div>
                            <div className={styles.gitCommitMeta}>
                                <span>{fmtTime(point.ts)}</span>
                                {point.size ? <span>{fmtSize(point.size)}</span> : null}
                            </div>
                        </div>
                        <button
                            className={styles.gitRestoreBtn}
                            disabled={busy}
                            type="button"
                            onClick={() => handleRestore(point)}
                        >恢复</button>
                        <button
                            className={styles.gitRestoreBtn}
                            disabled={busy}
                            type="button"
                            onClick={() => handleDelete(point)}
                        >删除</button>
                    </div>
                ))}
            </div>
            <div className={styles.gitHint}>
                还原点保存在浏览器本地（IndexedDB），不会写进 .sb3 项目文件，也不依赖 Git；
                每次恢复前会自动存一份「恢复前」，防止误恢复丢工作。
            </div>
        </div>
    );
};

RestorePanelSection.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired
};

export default RestorePanelSection;
