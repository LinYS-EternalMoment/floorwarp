import React from 'react';
import {ShortcutHelpBody} from './overlays.jsx';
import Draggable from 'react-draggable';
import PropTypes from 'prop-types';
import {connect} from 'react-redux';
import {persistTheme} from '../../lib/themes/themePersistance';
import {setTheme} from '../../reducers/theme';
import {
    getSettings,
    resetSettings,
    setSetting,
    subscribeSettings
} from './settings.js';
import {
    formatTags,
    loadProjectMeta,
    parseTags,
    saveProjectMeta
} from './project-meta.js';
import styles from './project-settings.css';

const TABS = [
    {id: 'appearance', label: '外观与布局', hint: '深浅外观、界面与多窗口'},
    {id: 'project', label: '项目信息', hint: '名称、作者、标签与项目统计'},
    {id: 'editor', label: '编辑器', hint: '积木按钮、删除确认等偏好'},
    {id: 'stage', label: '舞台显示', hint: '舞台左上角 HUD 读数'},
    {id: 'run', label: '运行与性能', hint: '帧率、插值与编译器'},
    {id: 'shortcuts', label: '键盘快捷键', hint: '统一查看编辑器操作快捷键'},
    {id: 'feedback', label: '意见反馈', hint: '报告问题或提出功能建议'},
    {id: 'about', label: '关于与重置', hint: '版本信息与恢复默认'}
];

const readStats = vm => {
    const runtime = vm && vm.runtime ? vm.runtime : null;
    if (!runtime) {
        return {sprites: 0, blocks: 0, vars: 0, lists: 0, width: 480, height: 360};
    }
    const targets = (runtime.targets || []).filter(t => t && t.isOriginal);
    let blocks = 0;
    let vars = 0;
    let lists = 0;
    targets.forEach(t => {
        const map = (t.blocks && t.blocks._blocks) || {};
        Object.keys(map).forEach(id => {
            const b = map[id];
            if (b && !b.shadow) blocks += 1;
        });
        const mapVars = t.variables || {};
        Object.keys(mapVars).forEach(id => {
            const v = mapVars[id];
            if (!v) return;
            if (v.type === 'list') lists += 1;
            else if (v.type === '') vars += 1;
        });
    });
    return {
        sprites: targets.filter(t => !t.isStage).length,
        blocks,
        vars,
        lists,
        width: runtime.stageWidth || 480,
        height: runtime.stageHeight || 360
    };
};

const readRunState = vm => {
    const runtime = vm && vm.runtime ? vm.runtime : {};
    const opts = runtime.runtimeOptions || {};
    const comp = runtime.compilerOptions || {};
    return {
        framerate: (runtime.frameLoop && (runtime.frameLoop.framerate || runtime.frameLoop.fps)) || 30,
        interpolation: Boolean(runtime.interpolationEnabled),
        compiler: comp.enabled !== false,
        infiniteClones: opts.maxClones === Infinity
    };
};

const Toggle = ({checked, onChange, label, hint}) => (
    <div className={styles.row}>
        <div className={styles.rowText}>
            <div className={styles.rowLabel}>{label}</div>
            {hint ? <div className={styles.rowHint}>{hint}</div> : null}
        </div>
        <button
            className={`${styles.switch} ${checked ? styles.switchOn : ''}`}
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
        >
            <span className={styles.switchKnob} />
        </button>
    </div>
);

Toggle.propTypes = {
    checked: PropTypes.bool.isRequired,
    hint: PropTypes.string,
    label: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired
};

const Field = ({label, hint, children}) => (
    <div className={styles.field}>
        <div className={styles.fieldLabel}>{label}</div>
        {children}
        {hint ? <div className={styles.fieldHint}>{hint}</div> : null}
    </div>
);

Field.propTypes = {
    children: PropTypes.node,
    hint: PropTypes.string,
    label: PropTypes.string.isRequired
};


const ProjectSettingsPage = ({vm, theme, onChangeTheme, onClose}) => {
    const [tab, setTab] = React.useState('appearance');
    // 快捷键数据与 F1 速查同源：外壳把命令表注册到 window.__fwCommands
    const helpCommands = React.useMemo(
        () => (Array.isArray(typeof window !== 'undefined' && window.__fwCommands) ? window.__fwCommands : []),
        []
    );
    const dark = theme && theme.gui === 'dark';
    const [meta, setMeta] = React.useState(loadProjectMeta);
    const [conf, setConf] = React.useState(getSettings);
    const [run, setRun] = React.useState(() => readRunState(vm));
    const [savedTip, setSavedTip] = React.useState('');
    const [resetTip, setResetTip] = React.useState('');

    React.useEffect(() => subscribeSettings(setConf), []);

    React.useEffect(() => {
        const onKey = e => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const updateMeta = patch => {
        const next = Object.assign({}, meta, patch);
        setMeta(saveProjectMeta(next));
        if (patch.tags !== undefined && !String(patch.tags).endsWith(',') && !String(patch.tags).endsWith('，')) {
            const tags = parseTags(patch.tags);
            const normalized = tags.length ? formatTags(tags) : '';
            if (normalized !== patch.tags) {
                const finalMeta = saveProjectMeta(Object.assign({}, next, {tags: normalized}));
                setMeta(finalMeta);
            }
        }
        setSavedTip('已自动保存到本机');
    };

    const updateRun = patch => {
        const next = Object.assign({}, run, patch);
        setRun(next);
        if (!vm) return;
        try {
            if (patch.framerate != null && typeof vm.setFramerate === 'function') vm.setFramerate(patch.framerate);
            if (patch.interpolation != null && typeof vm.setInterpolation === 'function') {
                vm.setInterpolation(patch.interpolation);
            }
            if (patch.compiler != null && typeof vm.setCompilerOptions === 'function') {
                vm.setCompilerOptions({enabled: patch.compiler});
            }
            if (patch.infiniteClones != null && typeof vm.setRuntimeOptions === 'function') {
                vm.setRuntimeOptions({maxClones: patch.infiniteClones ? Infinity : 300});
            }
        } catch (e) {
            // 旧版本 VM 缺少接口时忽略
        }
    };

    const tags = parseTags(meta.tags);
    const stats = React.useMemo(() => readStats(vm), [vm, tab]);
    const toggleSetting = key => setSetting(key, !conf[key]);

    const handleReset = () => {
        resetSettings();
        setResetTip('已恢复默认偏好（项目信息不变）');
        setTimeout(() => setResetTip(''), 2200);
    };

    const currentTab = TABS.find(item => item.id === tab) || TABS[0];

    return (
        <div className={`${styles.overlay} ${dark ? styles.dark : styles.light}`} role="dialog" aria-label="项目设置">
            <Draggable bounds="parent" handle={`.${styles.dragHandle}`}>
            <div className={styles.sheet}>
                <div className={`${styles.sidebar} ${styles.dragHandle}`}>
                    <div className={styles.brand}>
                        <div className={styles.brandMark}>FW</div>
                        <div>
                            <div className={styles.brandTitle}>项目设置</div>
                            <div className={styles.brandSub}>FloorWarp 1.2.0</div>
                        </div>
                    </div>
                    <nav className={styles.nav}>
                        {TABS.map(item => (
                            <button
                                key={item.id}
                                className={`${styles.navItem} ${tab === item.id ? styles.navItemActive : ''}`}
                                type="button"
                                onClick={() => {
                                    setTab(item.id);
                                    setResetTip('');
                                }}
                            >
                                <span className={styles.navLabel}>{item.label}</span>
                                <span className={styles.navHint}>{item.hint}</span>
                            </button>
                        ))}
                    </nav>
                    <div className={styles.sidebarFoot}>修改会立刻生效并保存在本机，发布时不会带上你的 API 密钥。</div>
                </div>
                <div className={styles.main}>
                    <div className={`${styles.topbar} ${styles.dragHandle}`}>
                        <div>
                            <div className={styles.pageTitle}>{currentTab.label}</div>
                            <div className={styles.pageSub}>{currentTab.hint}</div>
                        </div>
                        <button className={styles.closeBtn} type="button" title="关闭（Esc）" onClick={onClose}>×</button>
                    </div>
                    <div className={styles.content}>
                        {tab === 'appearance' ? (
                            <React.Fragment>
                                <div className={styles.card}>
                                    <Toggle checked={dark} label="深色外观" hint="与编辑器使用同一套明暗主题，设置窗口不再单独闪白。" onChange={next => {
                                        const value = next ? 'dark' : 'light';
                                        const updated = theme.set('gui', value);
                                        persistTheme(updated);
                                        onChangeTheme(updated);
                                    }} />
                                    <Toggle checked={Boolean(conf.followSystemTheme)} onChange={() => toggleSetting('followSystemTheme')} label="跟随系统外观" hint="启用后，随 Windows 的浅色 / 深色外观自动切换。" />
                                </div>
                                <div className={styles.card}>
                                    <div className={styles.rowLabel}>工作区</div>
                                    <div className={styles.rowHint}>顶部“多窗口”可任意组合舞台、代码、检查器、2D、3D 与动画；窗口支持拖动和调整尺寸。</div>
                                    <button className={styles.pill} type="button" onClick={() => {window.dispatchEvent(new Event('fw:open-workspace')); onClose();}}>打开多窗口工作台</button>
                                </div>
                            </React.Fragment>
                        ) : null}
                        {tab === 'shortcuts' ? (
                            <div className={styles.card}>
                                <div className={styles.rowHint}>
                                    与舞台工具栏的快捷键速查（F1）共用同一份数据，来自当前界面的命令表。
                                </div>
                                {helpCommands.length ? (
                                    <ShortcutHelpBody commands={helpCommands} />
                                ) : (
                                    <div className={styles.rowLabel}>当前界面还没有注册命令表。</div>
                                )}
                            </div>
                        ) : null}
                        {tab === 'feedback' ? (
                            <div className={styles.card}>
                                <div className={styles.rowLabel}>向 FloorWarp 反馈问题</div>
                                <div className={styles.rowHint}>点击直接打开本项目的 GitHub 问题页面，不需要把鼠标移到顶部菜单栏。</div>
                                <button className={styles.pill} type="button" onClick={() => window.open('https://github.com/LinYS-EternalMoment/floorwarp/issues/new', '_blank', 'noopener,noreferrer')}>新建问题反馈</button>
                            </div>
                        ) : null}
                        {tab === 'project' ? (
                            <React.Fragment>
                                <div className={styles.statsGrid}>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{stats.sprites}</div>
                                        <div className={styles.statLabel}>角色</div>
                                    </div>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{stats.blocks}</div>
                                        <div className={styles.statLabel}>积木</div>
                                    </div>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{stats.vars}</div>
                                        <div className={styles.statLabel}>变量</div>
                                    </div>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{stats.lists}</div>
                                        <div className={styles.statLabel}>列表</div>
                                    </div>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{stats.width}×{stats.height}</div>
                                        <div className={styles.statLabel}>舞台尺寸</div>
                                    </div>
                                    <div className={styles.statCard}>
                                        <div className={styles.statNum}>{meta.version || '1.0.0'}</div>
                                        <div className={styles.statLabel}>作品版本</div>
                                    </div>
                                </div>
                                <div className={styles.card}>
                                    <Field label="项目名称" hint="用于项目管理、导出的作品信息和后续社区发布。">
                                        <input
                                            className={styles.input}
                                            type="text"
                                            value={meta.name}
                                            placeholder="例如：我的 3D 冒险"
                                            maxLength={80}
                                            onChange={e => updateMeta({name: e.target.value})}
                                        />
                                    </Field>
                                    <div className={styles.twoCols}>
                                        <Field label="作者 / 团队">
                                            <input
                                                className={styles.input}
                                                type="text"
                                                value={meta.author}
                                                placeholder="署名"
                                                maxLength={60}
                                                onChange={e => updateMeta({author: e.target.value})}
                                            />
                                        </Field>
                                        <Field label="作品版本">
                                            <input
                                                className={styles.input}
                                                type="text"
                                                value={meta.version}
                                                placeholder="1.0.0"
                                                maxLength={20}
                                                onChange={e => updateMeta({version: e.target.value})}
                                            />
                                        </Field>
                                    </div>
                                    <Field label="标签" hint="用逗号分隔，井号可写可不写，例如：#冒险, #3D, #校园">
                                        <input
                                            className={styles.input}
                                            type="text"
                                            value={meta.tags}
                                            placeholder="#冒险, #3D, #校园"
                                            onChange={e => updateMeta({tags: e.target.value})}
                                        />
                                        {tags.length ? (
                                            <div className={styles.tagList}>
                                                {tags.map(tag => <span className={styles.tag} key={tag}>{tag}</span>)}
                                            </div>
                                        ) : null}
                                    </Field>
                                    <Field label="作品简介">
                                        <textarea
                                            className={styles.textarea}
                                            rows={3}
                                            value={meta.description}
                                            placeholder="简单介绍这个项目是做什么的"
                                            onChange={e => updateMeta({description: e.target.value})}
                                        />
                                    </Field>
                                    <Field label="项目备注" hint="写给自己或协作者的开发备忘。">
                                        <textarea
                                            className={styles.textarea}
                                            rows={2}
                                            value={meta.notes}
                                            placeholder="待办、灵感、发布说明……"
                                            onChange={e => updateMeta({notes: e.target.value})}
                                        />
                                    </Field>
                                    {savedTip ? <div className={styles.savedTip}>{savedTip}</div> : null}
                                </div>
                            </React.Fragment>
                        ) : null}

                        {tab === 'editor' ? (
                            <div className={styles.card}>
                                <Toggle
                                    checked={Boolean(conf.showBlockActions)}
                                    onChange={() => toggleSetting('showBlockActions')}
                                    label="积木右上角显示 F / Z 按钮"
                                    hint="F 解释当前积木，Z 查看 Ztodo 把这块积木转成其它语言的结果。"
                                />
                                <Toggle
                                    checked={Boolean(conf.confirmDelete)}
                                    onChange={() => toggleSetting('confirmDelete')}
                                    label="删除前二次确认"
                                    hint="删除角色、节点等对象前先弹窗询问，避免误删。"
                                />
                                <Toggle
                                    checked={Boolean(conf.autoSwitchVersion)}
                                    onChange={() => toggleSetting('autoSwitchVersion')}
                                    label="保存机器码后切到新版本"
                                    hint="保存并行版本后自动切换到该版本页。"
                                />
                                <Toggle
                                    checked={Boolean(conf.followSystemTheme)}
                                    onChange={() => toggleSetting('followSystemTheme')}
                                    label="外观跟随系统"
                                    hint="浅色 / 深色随操作系统外观自动切换。"
                                />
                            </div>
                        ) : null}

                        {tab === 'stage' ? (
                            <div className={styles.card}>
                                <Toggle
                                    checked={Boolean(conf.hudFps)}
                                    onChange={() => toggleSetting('hudFps')}
                                    label="舞台显示帧率"
                                    hint="在舞台左上角实时显示当前帧率。"
                                />
                                <Toggle
                                    checked={Boolean(conf.hudClones)}
                                    onChange={() => toggleSetting('hudClones')}
                                    label="舞台显示克隆数"
                                    hint="显示当前运行中的克隆体数量。"
                                />
                                <Toggle
                                    checked={Boolean(conf.hudMouse)}
                                    onChange={() => toggleSetting('hudMouse')}
                                    label="舞台显示鼠标坐标"
                                    hint="显示鼠标指针在舞台上的 x / y 坐标。"
                                />
                            </div>
                        ) : null}

                        {tab === 'run' ? (
                            <React.Fragment>
                                <div className={styles.card}>
                                    <div className={styles.fieldLabel}>目标帧率</div>
                                    <div className={styles.fieldHint}>修改后立即作用到当前项目运行，数值越高越流畅但也更耗性能。</div>
                                    <div className={styles.pillRow}>
                                        {[30, 60, 120].map(fps => (
                                            <button
                                                key={fps}
                                                className={`${styles.pill} ${run.framerate === fps ? styles.pillActive : ''}`}
                                                type="button"
                                                onClick={() => updateRun({framerate: fps})}
                                            >{fps} FPS</button>
                                        ))}
                                    </div>
                                </div>
                                <div className={styles.card}>
                                    <Toggle
                                        checked={run.compiler}
                                        onChange={next => updateRun({compiler: next})}
                                        label="启用积木编译器"
                                        hint="把积木编译成更快的 JS 代码，通常能明显提升运行速度。"
                                    />
                                    <Toggle
                                        checked={run.interpolation}
                                        onChange={next => updateRun({interpolation: next})}
                                        label="帧插值（平滑移动）"
                                        hint="在高帧率下让角色移动看起来更顺滑。"
                                    />
                                    <Toggle
                                        checked={run.infiniteClones}
                                        onChange={next => updateRun({infiniteClones: next})}
                                        label="不限制克隆体数量"
                                        hint="默认最多 300 个克隆体；开启后不再限制，注意性能和死循环克隆。"
                                    />
                                </div>
                            </React.Fragment>
                        ) : null}

                        {tab === 'about' ? (
                            <div className={styles.card}>
                                <div className={styles.aboutRow}>
                                    <div>
                                        <div className={styles.rowLabel}>FloorWarp 1.2.0</div>
                                        <div className={styles.rowHint}>Scratch 3 桌面改版：3D 编辑器、Sonar AI 助手、Ztodo 多语言转码、项目树系统扩展。</div>
                                    </div>
                                </div>
                                <div className={styles.aboutRow}>
                                    <div>
                                        <div className={styles.rowLabel}>恢复默认偏好</div>
                                        <div className={styles.rowHint}>把编辑器、舞台显示与积木按钮等开关恢复默认值；不会删除你的项目文件和项目信息。</div>
                                    </div>
                                    <button className={styles.dangerBtn} type="button" onClick={handleReset}>恢复默认</button>
                                </div>
                                {resetTip ? <div className={styles.savedTip}>{resetTip}</div> : null}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
            </Draggable>
        </div>
    );
};

ProjectSettingsPage.propTypes = {
    onClose: PropTypes.func.isRequired,
    vm: PropTypes.object,
    theme: PropTypes.object.isRequired,
    onChangeTheme: PropTypes.func.isRequired
};

export default connect(
    state => ({theme: state.scratchGui.theme.theme}),
    dispatch => ({onChangeTheme: theme => dispatch(setTheme(theme))})
)(ProjectSettingsPage);
