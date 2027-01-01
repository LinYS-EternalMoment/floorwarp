import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {api} from '../engine.js';
import {useEscapeClose} from './overlays.jsx';
import {
    isRecording,
    lastRecording,
    recordingSeconds,
    startRecording,
    stopRecording
} from './recorder.js';
import RestorePanelSection from './restore-panel.jsx';
import {
    SETTING_LABELS,
    getSettings,
    resetSettings,
    setSetting,
    subscribeSettings
} from './settings.js';
import styles from './shell.css';

const TABS = [
    {id: 'run', label: '运行'},
    {id: 'monitor', label: '监视'},
    {id: 'editor', label: '编辑器'},
    {id: 'restore', label: '还原点'},
    {id: 'lab', label: '实验性'}
];

const FPS_PRESETS = [30, 60, 120, 240];

const readState = vm => {
    const runtime = vm && vm.runtime ? vm.runtime : {};
    const runtimeOptions = runtime.runtimeOptions || {};
    const compilerOptions = runtime.compilerOptions || {};
    return {
        framerate: runtime.frameLoop && runtime.frameLoop.fps ? runtime.frameLoop.fps : 30,
        interpolation: Boolean(runtime.interpolationEnabled),
        infiniteClones: runtimeOptions.maxClones === Infinity,
        fencing: runtimeOptions.fencing !== false,
        miscLimits: runtimeOptions.miscLimits !== false,
        compiler: compilerOptions.enabled !== false,
        shadowQuality: api.getShadowQuality(vm),
        pixelRatio: api.getPixelRatio(vm),
        timeScale: api.getTimeScale(vm),
        ...api.getPostSettings(vm),
        ...api.getDebugSettings(vm),
        stageWidth: runtime.stageWidth || 480,
        stageHeight: runtime.stageHeight || 360
    };
};

const Toggle = ({label, hint, value, onChange}) => (
    <label className={styles.fwPerfRow}>
        <span className={styles.fwPerfText}>
            <span className={styles.fwPerfLabel}>{label}</span>
            {hint ? <span className={styles.fwPerfHint}>{hint}</span> : null}
        </span>
        <input
            checked={value}
            className={styles.fwPerfCheck}
            type="checkbox"
            onChange={event => onChange(event.target.checked)}
        />
    </label>
);

Toggle.propTypes = {
    label: PropTypes.string.isRequired,
    hint: PropTypes.string,
    value: PropTypes.bool.isRequired,
    onChange: PropTypes.func.isRequired
};

Toggle.defaultProps = {
    hint: ''
};

const formatSize = bytes => {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    const mb = bytes / (1024 * 1024);
    return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
};

const StatRow = ({label, hint, value}) => (
    <div className={styles.fwPerfRow}>
        <span className={styles.fwPerfText}>
            <span className={styles.fwPerfLabel}>{label}</span>
            {hint ? <span className={styles.fwPerfHint}>{hint}</span> : null}
        </span>
        <span className={styles.fwPerfValue}>{value}</span>
    </div>
);

StatRow.propTypes = {
    label: PropTypes.string.isRequired,
    hint: PropTypes.string,
    value: PropTypes.string.isRequired
};

StatRow.defaultProps = {
    hint: ''
};

const formatMs = (value, digits = 2) => `${(Number.isFinite(value) ? value : 0).toFixed(digits)} ms`;

/**
 * 设置中心。
 * 把原来的「性能设置」扩成四块：运行时、运行时监视器、编辑器偏好、实验性（录像）。
 */
const PerformancePanel = props => {
    const {vm, onClose} = props;
    const [tab, setTab] = React.useState('run');
    const [state, setState] = React.useState(() => readState(vm));
    const [monitor, setMonitor] = React.useState(() => api.getMonitorStats(vm));
    const [conf, setConf] = React.useState(getSettings);
    const [record, setRecord] = React.useState({on: isRecording(), seconds: recordingSeconds(), last: lastRecording()});
    useEscapeClose(onClose);

    React.useEffect(() => subscribeSettings(setConf), []);

    React.useEffect(() => {
        if (tab !== 'monitor') return undefined;
        setMonitor(api.getMonitorStats(vm));
        const timer = window.setInterval(() => {
            setMonitor(api.getMonitorStats(vm));
        }, 250);
        return () => window.clearInterval(timer);
    }, [tab, vm]);

    React.useEffect(() => {
        if (!record.on) return undefined;
        const timer = window.setInterval(() => {
            setRecord(current => Object.assign({}, current, {seconds: recordingSeconds()}));
        }, 500);
        return () => window.clearInterval(timer);
    }, [record.on]);

    const update = patch => {
        const next = Object.assign({}, state, patch);
        setState(next);
        try {
            if (patch.framerate != null) vm.setFramerate(patch.framerate);
            if (patch.interpolation != null) vm.setInterpolation(patch.interpolation);
            if (patch.infiniteClones != null) {
                vm.setRuntimeOptions({maxClones: patch.infiniteClones ? Infinity : 300});
            }
            if (patch.fencing != null) vm.setRuntimeOptions({fencing: patch.fencing});
            if (patch.miscLimits != null) vm.setRuntimeOptions({miscLimits: patch.miscLimits});
            if (patch.compiler != null) vm.setCompilerOptions({enabled: patch.compiler});
        } catch (e) {
            // 旧版本 VM 可能缺少某些接口，忽略即可
        }
        if (patch.shadowQuality != null) api.setShadowQuality(vm, patch.shadowQuality);
        if (patch.pixelRatio != null) api.setPixelRatio(vm, patch.pixelRatio);
        if (patch.timeScale != null) api.setTimeScale(vm, patch.timeScale);
        if (patch.postBloom != null || patch.postBloomStrength != null ||
            patch.postSSAO != null || patch.postFXAA != null) {
            api.setPostSettings(vm, patch);
        }
        if (patch.slowMotionMs != null || patch.stepHighlight != null) {
            api.setDebugSettings(vm, patch);
        }
    };

    const applyFps = value => {
        const fps = Math.max(15, Math.min(250, Math.round(Number(value) || 30)));
        update({framerate: fps});
    };

    const applyFastMode = () => {
        update({
            framerate: 60,
            interpolation: false,
            compiler: true,
            shadowQuality: 0,
            pixelRatio: 1
        });
    };

    const startRec = () => {
        const result = startRecording(vm);
        if (!result.ok) {
            setRecord(current => Object.assign({}, current, {error: result.error}));
            return;
        }
        setRecord({on: true, seconds: 0, last: record.last, error: ''});
    };

    const stopRec = () => {
        stopRecording().then(result => {
            setRecord({on: false, seconds: 0, last: result, error: ''});
        });
    };

    const downloadRec = () => {
        const last = record.last;
        if (!last || !last.url) return;
        const link = document.createElement('a');
        link.href = last.url;
        link.download = `FloorWarp-录像-${Date.now()}.webm`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const toggleSetting = key => setSetting(key, !conf[key]);

    return (
        <div className={styles.fwPerf} role="dialog">
            <div className={styles.helpHeader}>
                <div>
                    <div className={styles.helpTitle}>设置中心</div>
                    <div className={styles.helpSub}>改完立即生效，随项目一起保存在本机</div>
                </div>
                <button className={styles.helpClose} title="关闭（Esc）" aria-label="关闭" type="button" onClick={onClose}>×</button>
            </div>
            <div className={styles.fwPerfTabs} role="tablist">
                {TABS.map(item => (
                    <button
                        key={item.id}
                        className={classNames(styles.fwPerfTab, tab === item.id && styles.fwPerfTabActive)}
                        role="tab"
                        type="button"
                        aria-selected={tab === item.id}
                        onClick={() => setTab(item.id)}
                    >{item.label}</button>
                ))}
            </div>
            <div className={styles.fwPerfBody}>
                {tab === 'run' ? (
                    <React.Fragment>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>运行速度</div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>运行帧率</span>
                                    <span className={styles.fwPerfHint}>15–250 之间随意填，默认 30</span>
                                </span>
                                <span className={styles.fwPerfInline}>
                                    <input
                                        className={styles.fwPerfNumber}
                                        max={250}
                                        min={15}
                                        step={1}
                                        type="number"
                                        value={state.framerate}
                                        onChange={event => applyFps(event.target.value)}
                                    />
                                    <span className={styles.fwPerfUnit}>FPS</span>
                                </span>
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>常用档位</span>
                                </span>
                                <div className={styles.fwPerfSegmented}>
                                    {FPS_PRESETS.map(value => (
                                        <button
                                            className={classNames(
                                                styles.fwPerfSegment,
                                                state.framerate === value && styles.fwPerfSegmentActive
                                            )}
                                            key={value}
                                            type="button"
                                            onClick={() => applyFps(value)}
                                        >{value}</button>
                                    ))}
                                </div>
                            </div>
                            <Toggle
                                hint="关掉只用于排查问题，正常项目务必开着"
                                label="启用脚本编译器"
                                value={state.compiler}
                                onChange={value => update({compiler: value})}
                            />
                            <Toggle
                                hint="角色移动更顺滑，3D / 画笔项目会变慢"
                                label="插值渲染"
                                value={state.interpolation}
                                onChange={value => update({interpolation: value})}
                            />
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>运行限制</div>
                            <Toggle
                                hint="关掉后最多同时存在 300 个克隆体"
                                label="无限克隆体"
                                value={state.infiniteClones}
                                onChange={value => update({infiniteClones: value})}
                            />
                            <Toggle
                                hint="关掉后角色可以完全移出舞台边缘"
                                label="允许移出舞台边界"
                                value={!state.fencing}
                                onChange={value => update({fencing: !value})}
                            />
                            <Toggle
                                hint="放开音量、画笔粗细等上限"
                                label="移除杂项限制"
                                value={!state.miscLimits}
                                onChange={value => update({miscLimits: !value})}
                            />
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>3D 与画面</div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>阴影质量</span>
                                    <span className={styles.fwPerfHint}>角色多时关阴影提升最明显</span>
                                </span>
                                <div className={styles.fwPerfSegmented}>
                                    {['关', '普通', '高清'].map((label, index) => (
                                        <button
                                            className={classNames(
                                                styles.fwPerfSegment,
                                                state.shadowQuality === index && styles.fwPerfSegmentActive
                                            )}
                                            key={label}
                                            type="button"
                                            onClick={() => update({shadowQuality: index})}
                                        >{label}</button>
                                    ))}
                                </div>
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>渲染分辨率</span>
                                    <span className={styles.fwPerfHint}>高 DPI 屏降到 1 能省一半像素</span>
                                </span>
                                <div className={styles.fwPerfSegmented}>
                                    {[1, 1.5, 2].map(value => (
                                        <button
                                            className={classNames(
                                                styles.fwPerfSegment,
                                                Math.abs(state.pixelRatio - value) < 0.01 && styles.fwPerfSegmentActive
                                            )}
                                            key={value}
                                            type="button"
                                            onClick={() => update({pixelRatio: value})}
                                        >{value}x</button>
                                    ))}
                                </div>
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>时间流速</span>
                                    <span className={styles.fwPerfHint}>0 暂停，0.5 慢动作，2 快进</span>
                                </span>
                                <input
                                    className={styles.fwPerfNumber}
                                    max={5}
                                    min={0}
                                    step={0.1}
                                    type="number"
                                    value={state.timeScale}
                                    onChange={event => {
                                        const value = Number(event.target.value);
                                        if (Number.isFinite(value)) update({timeScale: Math.max(0, Math.min(5, value))});
                                    }}
                                />
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>后处理 · 泛光 (Bloom)</span>
                                    <span className={styles.fwPerfHint}>亮部发光；强度可调，对帧率有一定开销</span>
                                </span>
                                <input
                                    checked={Boolean(state.postBloom)}
                                    className={styles.fwPerfCheck}
                                    type="checkbox"
                                    onChange={event => update({postBloom: event.target.checked})}
                                />
                            </div>
                            {state.postBloom ? (
                                <div className={styles.fwPerfRow}>
                                    <span className={styles.fwPerfText}>
                                        <span className={styles.fwPerfLabel}>泛光强度</span>
                                        <span className={styles.fwPerfHint}>0–3，默认 0.6</span>
                                    </span>
                                    <input
                                        className={styles.fwPerfNumber}
                                        max={3}
                                        min={0}
                                        step={0.1}
                                        type="number"
                                        value={state.postBloomStrength}
                                        onChange={event => {
                                            const value = Number(event.target.value);
                                            if (Number.isFinite(value)) {
                                                update({postBloomStrength: Math.max(0, Math.min(3, value))});
                                            }
                                        }}
                                    />
                                </div>
                            ) : null}
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>后处理 · 环境光遮蔽 (SSAO)</span>
                                    <span className={styles.fwPerfHint}>接缝与角落加深阴影，开销较大</span>
                                </span>
                                <input
                                    checked={Boolean(state.postSSAO)}
                                    className={styles.fwPerfCheck}
                                    type="checkbox"
                                    onChange={event => update({postSSAO: event.target.checked})}
                                />
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>后处理 · 抗锯齿 (FXAA)</span>
                                    <span className={styles.fwPerfHint}>平滑边缘锯齿，开销很小</span>
                                </span>
                                <input
                                    checked={Boolean(state.postFXAA)}
                                    className={styles.fwPerfCheck}
                                    type="checkbox"
                                    onChange={event => update({postFXAA: event.target.checked})}
                                />
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>调试 · 慢速执行</span>
                                    <span className={styles.fwPerfHint}>把脚本按间隔放慢播放，便于观察流程</span>
                                </span>
                                <input
                                    checked={Boolean(state.slowMotionMs)}
                                    className={styles.fwPerfCheck}
                                    type="checkbox"
                                    onChange={event => update({slowMotionMs: event.target.checked ? 120 : 0})}
                                />
                            </div>
                            {state.slowMotionMs ? (
                                <div className={styles.fwPerfRow}>
                                    <span className={styles.fwPerfText}>
                                        <span className={styles.fwPerfLabel}>慢放间隔 (毫秒)</span>
                                        <span className={styles.fwPerfHint}>每个 VM tick 的最小间隔，0–2000</span>
                                    </span>
                                    <input
                                        className={styles.fwPerfNumber}
                                        max={2000}
                                        min={0}
                                        step={10}
                                        type="number"
                                        value={state.slowMotionMs}
                                        onChange={event => {
                                            const value = Number(event.target.value);
                                            if (Number.isFinite(value)) {
                                                update({slowMotionMs: Math.max(0, Math.min(2000, Math.round(value)))});
                                            }
                                        }}
                                    />
                                </div>
                            ) : null}
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>调试 · 积木逐块高亮</span>
                                    <span className={styles.fwPerfHint}>点亮当前正在执行的积木（配合慢放观察）</span>
                                </span>
                                <input
                                    checked={Boolean(state.stepHighlight)}
                                    className={styles.fwPerfCheck}
                                    type="checkbox"
                                    onChange={event => update({stepHighlight: event.target.checked})}
                                />
                            </div>
                        </div>
                        <div className={styles.fwPerfFooter}>
                            <button className={styles.toolBtnPrimary} type="button" onClick={applyFastMode}>
                                一键性能模式
                            </button>
                            <span className={styles.fwPerfHint}>60 FPS · 关插值 · 关阴影 · 1x</span>
                        </div>
                    </React.Fragment>
                ) : null}
                {tab === 'monitor' ? (
                    <React.Fragment>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>帧与耗时</div>
                            <StatRow
                                label="实际帧率"
                                hint={monitor.running ? '有脚本在运行' : '当前没有脚本在运行'}
                                value={`${Math.round(monitor.fps)} FPS`}
                            />
                            <StatRow
                                label="帧间隔"
                                hint="相邻两帧的真实间隔"
                                value={formatMs(monitor.frameMs, 1)}
                            />
                            <StatRow
                                label="物理耗时"
                                hint={`固定步长 ${monitor.fixedStepMs.toFixed(1)} ms，本帧跑了 ${monitor.physicsSteps} 步`}
                                value={formatMs(monitor.physicsMs)}
                            />
                            <StatRow
                                label="渲染耗时"
                                hint="3D 场景一帧的提交耗时"
                                value={formatMs(monitor.renderMs)}
                            />
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>渲染统计</div>
                            <StatRow label="绘制调用" hint="draw calls" value={String(monitor.drawCalls)} />
                            <StatRow label="三角形" hint="本帧提交的三角形数" value={String(monitor.triangles)} />
                            <StatRow label="几何体" hint="显存中的几何体数量" value={String(monitor.geometries)} />
                            <StatRow label="纹理" hint="显存中的贴图数量" value={String(monitor.textures)} />
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>场景对象</div>
                            <StatRow label="3D 角色" hint="当前舞台上的 3D 目标" value={String(monitor.objects3D)} />
                            <StatRow label="点光源" hint="上限 8 个" value={String(monitor.lights)} />
                            <StatRow label="粒子" hint="存活中的粒子" value={String(monitor.particles)} />
                            <StatRow label="物理体" hint="开启碰撞或物理的目标" value={String(monitor.physicsBodies)} />
                            <StatRow label="角色" hint={`含 ${monitor.clones} 个克隆体`} value={String(monitor.sprites)} />
                            <StatRow label="运行中的脚本" hint="当前线程数" value={String(monitor.threads)} />
                        </div>
                        <div className={styles.fwPerfFooter}>
                            <span className={styles.fwPerfHint}>
                                读数每 0.25 秒刷新一次；点开本页时才开始计时，关闭后不再采样
                            </span>
                        </div>
                    </React.Fragment>
                ) : null}
                {tab === 'editor' ? (
                    <React.Fragment>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>舞台读数</div>
                            {['hudFps', 'hudClones', 'hudMouse'].map(key => (
                                <Toggle
                                    hint="叠在舞台左上角，随时能关"
                                    key={key}
                                    label={SETTING_LABELS[key]}
                                    value={conf[key]}
                                    onChange={() => toggleSetting(key)}
                                />
                            ))}
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>操作习惯</div>
                            <Toggle
                                hint="避免误删角色或节点"
                                label={SETTING_LABELS.confirmDelete}
                                value={conf.confirmDelete}
                                onChange={() => toggleSetting('confirmDelete')}
                            />
                            <Toggle
                                hint="右键菜单里保存机器码后直接跳到新版本"
                                label={SETTING_LABELS.autoSwitchVersion}
                                value={conf.autoSwitchVersion}
                                onChange={() => toggleSetting('autoSwitchVersion')}
                            />
                            <Toggle
                                hint="浅色 / 深色随操作系统的外观设置自动切换；顶栏 ☀/🌙 按钮点击后会改回手动"
                                label={SETTING_LABELS.followSystemTheme}
                                value={conf.followSystemTheme}
                                onChange={() => toggleSetting('followSystemTheme')}
                            />
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>舞台尺寸</div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>当前舞台</span>
                                    <span className={styles.fwPerfHint}>标准尺寸 480 × 360，4:3</span>
                                </span>
                                <span className={styles.fwPerfValue}>
                                    {Math.round(state.stageWidth)} × {Math.round(state.stageHeight)}
                                </span>
                            </div>
                        </div>
                        <div className={styles.fwPerfFooter}>
                            <button className={styles.toolBtn} type="button" onClick={resetSettings}>
                                恢复默认偏好
                            </button>
                        </div>
                    </React.Fragment>
                ) : null}
                {tab === 'restore' ? (
                    <RestorePanelSection vm={vm} />
                ) : null}
                {tab === 'lab' ? (
                    <React.Fragment>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>舞台录像</div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>
                                        {record.on ? `正在录制 ${record.seconds}s` : '录下舞台画面，导出 webm'}
                                    </span>
                                    <span className={styles.fwPerfHint}>不加声音，只录舞台画布</span>
                                </span>
                                <span className={styles.fwPerfInline}>
                                    <button
                                        className={record.on ? styles.toolBtnDanger : styles.toolBtnPrimary}
                                        type="button"
                                        onClick={record.on ? stopRec : startRec}
                                    >{record.on ? '停止' : '开始录制'}</button>
                                </span>
                            </div>
                            {record.last ? (
                                <div className={styles.fwPerfRow}>
                                    <span className={styles.fwPerfText}>
                                        <span className={styles.fwPerfLabel}>上一条录像</span>
                                        <span className={styles.fwPerfHint}>
                                            {record.last.seconds}s · {formatSize(record.last.size)}
                                        </span>
                                    </span>
                                    <button className={styles.toolBtn} type="button" onClick={downloadRec}>下载</button>
                                </div>
                            ) : null}
                            {record.error ? <div className={styles.fwPerfError}>{record.error}</div> : null}
                        </div>
                        <div className={styles.fwPerfSection}>
                            <div className={styles.fwPerfSectionTitle}>实测读数</div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>当前帧率</span>
                                    <span className={styles.fwPerfHint}>设置值与实际运行的差别</span>
                                </span>
                                <span className={styles.fwPerfValue}>{state.framerate} FPS</span>
                            </div>
                            <div className={styles.fwPerfRow}>
                                <span className={styles.fwPerfText}>
                                    <span className={styles.fwPerfLabel}>克隆体上限</span>
                                </span>
                                <span className={styles.fwPerfValue}>
                                    {state.infiniteClones ? '不限' : '300'}
                                </span>
                            </div>
                        </div>
                    </React.Fragment>
                ) : null}
            </div>
        </div>
    );
};

PerformancePanel.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    onClose: PropTypes.func.isRequired
};

export default PerformancePanel;
