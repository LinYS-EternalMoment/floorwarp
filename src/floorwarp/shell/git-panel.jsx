import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {desktopGit, isDesktop} from '../desktop.js';
import {notify} from '../engine.js';
import {getNodes, saveNodes} from '../nodes.js';
import RestorePanelSection from './restore-panel.jsx';
import styles from './shell.css';

/**
 * 把当前项目序列化成 project.json 的内容。
 * 除了标准的项目数据，还额外保存 Godot 节点列表（fwNodes），保证版本可以完整还原。
 */
export const buildProjectJson = vm => {
    let data;
    try {
        data = JSON.parse(vm.toJSON());
    } catch (e) {
        data = {};
    }
    data.fwNodes = getNodes(vm);
    return JSON.stringify(data);
};

/**
 * 提交一份完整项目快照。Ctrl+S 与版本控制面板共用这一入口，
 * 保证两条路径写出的版本完全一致。
 */
export const commitProject = async (vm, message) => {
    const git = desktopGit();
    if (!git) return {ok: false, message: '版本控制需要桌面版（FloorWarp.exe）'};
    const sb3 = await vm.saveProjectSb3('arraybuffer');
    return git.save({
        message: String(message || '').trim(),
        sb3,
        json: buildProjectJson(vm)
    });
};

const GitPanel = ({vm}) => {
    const git = desktopGit();
    const desktop = isDesktop();

    const [state, setState] = React.useState(null);
    const [message, setMessage] = React.useState('');
    const [branchName, setBranchName] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState(null);
    const [diff, setDiff] = React.useState({file: '', text: ''});
    const [slow, setSlow] = React.useState(false);

    const refresh = React.useCallback(async () => {
        if (!git) return;
        try {
            const next = await git.state();
            setState(next);
        } catch (e) {
            setNotice({type: 'error', text: `读取版本仓库失败：${e.message}`});
        }
    }, [git]);

    React.useEffect(() => {
        refresh();
        const timer = setTimeout(() => setSlow(true), 6000);
        return () => clearTimeout(timer);
    }, [refresh]);

    const retryRead = () => {
        setSlow(false);
        setNotice(null);
        refresh();
        setTimeout(() => setSlow(true), 6000);
    };

    const applyState = res => {
        if (res && res.state) setState(res.state);
    };

    const run = async (task, successText) => {
        setBusy(true);
        setNotice(null);
        try {
            const res = await task();
            if (!res || res.ok === false) {
                setNotice({type: 'error', text: (res && res.message) || '操作失败'});
                return null;
            }
            applyState(res);
            if (successText) setNotice({type: 'ok', text: successText});
            return res;
        } catch (e) {
            setNotice({type: 'error', text: e.message || '操作失败'});
            return null;
        } finally {
            setBusy(false);
        }
    };

    const handleInit = async () => {
        if (!git) return;
        await run(() => git.init(), '已初始化版本仓库');
        await refresh();
    };

    const handleChoose = async () => {
        if (!git) return;
        setBusy(true);
        setNotice(null);
        try {
            const res = await git.chooseRepo();
            if (res && res.state) setState(res.state);
            if (res && res.ok) setNotice({type: 'ok', text: '已切换项目文件夹'});
        } catch (e) {
            setNotice({type: 'error', text: e.message});
        } finally {
            setBusy(false);
        }
    };

    const handleOpenFolder = async () => {
        if (!git) return;
        await git.openFolder();
    };

    const handleSave = async () => {
        if (!git) return;
        setBusy(true);
        setNotice(null);
        try {
            const res = await commitProject(vm, message);
            applyState(res);
            if (!res || res.ok === false) {
                setNotice({type: 'error', text: (res && res.message) || '提交失败'});
            } else {
                setNotice({
                    type: res.skipped ? 'info' : 'ok',
                    text: res.message || '已提交新版本'
                });
                if (!res.skipped) setMessage('');
            }
            await refresh();
        } catch (e) {
            setNotice({type: 'error', text: e.message || '提交失败'});
        } finally {
            setBusy(false);
        }
    };

    const handleRestore = async commit => {
        if (!git) return;
        const ok = window.confirm(
            `恢复到版本 ${commit.hash}「${commit.subject}」？\n当前未提交的改动会被覆盖。`
        );
        if (!ok) return;
        setBusy(true);
        setNotice(null);
        try {
            const res = await git.restore(commit.hash);
            if (!res || res.ok === false) {
                setNotice({type: 'error', text: (res && res.message) || '读取版本失败'});
                return;
            }
            try {
                vm.stopAll();
            } catch (e) {
                // ignore
            }
            await vm.loadProject(new Uint8Array(res.sb3));
            let restored = null;
            try {
                restored = JSON.parse(res.json || '{}');
            } catch (e) {
                restored = null;
            }
            if (restored && Array.isArray(restored.fwNodes)) {
                saveNodes(vm, restored.fwNodes, {projectChanged: true});
            }
            notify(vm);
            vm.emit('targetsUpdate');
            setNotice({type: 'ok', text: `已恢复到版本 ${commit.hash}`});
        } catch (e) {
            setNotice({type: 'error', text: `恢复失败：${e.message}`});
        } finally {
            setBusy(false);
        }
    };

    const handleDiff = async file => {
        if (!git) return;
        try {
            const res = await git.diff(file);
            if (res && res.ok) {
                setDiff({file, text: res.diff || '（这个文件暂时没有文本差异）'});
            } else {
                setDiff({file, text: (res && res.message) || '无法读取差异'});
            }
        } catch (e) {
            setDiff({file, text: e.message});
        }
    };

    const handleCheckout = async value => {
        if (!git || !value || !state || value === state.branch) return;
        const ok = window.confirm(`切换到分支 ${value}？未提交的改动可能阻止切换。`);
        if (!ok) return;
        await run(() => git.checkout(value), `已切换到分支 ${value}`);
        await refresh();
    };

    const handleCreateBranch = async () => {
        if (!git || !branchName.trim()) return;
        const res = await run(() => git.createBranch(branchName.trim()), '已创建分支');
        if (res) setBranchName('');
        await refresh();
    };

    if (!desktop) {
        return (
            <div className={styles.gitPanel}>
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyTitle}>Git 版本控制需要桌面版</div>
                    <div className={styles.gitEmptyText}>
                        FloorWarp 的 Git 版本控制运行在本机 Git 上，只在 EXE 桌面版中可用。
                        网页版无法访问本地文件和 git 命令。
                    </div>
                    <div className={styles.gitEmptyText}>
                        双击项目目录里的 <code>FloorWarp.exe</code> 启动桌面版后，
                        打开「版本控制」页面即可提交与恢复版本。
                    </div>
                </div>
                <RestorePanelSection vm={vm} />
            </div>
        );
    }

    if (!state) {
        if (slow) {
            return (
                <div className={styles.gitPanel}>
                    <div className={styles.gitEmptyState}>
                        <div className={styles.gitEmptyTitle}>没读到版本仓库</div>
                        <div className={styles.gitEmptyText}>
                            桌面版的 Git 服务在规定时间内没有回应。可能是项目还没初始化仓库，
                            也可能是本机 Git 响应慢。可以先重试，或直接在这里初始化。
                        </div>
                        <div className={styles.gitActions}>
                            <button
                                className={styles.gitPrimaryBtn}
                                onClick={retryRead}
                            >
                                重试读取
                            </button>
                            <button
                                className={styles.gitRestoreBtn}
                                onClick={handleInit}
                            >
                                初始化仓库
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return (
            <div className={styles.gitPanel}>
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyText}>正在读取版本仓库…</div>
                    <div className={styles.gitHint}>首次读取通常要一两秒。</div>
                </div>
            </div>
        );
    }

    if (!state.available) {
        return (
            <div className={styles.gitPanel}>
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyTitle}>没有找到 Git</div>
                    <div className={styles.gitEmptyText}>
                        请先安装 Git for Windows（https://git-scm.com/download/win），
                        安装后重新打开 FloorWarp 即可使用版本控制。
                    </div>
                </div>
            </div>
        );
    }

    const header = (
        <div className={styles.gitHeader}>
            <span className={styles.gitHeaderTitle}>版本控制</span>
            {state.isRepo ? <span className={styles.gitBranchBadge}>⎇ {state.branch || 'main'}</span> : null}
            <span className={styles.gitRepoPath} title={state.repo}>{state.repo}</span>
            <span className={styles.gitHeaderSpacer} />
            {state.isRepo ? (
                <select
                    className={styles.gitBranchSelect}
                    title="切换分支"
                    value={state.branch}
                    onChange={e => handleCheckout(e.target.value)}
                >
                    {state.branches.map(branch => (
                        <option key={branch} value={branch}>{branch}</option>
                    ))}
                </select>
            ) : null}
            <button className={styles.dockBtn} type="button" onClick={handleChoose}>选择文件夹</button>
            <button className={styles.dockBtn} type="button" onClick={handleOpenFolder}>打开文件夹</button>
            <button className={styles.dockBtn} type="button" onClick={refresh}>刷新</button>
        </div>
    );

    if (!state.isRepo) {
        return (
            <div className={styles.gitPanel}>
                {header}
                <div className={styles.gitEmptyState}>
                    <div className={styles.gitEmptyTitle}>这个文件夹还不是 Git 仓库</div>
                    <div className={styles.gitEmptyText}>
                        初始化后，每次「保存版本」都会把项目写成 project.sb3 / project.json，
                        并自动执行 git commit，形成可回溯的历史。
                    </div>
                    <div className={styles.gitActions}>
                        <button
                            className={styles.gitPrimaryBtn}
                            disabled={busy}
                            type="button"
                            onClick={handleInit}
                        >初始化 Git 仓库</button>
                        <button className={styles.dockBtn} type="button" onClick={handleChoose}>
                            换个文件夹
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.gitPanel}>
            {header}
            <div className={styles.gitBody}>
                <aside className={styles.gitCompose}>
                    <div className={styles.gitSectionTitle}>提交新版本</div>
                    <textarea
                        className={styles.gitMessage}
                        disabled={busy}
                        placeholder="描述这次改动，例如：加入跳跃与重力"
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                    />
                    <button
                        className={styles.gitPrimaryBtn}
                        disabled={busy}
                        type="button"
                        onClick={handleSave}
                    >{busy ? '处理中…' : '保存版本并提交'}</button>
                    <div className={styles.gitHint}>
                        会导出当前项目（project.sb3 + project.json）并执行 git commit。
                    </div>
                    <div className={styles.gitSectionTitle}>新建分支</div>
                    <div className={styles.gitInlineRow}>
                        <input
                            className={styles.gitInput}
                            disabled={busy}
                            placeholder="feature/jump"
                            value={branchName}
                            onChange={e => setBranchName(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') handleCreateBranch();
                            }}
                        />
                        <button
                            className={styles.dockBtn}
                            disabled={busy || !branchName.trim()}
                            type="button"
                            onClick={handleCreateBranch}
                        >创建</button>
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
                    <div className={styles.gitHint}>
                        Git {state.gitVersion || ''} · 也可以用命令行在仓库目录里执行 git 操作。
                    </div>
                </aside>
                <div className={styles.gitHistory}>
                    <div className={styles.gitSectionTitle}>历史版本（显示最近 {state.commits.length} 条）</div>
                    <div className={styles.gitHistoryScroll}>
                        {state.commits.length === 0 ? (
                            <div className={styles.gitEmpty}>还没有提交记录</div>
                        ) : state.commits.map(commit => (
                            <div key={commit.hash} className={styles.gitCommit}>
                                <div className={styles.gitCommitMain}>
                                    <div className={styles.gitCommitSubject}>{commit.subject}</div>
                                    <div className={styles.gitCommitMeta}>
                                        <span className={styles.gitCommitHash}>{commit.hash}</span>
                                        <span>{commit.date}</span>
                                        {commit.hash === state.head ? (
                                            <span className={styles.gitHeadBadge}>当前</span>
                                        ) : null}
                                    </div>
                                </div>
                                <button
                                    className={styles.gitRestoreBtn}
                                    disabled={busy}
                                    type="button"
                                    onClick={() => handleRestore(commit)}
                                >恢复</button>
                            </div>
                        ))}
                    </div>
                </div>
                <div className={styles.gitChanges}>
                    <div className={styles.gitSectionTitle}>
                        工作区变更（{state.changes.length}）
                    </div>
                    <div className={styles.gitChangeList}>
                        {state.changes.length === 0 ? (
                            <div className={styles.gitEmpty}>工作区没有未提交的改动</div>
                        ) : state.changes.map(change => (
                            <button
                                key={`${change.code}-${change.path}`}
                                className={classNames(
                                    styles.gitChangeRow,
                                    diff.file === change.path && styles.gitChangeRowActive
                                )}
                                title="点击查看差异"
                                type="button"
                                onClick={() => handleDiff(change.path)}
                            >
                                <span className={styles.gitChangeCode}>{change.code}</span>
                                <span className={styles.gitChangePath}>{change.path}</span>
                            </button>
                        ))}
                    </div>
                    <div className={styles.gitSectionTitle}>
                        {diff.file ? `差异 · ${diff.file}` : '差异'}
                    </div>
                    <pre className={styles.gitDiff}>{diff.text || '点击上面的文件查看差异'}</pre>
                </div>
            </div>
            <RestorePanelSection vm={vm} />
        </div>
    );
};

GitPanel.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired
};

export default GitPanel;
