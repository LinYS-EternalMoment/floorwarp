import React from 'react';
import classNames from 'classnames';
import PropTypes from 'prop-types';

import UpdatePanel from './update-panel.jsx';
import {FW_SITE_URLS} from './shell-common.jsx';
import {
    PROJECTS_CHANGED,
    chooseProjectDir,
    deleteProjects,
    formatSize,
    formatTags,
    formatTime,
    importProjects,
    listProjects,
    openProject,
    openProjectDir,
    parseTags,
    revealProject,
    sizeBucket,
    timeBucket,
    updateProjectMeta,
    uploadProjectToCommunity
} from './project-library.js';
import {loadProjectMeta, saveProjectMeta} from './project-meta.js';
import {applyDofloor} from '../sonar/dofloor.js';
import {workspaceAvailable, wsMkdir, wsWrite} from '../sonar/sonar-workspace.js';
import styles from './shell.css';

const SECTION_KEY = 'fw.pm.section.v1';
const EMBED_AUTH_KEY = 'fw.community.embed.v1';
const CODE_EXT_MAP = {
    gdscript: 'gd',
    gd: 'gd',
    python: 'py',
    pygame: 'py',
    py: 'py',
    javascript: 'js',
    js: 'js',
    typescript: 'ts',
    lua: 'lua',
    unreal: 'cpp',
    cpp: 'cpp',
    c: 'c',
    gfl: 'gfl',
    dofloor: 'dofloor',
    json: 'json',
    html: 'html',
    css: 'css',
    glsl: 'glsl',
    shader: 'glsl',
    markdown: 'md',
    md: 'md'
};
const loadEmbedAuth = () => {
    try {
        const raw = window.localStorage.getItem(EMBED_AUTH_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
            return {
                token: String(parsed.token || ''),
                apiBase: String(parsed.apiBase || '')
            };
        }
    } catch (e) {
        // ignore
    }
    return {token: '', apiBase: ''};
};
const saveEmbedAuth = data => {
    try {
        window.localStorage.setItem(EMBED_AUTH_KEY, JSON.stringify({
            token: String((data && data.token) || ''),
            apiBase: String((data && data.apiBase) || '')
        }));
    } catch (e) {
        // ignore
    }
};
const openExternal = url => {
    try {
        window.open(url, '_blank', 'noopener');
    } catch (e) {
        // ignore
    }
};

const groupOrder = (mode, key) => {
    if (mode === 'time') {
        const order = ['今天', '昨天', '最近 7 天', '最近 30 天'];
        const idx = order.indexOf(key);
        return idx >= 0 ? idx : 99;
    }
    if (mode === 'size') {
        const order = ['小于 100 KB', '100 KB ~ 1 MB', '1 MB ~ 10 MB', '大于 10 MB'];
        return order.indexOf(key);
    }
    if (mode === 'tags' && key === '未分类') return 9999;
    return 0;
};

const FileProjectPanel = ({vm, onAskSonar}) => {
    const [section, setSection] = React.useState(() => {
        try {
            const saved = localStorage.getItem(SECTION_KEY);
            return saved === 'versions' ? 'versions' : 'projects';
        } catch (e) {
            return 'projects';
        }
    });
    const [tab, setTab] = React.useState('mine');
    const [data, setData] = React.useState({desktop: true, dir: '', projects: []});
    const [loading, setLoading] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const [groupBy, setGroupBy] = React.useState('time');
    const [tree, setTree] = React.useState(false);
    const [collapsed, setCollapsed] = React.useState({});
    const [selected, setSelected] = React.useState(() => new Set());
    const [dialog, setDialog] = React.useState(null);
    const [dialogValue, setDialogValue] = React.useState('');
    const [dialogValue2, setDialogValue2] = React.useState('1.0');
    const [dialogDesc, setDialogDesc] = React.useState('');
    const [dialogOpen, setDialogOpen] = React.useState(true);
    const [busy, setBusy] = React.useState(false);
    const [progress, setProgress] = React.useState(0);
    const [notice, setNotice] = React.useState(null);
    const [communityKey, setCommunityKey] = React.useState(0);
    const noticeTimer = React.useRef(0);
    const iframeRef = React.useRef(null);

    const showNotice = React.useCallback((text, type = 'info') => {
        setNotice({text, type});
        window.clearTimeout(noticeTimer.current);
        noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
    }, []);
    React.useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

    const reload = React.useCallback(async () => {
        setLoading(true);
        try {
            const res = await listProjects();
            setData(res);
            if (res.error) showNotice(`读取项目库失败：${res.error}`, 'error');
            setSelected(prev => {
                const valid = new Set((res.projects || []).map(item => item.path));
                const next = new Set();
                prev.forEach(id => {
                    if (valid.has(id)) next.add(id);
                });
                return next;
            });
        } finally {
            setLoading(false);
        }
    }, [showNotice]);

    React.useEffect(() => {
        reload();
        const onChanged = () => reload();
        window.addEventListener(PROJECTS_CHANGED, onChanged);
        return () => window.removeEventListener(PROJECTS_CHANGED, onChanged);
    }, [reload]);

    const sendEmbedBoot = React.useCallback(() => {
        const frame = iframeRef.current;
        if (!frame || !frame.contentWindow) return;
        const saved = loadEmbedAuth();
        try {
            frame.contentWindow.postMessage({
                type: 'fw-embed-boot',
                token: saved.token || '',
                apiBase: saved.apiBase || ''
            }, '*');
        } catch (e) {
            // ignore
        }
    }, []);

    React.useEffect(() => {
        const reply = (msg, transfer) => {
            const frame = iframeRef.current;
            if (!frame || !frame.contentWindow) return;
            try {
                frame.contentWindow.postMessage(msg, '*', transfer || []);
            } catch (e) {
                // ignore
            }
        };

        const handlePublishRequest = async () => {
            try {
                if (!vm) throw new Error('编辑器还没准备好');
                const meta = loadProjectMeta();
                const title = String(meta.name || '').trim() || '未命名作品';
                const buffer = await vm.saveProjectSb3('arraybuffer');
                const tags = parseTags(meta.tags).map(tag => tag.replace(/^#/, '')).join(', ');
                const safeName = title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) || 'project';
                reply({
                    type: 'fw-community-publish-payload',
                    meta: {
                        title,
                        desc: meta.description || '',
                        tags,
                        open: false
                    },
                    fileName: `${safeName}.sb3`,
                    buffer
                }, [buffer]);
            } catch (e) {
                reply({type: 'fw-community-publish-error', error: String((e && e.message) || e)});
            }
        };

        const handleOpenInEditor = async data => {
            let title = data.title || '社区作品';
            try {
                const headers = {};
                if (data.token) headers.Authorization = `Bearer ${data.token}`;
                const res = await fetch(data.url, {headers});
                if (!res.ok) throw new Error(`下载失败（HTTP ${res.status}）`);
                const buffer = await res.arrayBuffer();
                if (!vm || !vm.loadProject) throw new Error('编辑器还没准备好');
                await vm.loadProject(buffer);
                if (vm.emitTargetsUpdate) vm.emitTargetsUpdate();
                const prev = loadProjectMeta();
                saveProjectMeta({
                    name: title,
                    author: data.author || '',
                    version: prev.version || '1.0.0',
                    tags: (data.tags || []).map(tag => `#${String(tag).replace(/^#+/, '')}`).join(', '),
                    description: data.desc || '',
                    notes: ''
                });
                showNotice(`已把「${title}」载入编辑器`, 'ok');
                reply({type: 'fw-community-open-result', ok: true, title});
            } catch (e) {
                const error = String((e && e.message) || e);
                showNotice(`载入作品失败：${error}`, 'error');
                reply({type: 'fw-community-open-result', ok: false, error, title});
            }
        };

        const handleCodeToEditor = async data => {
            const lang = String(data.lang || '').trim().toLowerCase();
            const requestId = data.requestId || '';
            let ok = true;
            let message;
            try {
                if (lang === 'dofloor' || lang === 'do-floor' || lang === '积木') {
                    if (!vm || !vm.editingTarget) throw new Error('编辑器里还没有可写入的角色');
                    const res = applyDofloor(vm, vm.editingTarget.id, data.code || '');
                    message = `已把 dofloor 代码应用到当前角色（${(res && res.scripts) || 0} 段脚本）。`;
                } else {
                    if (!workspaceAvailable()) throw new Error('当前环境无法写入 Sonar 工作区');
                    await wsMkdir('community');
                    const ext = CODE_EXT_MAP[lang] || 'txt';
                    const now = new Date();
                    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
                    const rel = `community/社区代码-${stamp}.${ext}`;
                    await wsWrite(rel, data.code || '');
                    message = `已保存到 Sonar 工作区文件：${rel}`;
                }
            } catch (e) {
                ok = false;
                message = `没能送进编辑器：${String((e && e.message) || e)}`;
            }
            showNotice(message, ok ? 'ok' : 'warn');
            reply({type: 'fw-community-code-result', requestId, ok, message});
        };

        const onMessage = event => {
            const frame = iframeRef.current;
            if (!frame || event.source !== frame.contentWindow) return;
            const data = event.data || {};
            if (data.type === 'fw-community-ready') {
                const saved = loadEmbedAuth();
                const token = data.token || saved.token || '';
                const apiBase = saved.apiBase || data.apiBase || '';
                if (token || apiBase) saveEmbedAuth({token, apiBase});
                reply({type: 'fw-embed-boot', token, apiBase});
            } else if (data.type === 'fw-community-auth') {
                saveEmbedAuth({token: data.token || '', apiBase: data.apiBase || ''});
            } else if (data.type === 'fw-community-publish-request') {
                handlePublishRequest();
            } else if (data.type === 'fw-community-open-project') {
                handleOpenInEditor(data);
            } else if (data.type === 'fw-community-code-to-editor') {
                handleCodeToEditor(data);
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [vm, showNotice]);

    const pickSection = next => {
        setSection(next);
        try {
            localStorage.setItem(SECTION_KEY, next);
        } catch (e) {
            // ignore
        }
    };

    const projects = data.projects || [];
    const filtered = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return projects;
        return projects.filter(item => (
            String((item && item.name) || '').toLowerCase().includes(q) ||
            String(item.version || '').toLowerCase().includes(q) ||
            (item.tags || []).some(tag => String(tag || '').toLowerCase().includes(q))
        ));
    }, [projects, query]);

    const groups = React.useMemo(() => {
        const buckets = new Map();
        const push = (key, item) => {
            if (!buckets.has(key)) buckets.set(key, []);
            buckets.get(key).push(item);
        };
        filtered.forEach(item => {
            if (!item || !item.path) return;
            if (groupBy === 'time') push(timeBucket(item.updatedAt || 0), item);
            else if (groupBy === 'size') push(sizeBucket(item.size || 0), item);
            else if (groupBy === 'version') push(`版本 ${item.version || '1.0'}`, item);
            else {
                const tags = item.tags || [];
                if (!tags.length) push('未分类', item);
                else tags.forEach(tag => push(`#${tag}`, item));
            }
        });
        return Array.from(buckets.entries())
            .map(([key, items]) => ({
                key,
                items: items.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
                order: groupOrder(groupBy, groupBy === 'version' ? String(key).replace(/^版本\s*/, '') : key)
            }))
            .sort((a, b) => {
                if (groupBy === 'version') return b.key.localeCompare(a.key, 'zh-CN', {numeric: true});
                if (groupBy === 'tags') return a.order - b.order || a.key.localeCompare(b.key, 'zh-CN');
                return a.order - b.order;
            });
    }, [filtered, groupBy]);

    const toggleCollapsed = key => setCollapsed(prev => Object.assign({}, prev, {[key]: !prev[key]}));

    const toggleSelect = id => setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
    });

    const allSelected = filtered.length > 0 && filtered.every(item => selected.has(item.path));
    const toggleSelectAll = () => {
        setSelected(prev => {
            if (filtered.length > 0 && filtered.every(item => prev.has(item.path))) return new Set();
            const next = new Set(prev);
            filtered.forEach(item => next.add(item.path));
            return next;
        });
    };

    const runFileAction = key => {
        const actions = (typeof window !== 'undefined' && window.__fwFileActions) || null;
        const fn = actions && actions[key];
        if (typeof fn === 'function') {
            try {
                const res = fn();
                if (res && typeof res.catch === 'function') {
                    res.catch(error => showNotice(String((error && error.message) || error), 'error'));
                }
            } catch (e) {
                showNotice(String(e.message || e), 'error');
            }
        } else {
            showNotice('这个功能需要在桌面版 / 项目加载完成后才能使用', 'warn');
        }
    };

    const askSonar = project => {
        const target = `请帮我看看项目「${project.name}」（${formatSize(project.size)}，版本 ${project.version || '1.0'}，位置：${project.path}）。先读一下项目内容，再告诉我有哪些可以改进的地方。`;
        window.__fwSonarPendingAsk = target;
        if (typeof onAskSonar === 'function') onAskSonar(target);
        else window.dispatchEvent(new CustomEvent('fw:ask-sonar', {detail: {text: target}}));
        showNotice('已把项目信息发给 Sonar，在 Sonar 页签里继续聊', 'ok');
    };

    const openDialog = (type, payload) => {
        setDialog({type, payload});
        setProgress(0);
        setBusy(false);
        if (type === 'edit' && payload.project) {
            setDialogValue(formatTags(payload.project.tags || []));
            setDialogValue2(payload.project.version || '1.0');
        } else if (type === 'batchTag') {
            setDialogValue('');
        } else if (type === 'batchVersion') {
            setDialogValue2('1.0');
        } else if (type === 'upload' && payload.project) {
            setDialogValue(payload.project.name);
            setDialogDesc('');
            setDialogOpen(true);
        }
    };
    const closeDialog = () => {
        if (busy) return;
        setDialog(null);
    };

    const finishDialogNotice = (text, type = 'ok') => {
        setDialog(null);
        setBusy(false);
        showNotice(text, type);
        reload();
    };

    const submitEdit = async () => {
        if (!dialog || !dialog.payload.project) return;
        setBusy(true);
        try {
            const res = await updateProjectMeta(dialog.payload.project.path, {
                tags: parseTags(dialogValue),
                version: dialogValue2.trim() || '1.0'
            });
            if (!res || !res.ok) throw new Error((res && res.error) || '保存失败');
            finishDialogNotice('已更新项目标签和版本');
        } catch (e) {
            setBusy(false);
            showNotice(String(e.message || e), 'error');
        }
    };

    const submitBatchTag = async () => {
        const tags = parseTags(dialogValue);
        if (!tags.length) {
            showNotice('请至少输入一个标签，例如 #3D,#小游戏', 'warn');
            return;
        }
        setBusy(true);
        try {
            const targets = projects.filter(item => selected.has(item.path));
            for (const item of targets) {
                const merged = Array.from(new Set([...(item.tags || []), ...tags]));
                await updateProjectMeta(item.path, {tags: merged});
            }
            finishDialogNotice(`已给 ${targets.length} 个项目加上标签`);
        } catch (e) {
            setBusy(false);
            showNotice(String(e.message || e), 'error');
        }
    };

    const submitBatchVersion = async () => {
        const version = dialogValue2.trim() || '1.0';
        setBusy(true);
        try {
            const targets = projects.filter(item => selected.has(item.path));
            for (const item of targets) {
                await updateProjectMeta(item.path, {version});
            }
            finishDialogNotice(`已把 ${targets.length} 个项目的版本设为 ${version}`);
        } catch (e) {
            setBusy(false);
            showNotice(String(e.message || e), 'error');
        }
    };

    const submitDelete = async (paths, label) => {
        setBusy(true);
        try {
            const res = await deleteProjects(paths);
            if (!res || res.ok === false) throw new Error((res && res.error) || '删除失败');
            setSelected(new Set());
            finishDialogNotice(label || '已移入回收站');
        } catch (e) {
            setBusy(false);
            showNotice(String(e.message || e), 'error');
        }
    };

    const submitUpload = async () => {
        if (!dialog || !dialog.payload.project) return;
        setBusy(true);
        setProgress(0);
        try {
            await uploadProjectToCommunity({
                path: dialog.payload.project.path,
                title: dialogValue.trim() || dialog.payload.project.name,
                desc: dialogDesc.trim(),
                tags: parseTags(formatTags(dialog.payload.project.tags || [])).join(','),
                open: dialogOpen,
                onProgress: ratio => setProgress(Math.round(ratio * 100))
            });
            finishDialogNotice('作品已发布到 FloorWarp 社区');
        } catch (e) {
            setBusy(false);
            if (e && e.needLogin) {
                setDialog(null);
                setTab('community');
                setCommunityKey(k => k + 1);
                showNotice(e.message, 'warn');
            } else {
                showNotice(`上传失败：${String(e.message || e)}`, 'error');
            }
        }
    };

    const handleImport = async () => {
        try {
            const res = await importProjects();
            if (!res || res.canceled) return;
            if (!res.ok) {
                showNotice(res.error || '导入失败', 'error');
                return;
            }
            setData(prev => Object.assign({}, prev, {projects: res.projects || []}));
            showNotice('已导入到项目库', 'ok');
        } catch (e) {
            showNotice(String(e.message || e), 'error');
        }
    };

    const renderProjectRow = (project, depth = 0) => {
        const checked = selected.has(project.path);
        return (
            <div
                key={project.path}
                className={classNames(styles.pmRow, checked && styles.pmRowSelected)}
                style={depth ? {paddingLeft: 14 + depth * 18} : undefined}
                onDoubleClick={() => openProject(project.path).then(res => {
                    if (res && res.ok === false) showNotice(res.error || '打开失败', 'error');
                })}
            >
                <input
                    aria-label={`选择 ${project.name}`}
                    checked={checked}
                    className={styles.pmCheck}
                    type="checkbox"
                    onChange={() => toggleSelect(project.path)}
                />
                <div className={styles.pmRowMain}>
                    <div className={styles.pmRowTitle}>
                        <span className={styles.pmName}>{project.name}</span>
                        <span className={styles.pmVersion}>{`v${project.version || '1.0'}`}</span>
                    </div>
                    <div className={styles.pmMetaLine}>
                        <span>{formatSize(project.size)}</span>
                        <span>{formatTime(project.updatedAt)}</span>
                        {project.dir ? <span className={styles.pmPath} title={project.path}>{project.dir}</span> : null}
                    </div>
                    {(project.tags || []).length ? (
                        <div className={styles.tagChips}>
                            {project.tags.map(tag => (
                                <span key={tag} className={styles.tagChip}>{`#${tag}`}</span>
                            ))}
                        </div>
                    ) : null}
                </div>
                <div className={styles.pmRowActions}>
                    <button
                        className={styles.pmMiniBtn}
                        title="打开这个项目"
                        type="button"
                        onClick={() => openProject(project.path).then(res => {
                            if (res && res.ok === false) showNotice(res.error || '打开失败', 'error');
                        })}
                    >打开</button>
                    <button
                        className={styles.pmMiniBtn}
                        title="编辑标签和版本"
                        type="button"
                        onClick={() => openDialog('edit', {project})}
                    >标签/版本</button>
                    <button
                        className={styles.pmMiniBtn}
                        title="上传到 FloorWarp 社区"
                        type="button"
                        onClick={() => openDialog('upload', {project})}
                    >上传社区</button>
                    <button
                        className={styles.pmMiniBtn}
                        title="把项目信息发给 Sonar"
                        type="button"
                        onClick={() => askSonar(project)}
                    >问 Sonar</button>
                    <button
                        className={styles.pmMiniBtn}
                        title="在文件管理器中显示"
                        type="button"
                        onClick={() => revealProject(project.path)}
                    >定位</button>
                    <button
                        className={classNames(styles.pmMiniBtn, styles.pmDangerBtn)}
                        title="移到回收站"
                        type="button"
                        onClick={() => openDialog('confirmDelete', {paths: [project.path], name: project.name})}
                    >删除</button>
                </div>
            </div>
        );
    };

    const handleChooseDir = async () => {
        try {
            const res = await chooseProjectDir();
            if (!res || res.canceled) return;
            if (!res.ok) {
                showNotice(`更改项目库位置失败：${res.error || '未知错误'}`, 'error');
                return;
            }
            await reload();
            showNotice(res.moved > 0
                ? `已更改项目库位置，并迁移 ${res.moved} 个项目（含工程路径）`
                : '已更改项目库位置', 'ok');
        } catch (e) {
            showNotice(`更改项目库位置失败：${String((e && e.message) || e)}`, 'error');
        }
    };

    const renderMine = () => (
        <div className={styles.pmPane}>
            <div className={styles.pmHeader}>
                <div>
                    <div className={styles.pmTitle}>我的项目</div>
                    <div className={styles.pmSub}>
                        {data.desktop
                            ? (data.dir ? `项目库位置：${data.dir}` : '项目库')
                            : '网页版只显示记录，安装桌面版可管理本地项目库'}
                    </div>
                </div>
                <div className={styles.pmHeaderActions}>
                    <button className={styles.pmGhostBtn} type="button" onClick={reload}>{loading ? '刷新中…' : '刷新'}</button>
                    {data.desktop ? (
                        <React.Fragment>
                            <button className={styles.pmGhostBtn} type="button" onClick={handleChooseDir}>更改存储位置</button>
                            <button className={styles.pmGhostBtn} type="button" onClick={openProjectDir}>打开项目库文件夹</button>
                        </React.Fragment>
                    ) : null}
                </div>
            </div>

            <div className={styles.pmActionBar}>
                <button className={styles.pmPrimaryBtn} type="button" onClick={() => runFileAction('new')}>新建项目</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('save')}>保存</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('saveAs')}>另存为</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('download')}>保存到电脑</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('load')}>从电脑加载</button>
                {data.desktop ? (
                    <button className={styles.pmGhostBtn} type="button" onClick={handleImport}>导入到项目库</button>
                ) : null}
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('newWindow')}>新建窗口</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('packager')}>打包项目</button>
                <button className={styles.pmGhostBtn} type="button" onClick={() => runFileAction('restorePoints')}>还原点</button>
            </div>

            <div className={styles.pmFilterBar}>
                <input
                    className={styles.pmSearch}
                    placeholder="搜索项目名、标签或版本（如 1.0、#3D）"
                    type="search"
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                />
                <label className={styles.pmFilterLabel}>
                    分类
                    <select
                        className={styles.pmSelect}
                        value={groupBy}
                        onChange={event => setGroupBy(event.target.value)}
                    >
                        <option value="time">按时间</option>
                        <option value="size">按大小</option>
                        <option value="version">按版本</option>
                        <option value="tags">按标签</option>
                    </select>
                </label>
                <button
                    className={classNames(styles.pmGhostBtn, tree && styles.pmBtnActive)}
                    title="切换项目树视图"
                    type="button"
                    onClick={() => setTree(open => !open)}
                >{tree ? '项目树 ✓' : '项目树'}</button>
                <span className={styles.pmGrow} />
                <label className={styles.pmFilterLabel}>
                    <input
                        checked={allSelected}
                        className={styles.pmCheck}
                        disabled={!filtered.length}
                        type="checkbox"
                        onChange={toggleSelectAll}
                    />
                    全选
                </label>
            </div>

            {selected.size > 0 ? (
                <div className={styles.pmBatchBar}>
                    <span>{`已选 ${selected.size} 个项目`}</span>
                    <button className={styles.pmMiniBtn} type="button" onClick={() => openDialog('batchTag', {})}>批量加标签</button>
                    <button className={styles.pmMiniBtn} type="button" onClick={() => openDialog('batchVersion', {})}>批量改版本</button>
                    <button
                        className={classNames(styles.pmMiniBtn, styles.pmDangerBtn)}
                        type="button"
                        onClick={() => openDialog('confirmDelete', {
                            paths: Array.from(selected),
                            name: `${selected.size} 个项目`
                        })}
                    >批量删除</button>
                    <button className={styles.pmMiniBtn} type="button" onClick={() => setSelected(new Set())}>取消选择</button>
                </div>
            ) : null}

            <div className={styles.pmListScroll}>
                {tree ? (
                    <div className={styles.pmTreeRoot}>
                        <span className={styles.pmTreeRootLabel}>{`项目库（${filtered.length}）`}</span>
                    </div>
                ) : null}
                {groups.length === 0 ? (
                    <div className={styles.pmEmpty}>
                        <div className={styles.pmEmptyTitle}>{loading ? '正在读取项目库…' : '项目库还是空的'}</div>
                        <div className={styles.pmEmptyText}>
                            点击「保存」或「另存为」保存当前作品，或在桌面版里「导入到项目库」。保存后可以给项目加标签，按时间 / 大小 / 版本 / 标签分类查看。
                        </div>
                    </div>
                ) : groups.map(group => {
                    const isCollapsed = Boolean(collapsed[`${groupBy}:${group.key}`]);
                    return (
                        <div key={group.key} className={styles.pmGroup}>
                            <button
                                className={styles.pmGroupHead}
                                type="button"
                                onClick={() => toggleCollapsed(`${groupBy}:${group.key}`)}
                            >
                                <span>{isCollapsed ? '▸' : '▾'}</span>
                                <span className={styles.pmGroupName}>{group.key}</span>
                                <span className={styles.pmGroupCount}>{group.items.length}</span>
                            </button>
                            {isCollapsed ? null : (
                                <div className={tree ? styles.pmTreeChildren : undefined}>
                                    {group.items.map(item => renderProjectRow(item, tree ? 1 : 0))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const renderCommunity = () => (
        <div className={styles.pmPane}>
            <div className={styles.pmHeader}>
                <div>
                    <div className={styles.pmTitle}>FloorWarp 社区</div>
                    <div className={styles.pmSub}>作品展示页直接内置在编辑器里，登录后可以上传作品、点赞、评论和下载别人的工程。</div>
                </div>
                <div className={styles.pmHeaderActions}>
                    <button className={styles.pmGhostBtn} type="button" onClick={() => setCommunityKey(k => k + 1)}>刷新</button>
                    <button
                        className={styles.pmGhostBtn}
                        type="button"
                        onClick={() => openExternal(FW_SITE_URLS.community)}
                    >在新窗口打开</button>
                </div>
            </div>
            <iframe
                key={communityKey}
                ref={iframeRef}
                allow="clipboard-write; clipboard-read"
                className={styles.pmCommunityFrame}
                onLoad={sendEmbedBoot}
                src="./community.html?embed=1"
                title="FloorWarp 社区"
            />
        </div>
    );

    const renderDialog = () => {
        if (!dialog) return null;
        const type = dialog.type;
        let title = '';
        let body = null;
        let submitText = '确定';
        let onSubmit = null;
        if (type === 'edit') {
            title = `编辑「${dialog.payload.project.name}」`;
            submitText = '保存';
            onSubmit = submitEdit;
            body = (
                <React.Fragment>
                    <div className={styles.pmField}>
                        <label>标签</label>
                        <input
                            autoFocus
                            className={styles.pmInput}
                            placeholder="#3D,#小游戏（用逗号隔开）"
                            type="text"
                            value={dialogValue}
                            onChange={event => setDialogValue(event.target.value)}
                        />
                    </div>
                    <div className={styles.pmField}>
                        <label>项目版本</label>
                        <input
                            className={styles.pmInput}
                            placeholder="1.0"
                            type="text"
                            value={dialogValue2}
                            onChange={event => setDialogValue2(event.target.value)}
                        />
                    </div>
                    <div className={styles.tagChips}>
                        {parseTags(dialogValue).map(tag => (
                            <span key={tag} className={styles.tagChip}>{`#${tag}`}</span>
                        ))}
                    </div>
                </React.Fragment>
            );
        } else if (type === 'batchTag') {
            title = `给已选的 ${selected.size} 个项目加标签`;
            submitText = '添加';
            onSubmit = submitBatchTag;
            body = (
                <div className={styles.pmField}>
                    <label>要追加的标签</label>
                    <input
                        autoFocus
                        className={styles.pmInput}
                        placeholder="#3D,#实验"
                        type="text"
                        value={dialogValue}
                        onChange={event => setDialogValue(event.target.value)}
                    />
                </div>
            );
        } else if (type === 'batchVersion') {
            title = `设置已选 ${selected.size} 个项目的版本`;
            submitText = '设置';
            onSubmit = submitBatchVersion;
            body = (
                <div className={styles.pmField}>
                    <label>版本号</label>
                    <input
                        autoFocus
                        className={styles.pmInput}
                        placeholder="1.0"
                        type="text"
                        value={dialogValue2}
                        onChange={event => setDialogValue2(event.target.value)}
                    />
                </div>
            );
        } else if (type === 'confirmDelete') {
            title = `删除${dialog.payload.name}？`;
            submitText = '移到回收站';
            onSubmit = () => submitDelete(dialog.payload.paths, '已移到回收站');
            body = (
                <div className={styles.pmDialogText}>
                    会把这些项目文件从项目库移到系统回收站（不是永久删除，可以在回收站里恢复）。确定继续吗？
                </div>
            );
        } else if (type === 'upload') {
            title = `上传「${dialog.payload.project.name}」到社区`;
            submitText = busy ? `上传中 ${progress}%` : '发布作品';
            onSubmit = submitUpload;
            body = (
                <React.Fragment>
                    <div className={styles.pmField}>
                        <label>作品名</label>
                        <input
                            className={styles.pmInput}
                            type="text"
                            value={dialogValue}
                            onChange={event => setDialogValue(event.target.value)}
                        />
                    </div>
                    <div className={styles.pmField}>
                        <label>简介</label>
                        <textarea
                            className={styles.pmTextarea}
                            placeholder="它是什么、怎么玩、想让人注意哪里"
                            value={dialogDesc}
                            onChange={event => setDialogDesc(event.target.value)}
                        />
                    </div>
                    <label className={styles.pmCheckLine}>
                        <input
                            checked={dialogOpen}
                            type="checkbox"
                            onChange={event => setDialogOpen(event.target.checked)}
                        />
                        开源：别人可以拿走工程接着改
                    </label>
                    {busy ? (
                        <div className={styles.pmProgress}><i style={{width: `${progress}%`}} /></div>
                    ) : null}
                </React.Fragment>
            );
        }
        return (
            <div className={styles.pmDialogBackdrop} role="dialog" aria-modal="true">
                <div className={styles.pmDialogCard}>
                    <div className={styles.pmDialogTitle}>{title}</div>
                    <div className={styles.pmDialogBody}>{body}</div>
                    <div className={styles.pmDialogActions}>
                        <button className={styles.pmGhostBtn} disabled={busy} type="button" onClick={closeDialog}>取消</button>
                        <button
                            className={classNames(styles.pmPrimaryBtn, busy && styles.pmBtnDisabled)}
                            disabled={busy}
                            type="button"
                            onClick={onSubmit}
                        >{submitText}</button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className={styles.fpmShell}>
            <aside className={styles.fpmSide}>
                <div className={styles.fpmSideTitle}>文件项目管理</div>
                <button
                    className={classNames(styles.fpmSideBtn, section === 'versions' && styles.fpmSideBtnActive)}
                    type="button"
                    onClick={() => pickSection('versions')}
                >
                    <span className={styles.fpmSideIcon}>↻</span>
                    <span>
                        <b>版本更新与检测</b>
                        <em>自动更新、检查新版本、历史版本下载</em>
                    </span>
                </button>
                <button
                    className={classNames(styles.fpmSideBtn, section === 'projects' && styles.fpmSideBtnActive)}
                    type="button"
                    onClick={() => pickSection('projects')}
                >
                    <span className={styles.fpmSideIcon}>▤</span>
                    <span>
                        <b>项目管理</b>
                        <em>我的项目 / 社区作品</em>
                    </span>
                </button>
                {notice ? (
                    <div className={classNames(
                        styles.fpmNotice,
                        notice.type === 'ok' && styles.fpmNoticeOk,
                        notice.type === 'warn' && styles.fpmNoticeWarn,
                        notice.type === 'error' && styles.fpmNoticeError
                    )}>{notice.text}</div>
                ) : null}
            </aside>
            <div className={styles.fpmMain}>
                {section === 'versions' ? (
                    <div className={styles.fpmVersions}>
                        <div className={styles.fpmVersionWrap}>
                            <UpdatePanel />
                        </div>
                    </div>
                ) : (
                    <div className={styles.fpmProjects}>
                        <div className={styles.fpmTabs} role="tablist">
                            <button
                                className={classNames(styles.fpmTab, tab === 'mine' && styles.fpmTabActive)}
                                role="tab"
                                type="button"
                                aria-selected={tab === 'mine'}
                                onClick={() => setTab('mine')}
                            >我的</button>
                            <button
                                className={classNames(styles.fpmTab, tab === 'community' && styles.fpmTabActive)}
                                role="tab"
                                type="button"
                                aria-selected={tab === 'community'}
                                onClick={() => setTab('community')}
                            >社区</button>
                        </div>
                        {tab === 'mine' ? renderMine() : renderCommunity()}
                    </div>
                )}
            </div>
            {renderDialog()}
        </div>
    );
};

FileProjectPanel.propTypes = {
    vm: PropTypes.shape({}),
    onAskSonar: PropTypes.func
};

/** 项目库面板的错误边界：任何渲染异常只影响这一块，不再拖垮整个编辑器 */
class FileProjectPanelBoundary extends React.Component {
    constructor (props) {
        super(props);
        this.state = {error: null};
    }
    static getDerivedStateFromError (error) {
        return {error};
    }
    componentDidCatch (error, info) {
        try {
            window.console.error('[FileProjectPanel]', error, info && info.componentStack);
        } catch (e) {
            // ignore
        }
    }
    render () {
        if (this.state.error) {
            return (
                <div className={styles.pmPane}>
                    <div className={styles.pmEmpty}>
                        <div className={styles.pmEmptyTitle}>项目管理页暂时打不开</div>
                        <div className={styles.pmEmptyText}>
                            {String((this.state.error && this.state.error.message) || this.state.error)}
                            <br />
                            重试仍然失败的话，可以检查项目库文件夹（通常在 文档/FloorWarp 项目库）里是否有损坏的项目文件。
                        </div>
                    </div>
                </div>
            );
        }
        return <FileProjectPanel {...this.props} />;
    }
}
FileProjectPanelBoundary.propTypes = FileProjectPanel.propTypes;

export default FileProjectPanelBoundary;
