import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import {
    ANIMATION_PROPERTIES,
    ANIMATION_PROPERTY_LABELS,
    TWEEN_EASINGS,
    api,
    applyAnimationPose,
    capturePose,
    createAnimationClip,
    getAnimations,
    is3DTarget,
    notify,
    removeAnimationClip,
    removeAnimationKeyframe,
    sampleAnimationClip,
    setAnimationKeyframe,
    updateAnimationClip
} from '../engine.js';
import {parseGLTFAnimations} from '../modeler/gltf-anim.js';
import styles from './shell.css';

const EASING_OPTIONS = [
    ['linear', '匀速'],
    ['easeInQuad', '缓入（二次）'],
    ['easeOutQuad', '缓出（二次）'],
    ['easeInOutQuad', '缓入缓出（二次）'],
    ['easeInCubic', '缓入（三次）'],
    ['easeOutCubic', '缓出（三次）'],
    ['easeInOutCubic', '缓入缓出（三次）'],
    ['easeInQuart', '缓入（四次）'],
    ['easeOutQuart', '缓出（四次）'],
    ['easeInOutSine', '正弦缓入缓出'],
    ['easeOutBack', '回弹'],
    ['easeOutBounce', '弹跳'],
    ['easeOutElastic', '弹性']
].filter(item => Object.prototype.hasOwnProperty.call(TWEEN_EASINGS, item[0]));

const getTargetName = target => (
    target && typeof target.getName === 'function' ? target.getName() :
        ((target && target.sprite && target.sprite.name) || '3D 角色')
);

const uniqueClipName = (existingNames, base) => {
    const used = new Set(existingNames);
    const candidate = String(base || '').trim().slice(0, 40) || 'glTF 动画';
    if (!used.has(candidate)) return candidate;
    for (let n = 2; n < 1000; n++) {
        const suffix = ` (${n})`;
        const next = `${candidate.slice(0, 40 - suffix.length)}${suffix}`;
        if (!used.has(next)) return next;
    }
    return candidate;
};

const round3 = value => Math.round((Number(value) || 0) * 1000) / 1000;

const formatNumber = value => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    return String(Math.round(n * 1000) / 1000);
};

/** 带回车 / 失焦提交的输入框：避免受控输入在播放刷新时打断用户输入 */
const DraftInput = props => {
    const {value, onCommit, className, type, min, max, step, title} = props;
    const [draft, setDraft] = React.useState(String(value));

    React.useEffect(() => {
        setDraft(String(value));
    }, [value]);

    const commit = () => {
        if (draft === String(value)) return;
        onCommit(draft);
    };

    return (
        <input
            className={className}
            max={max}
            min={min}
            step={step}
            title={title}
            type={type}
            value={draft}
            onBlur={commit}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
                if (event.key === 'Enter') {
                    event.currentTarget.blur();
                } else if (event.key === 'Escape') {
                    setDraft(String(value));
                    event.currentTarget.blur();
                }
            }}
        />
    );
};

DraftInput.propTypes = {
    className: PropTypes.string,
    max: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    min: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    onCommit: PropTypes.func.isRequired,
    step: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    title: PropTypes.string,
    type: PropTypes.string,
    value: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
};

DraftInput.defaultProps = {
    className: '',
    type: 'text'
};

/**
 * 3D 关键帧动画时间轴。
 * 数据保存在 target.sprite.fw3d.animations，随项目 sb3 一起读写；
 * 运行时由 engine.stepAnimations 驱动，积木「3D 播放动画 [名称]」触发。
 */
const AnimationTimeline = props => {
    const {vm, targetId} = props;
    const [, forceUpdate] = React.useReducer(n => n + 1, 0);
    const [pickedTargetId, setPickedTargetId] = React.useState('');
    const [clipId, setClipId] = React.useState('');
    const [time, setTime] = React.useState(0);
    const [playing, setPlaying] = React.useState(false);
    const [selectedKey, setSelectedKey] = React.useState(null);
    const [confirmDelete, setConfirmDelete] = React.useState('');
    const [notice, setNotice] = React.useState(null);
    const [importing, setImporting] = React.useState(false);
    const playingRef = React.useRef(false);
    const dragRef = React.useRef(false);
    const targetRef = React.useRef(null);
    const fileInputRef = React.useRef(null);
    const noticeTimerRef = React.useRef(0);

    const allTargets = vm && vm.runtime && Array.isArray(vm.runtime.targets) ? vm.runtime.targets : [];
    const targets3D = allTargets.filter(target => target && !target.isStage && is3DTarget(target));
    const wantedId = pickedTargetId || targetId || '';
    const target = targets3D.find(item => item.id === wantedId) ||
        targets3D.find(item => item.id === targetId) ||
        targets3D[0] ||
        null;
    const targetKey = target ? target.id : '';
    const clips = target ? getAnimations(target) : [];
    const clip = clips.find(item => item.id === clipId) || clips[0] || null;
    const clipKey = clip ? clip.id : '';
    const duration = clip ? Math.max(0.001, clip.duration) : 1;
    const ratio = Math.max(0, Math.min(1, time / duration));
    const clipDurationRef = React.useRef(duration);
    clipDurationRef.current = duration;

    const commit = React.useCallback(() => {
        notify(vm, {projectChanged: true});
        forceUpdate();
    }, [vm]);

    const showNotice = React.useCallback((text, isError) => {
        setNotice({text, isError: Boolean(isError)});
        if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = window.setTimeout(() => {
            noticeTimerRef.current = 0;
            setNotice(null);
        }, 6000);
    }, []);

    const stopPreview = React.useCallback(() => {
        const active = targetRef.current;
        if (active && active.fwAnim) {
            api.stopAnimation(vm, active);
        }
        playingRef.current = false;
        setPlaying(false);
    }, [vm]);

    // 外壳把选中角色同步成 targetId 后，清掉组件内部的临时选择
    React.useEffect(() => {
        setPickedTargetId('');
    }, [targetId]);

    // 切换角色 / 切换动画片段：停止预览、播放头归零
    React.useEffect(() => {
        const previous = targetRef.current;
        if (previous && previous !== target && previous.fwAnim) {
            api.stopAnimation(vm, previous);
        }
        targetRef.current = target || null;
        playingRef.current = false;
        setPlaying(false);
        setTime(0);
        setSelectedKey(null);
        setConfirmDelete('');
    }, [targetKey, clipKey, target, vm]);

    // 卸载时只停掉由时间轴发起的预览，不影响积木播放中的动画
    React.useEffect(() => () => {
        const active = targetRef.current;
        if (playingRef.current && active && active.fwAnim) {
            api.stopAnimation(vm, active);
        }
        if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    }, [vm]);

    // 预览播放中每 50ms 同步播放头，播完自动收尾
    const clipLoop = Boolean(clip && clip.loop);
    React.useEffect(() => {
        if (!playing) return undefined;
        const timer = window.setInterval(() => {
            const active = targetRef.current;
            if (!active || !active.fwAnim) {
                if (!clipLoop) setTime(clipDurationRef.current);
                playingRef.current = false;
                setPlaying(false);
                return;
            }
            const elapsed = api.getAnimationTime(active);
            const total = clipDurationRef.current;
            setTime(clipLoop ? elapsed % total : Math.min(elapsed, total));
        }, 50);
        return () => window.clearInterval(timer);
    }, [playing, clipLoop]);

    const seekTo = nextTime => {
        if (!target || !clip) return;
        if (playingRef.current || target.fwAnim) {
            api.stopAnimation(vm, target);
            playingRef.current = false;
            setPlaying(false);
        }
        const t = Math.max(0, Math.min(clip.duration, nextTime));
        setTime(t);
        applyAnimationPose(target, sampleAnimationClip(clip, t));
        notify(vm);
    };

    const startPreview = () => {
        if (!target || !clip) return;
        setSelectedKey(null);
        const ok = api.playAnimation(vm, target, clip.id);
        if (!ok) return;
        playingRef.current = true;
        setPlaying(true);
        setTime(0);
    };

    const handleCreateClip = () => {
        if (!target) return;
        const created = createAnimationClip(target);
        if (!created) return;
        setClipId(created.id);
        setTime(0);
        setSelectedKey(null);
        commit();
    };

    const handleImportFile = async event => {
        const input = event.target;
        const file = input.files && input.files[0];
        input.value = '';
        if (!file || !target) return;
        const activeTarget = target;
        setImporting(true);
        try {
            const buffer = await file.arrayBuffer();
            const result = await parseGLTFAnimations(buffer);
            const allClips = [
                ...(result.clips || []),
                ...(result.skeletalClips || [])
            ];
            if (!allClips.length) {
                const detail = result.skipped.length ? `（${result.skipped[0].reason}）` : '';
                showNotice(`${file.name} 里没有可导入的动画${detail}`, true);
                return;
            }
            let lastId = '';
            allClips.forEach((data, index) => {
                const existing = getAnimations(activeTarget).map(item => item.name);
                const name = uniqueClipName(existing, data.name || `glTF 动画 ${index + 1}`);
                const created = createAnimationClip(activeTarget, name);
                if (!created) return;
                updateAnimationClip(activeTarget, created.id, {
                    duration: data.duration,
                    loop: data.loop,
                    skeletal: data.skeletal === true,
                    tracks: data.tracks || {}
                });
                lastId = created.id;
            });
            if (lastId) {
                setClipId(lastId);
                setTime(0);
                setSelectedKey(null);
                commit();
            }
            const skeletalCount = (result.skeletalClips || []).length;
            const skipText = result.skipped.length ?
                `，跳过 ${result.skipped.length} 段（${result.skipped[0].reason}）` : '';
            const skeletalText = skeletalCount ? `（含 ${skeletalCount} 段骨骼动画）` : '';
            showNotice(
                `已从 ${file.name} 导入 ${allClips.length} 段动画${skeletalText}${skipText}`,
                false
            );
        } catch (error) {
            showNotice(`导入失败：${(error && error.message) || error}`, true);
        } finally {
            setImporting(false);
        }
    };

    const patchClip = patch => {
        if (!target || !clip) return;
        updateAnimationClip(target, clip.id, patch);
        commit();
    };

    const handleDurationCommit = raw => {
        const next = Number(raw);
        if (!Number.isFinite(next)) return;
        const clamped = Math.max(0.1, Math.min(600, next));
        patchClip({duration: clamped});
        setTime(prev => Math.min(prev, clamped));
        if (selectedKey && selectedKey.t > clamped) setSelectedKey(null);
    };

    const handleDeleteClip = () => {
        if (!target || !clip) return;
        if (confirmDelete !== clip.id) {
            setConfirmDelete(clip.id);
            window.setTimeout(() => {
                setConfirmDelete(current => (current === clip.id ? '' : current));
            }, 3000);
            return;
        }
        if (playingRef.current || target.fwAnim) stopPreview();
        removeAnimationClip(target, clip.id);
        setConfirmDelete('');
        setClipId('');
        setSelectedKey(null);
        setTime(0);
        commit();
    };

    const recordKey = prop => {
        if (!target || !clip) return;
        if (playingRef.current) stopPreview();
        const pose = capturePose(target);
        if (!pose) return;
        const t = round3(Math.max(0, Math.min(clip.duration, time)));
        setAnimationKeyframe(target, clip.id, prop, t, pose[prop]);
        setSelectedKey({prop, t});
        commit();
    };

    const recordAllKeys = () => {
        if (!target || !clip) return;
        if (playingRef.current) stopPreview();
        const pose = capturePose(target);
        if (!pose) return;
        const t = round3(Math.max(0, Math.min(clip.duration, time)));
        ANIMATION_PROPERTIES.forEach(prop => {
            setAnimationKeyframe(target, clip.id, prop, t, pose[prop]);
        });
        setSelectedKey(null);
        commit();
    };

    const selectedTrack = selectedKey && clip ? (clip.tracks[selectedKey.prop] || []) : [];
    const liveKey = selectedKey ?
        (selectedTrack.find(key => Math.abs(key.t - selectedKey.t) < 0.001) || null) :
        null;

    const deleteSelectedKey = () => {
        if (!target || !clip || !selectedKey || !liveKey) return;
        removeAnimationKeyframe(target, clip.id, selectedKey.prop, liveKey.t);
        setSelectedKey(null);
        commit();
    };

    const updateKey = (nextTime, nextValue, nextEasing) => {
        if (!target || !clip || !selectedKey || !liveKey) return;
        const t = round3(Math.max(0, Math.min(clip.duration, nextTime)));
        const easing = nextEasing || liveKey.easing;
        const moved = Math.abs(t - liveKey.t) >= 0.0005;
        if (moved) removeAnimationKeyframe(target, clip.id, selectedKey.prop, liveKey.t);
        const updated = setAnimationKeyframe(target, clip.id, selectedKey.prop, t, nextValue, easing);
        setSelectedKey({prop: selectedKey.prop, t});
        if (moved) {
            setTime(t);
            if (updated) applyAnimationPose(target, sampleAnimationClip(updated, t));
        }
        commit();
    };

    const ratioFromEvent = (event, element) => {
        const rect = element.getBoundingClientRect();
        if (!rect || rect.width <= 0) return 0;
        return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    };

    const handleScrubDown = event => {
        if (!clip) return;
        if (typeof event.button === 'number' && event.button !== 0) return;
        const element = event.currentTarget;
        if (typeof element.setPointerCapture === 'function') {
            try {
                element.setPointerCapture(event.pointerId);
            } catch (e) {
                // ignore
            }
        }
        dragRef.current = true;
        seekTo(ratioFromEvent(event, element) * clip.duration);
    };

    const handleScrubMove = event => {
        if (!dragRef.current || !clip) return;
        seekTo(ratioFromEvent(event, event.currentTarget) * clip.duration);
    };

    const handleScrubUp = event => {
        dragRef.current = false;
        const element = event.currentTarget;
        if (typeof element.releasePointerCapture === 'function') {
            try {
                element.releasePointerCapture(event.pointerId);
            } catch (e) {
                // ignore
            }
        }
    };

    const handleTargetChange = event => {
        const nextId = event.target.value;
        setPickedTargetId(nextId);
        if (vm && typeof vm.setEditingTarget === 'function') {
            vm.setEditingTarget(nextId);
            if (typeof vm.emitTargetsUpdate === 'function') vm.emitTargetsUpdate();
        }
    };

    if (!targets3D.length) {
        return (
            <div className={styles.animRoot}>
                <div className={styles.animEmpty}>
                    <div className={styles.animEmptyTitle}>还没有 3D 角色</div>
                    <div className={styles.animEmptyText}>
                        先切到「3D」页新建一个 3D 角色，或从左侧场景树选择一个 3D 角色，再回来做关键帧动画。
                    </div>
                </div>
            </div>
        );
    }

    const tickStep = duration <= 2 ? 0.25 : duration <= 6 ? 0.5 : duration <= 15 ? 1 :
        Math.max(1, Math.ceil(duration / 12));
    const ticks = [];
    for (let t = 0; t <= duration + 1e-6 && ticks.length < 64; t += tickStep) {
        ticks.push(round3(t));
    }

    return (
        <div className={styles.animRoot}>
            <div className={styles.animHead}>
                <div className={styles.animTitleRow}>
                    <span className={styles.animTitle}>动画时间轴</span>
                    <span className={styles.animSub}>
                        关键帧随项目保存；运行时用积木「3D 播放动画 [名称]」触发
                    </span>
                    {notice ? (
                        <span
                            className={classNames(styles.animNotice, notice.isError && styles.animNoticeError)}
                            data-anim-notice={notice.isError ? 'error' : 'ok'}
                        >
                            {notice.text}
                        </span>
                    ) : null}
                </div>
                <div className={styles.animControls}>
                    <label className={styles.animField}>
                        <span>3D 角色</span>
                        <select
                            className={styles.animSelect}
                            value={target ? target.id : ''}
                            onChange={handleTargetChange}
                        >
                            {targets3D.map(item => (
                                <option key={item.id} value={item.id}>{getTargetName(item)}</option>
                            ))}
                        </select>
                    </label>
                    <label className={styles.animField}>
                        <span>动画</span>
                        <select
                            className={styles.animSelect}
                            value={clip ? clip.id : ''}
                            onChange={event => setClipId(event.target.value)}
                        >
                            {clips.length ? clips.map(item => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            )) : <option value="">（还没有动画）</option>}
                        </select>
                    </label>
                    <button
                        className={styles.animBtn}
                        title="新建一段关键帧动画"
                        type="button"
                        onClick={handleCreateClip}
                    >＋ 新建动画</button>
                    <input
                        ref={fileInputRef}
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        className={styles.animFileInput}
                        data-anim-file="1"
                        type="file"
                        onChange={handleImportFile}
                    />
                    <button
                        className={styles.animBtn}
                        disabled={importing}
                        title="从 .glb / .gltf 文件导入动画（取主节点的位置 / 旋转 / 缩放轨道）"
                        type="button"
                        onClick={() => {
                            if (fileInputRef.current) fileInputRef.current.click();
                        }}
                    >{importing ? '导入中…' : '导入 glTF 动画'}</button>
                    {clip ? (
                        <React.Fragment>
                            <label className={styles.animField}>
                                <span>名称</span>
                                <DraftInput
                                    className={styles.animInput}
                                    title="动画名称，积木「3D 播放动画」按这个名字播放"
                                    value={clip.name}
                                    onCommit={raw => {
                                        const name = String(raw).trim().slice(0, 40);
                                        if (name) patchClip({name});
                                    }}
                                />
                            </label>
                            <label className={styles.animField}>
                                <span>时长 (秒)</span>
                                <DraftInput
                                    className={styles.animNum}
                                    max={600}
                                    min={0.1}
                                    step={0.1}
                                    title="动画总时长"
                                    type="number"
                                    value={formatNumber(clip.duration)}
                                    onCommit={handleDurationCommit}
                                />
                            </label>
                            <label className={styles.animCheck} title="循环播放（关闭则播一次停在末帧）">
                                <input
                                    checked={clip.loop}
                                    type="checkbox"
                                    onChange={event => patchClip({loop: event.target.checked})}
                                />
                                <span>循环</span>
                            </label>
                            <button
                                className={classNames(styles.animBtn, styles.animBtnDanger)}
                                title="删除当前动画片段"
                                type="button"
                                onClick={handleDeleteClip}
                            >{confirmDelete === clip.id ? '再点一次确认删除' : '删除动画'}</button>
                        </React.Fragment>
                    ) : null}
                </div>
            </div>

            {clip ? (
                <React.Fragment>
                    <div className={styles.animTransport}>
                        <button
                            className={classNames(styles.animBtn, styles.animBtnPrimary)}
                            title="在编辑器里预览播放这段动画"
                            type="button"
                            onClick={startPreview}
                        >▶ 播放预览</button>
                        <button
                            className={styles.animBtn}
                            disabled={!playing && !(target && target.fwAnim)}
                            title="停止预览"
                            type="button"
                            onClick={stopPreview}
                        >■ 停止</button>
                        {clip.skeletal ? null : (
                            <button
                                className={styles.animBtn}
                                title="把当前 3D 角色的姿态记为关键帧（位置 / 旋转 / 缩放共 7 项）"
                                type="button"
                                onClick={recordAllKeys}
                            >◆ 记录当前姿态</button>
                        )}
                        <span
                            className={styles.animTimeReadout}
                            data-playing={playing ? '1' : '0'}
                            data-time={time.toFixed(2)}
                        >
                            {time.toFixed(2)} / {clip.duration.toFixed(2)} 秒
                        </span>
                        <span className={styles.animHint}>
                            在轨道上点击或拖动定位播放头；点属性右侧 ◆ 只记录该项
                        </span>
                    </div>

                    <div className={styles.animBody}>
                        <div className={styles.animRow}>
                            <div className={styles.animLabelCol}>
                                <span className={styles.animColTitle}>属性 / 时间</span>
                            </div>
                            <div
                                className={classNames(styles.animTrackArea, styles.animRulerTrack)}
                                onPointerCancel={handleScrubUp}
                                onPointerDown={handleScrubDown}
                                onPointerMove={handleScrubMove}
                                onPointerUp={handleScrubUp}
                            >
                                {ticks.map(tick => (
                                    <span
                                        className={styles.animTick}
                                        key={tick}
                                        style={{left: `${Math.min(100, (tick / duration) * 100)}%`}}
                                    >{tick.toFixed(tickStep < 1 ? 2 : 0)}s</span>
                                ))}
                                <span
                                    className={classNames(styles.animPlayhead, styles.animPlayheadRuler)}
                                    style={{left: `${ratio * 100}%`}}
                                />
                            </div>
                        </div>
                        {clip.skeletal ? (
                            <div className={styles.animSkeletalHint} data-anim-skeletal="1">
                                骨骼动画片段：由导入的 glTF 骨架（SkinnedMesh + AnimationMixer）驱动，
                                不支持手动打帧。可修改名称 / 时长 / 循环；拖动播放头与播放预览可用。
                                运行时用「3D 播放动画 [名称]」触发。
                            </div>
                        ) : ANIMATION_PROPERTIES.map(prop => {
                            const keys = clip.tracks[prop] || [];
                            const label = ANIMATION_PROPERTY_LABELS[prop];
                            const rowActive = selectedKey && selectedKey.prop === prop;
                            return (
                                <div
                                    className={classNames(styles.animRow, rowActive && styles.animRowActive)}
                                    key={prop}
                                >
                                    <div className={styles.animLabelCol}>
                                        <span className={styles.animPropName}>{label}</span>
                                        <span className={styles.animKeyCount}>
                                            {keys.length ? `${keys.length} 帧` : '—'}
                                        </span>
                                        <button
                                            className={styles.animRecBtn}
                                            title={`在 ${time.toFixed(2)}s 记录「${label}」的当前值`}
                                            type="button"
                                            onClick={() => recordKey(prop)}
                                        >◆</button>
                                    </div>
                                    <div
                                        className={styles.animTrackArea}
                                        onPointerCancel={handleScrubUp}
                                        onPointerDown={handleScrubDown}
                                        onPointerMove={handleScrubMove}
                                        onPointerUp={handleScrubUp}
                                    >
                                        {keys.map(key => {
                                            const selected = Boolean(selectedKey) &&
                                                selectedKey.prop === prop &&
                                                Math.abs(key.t - selectedKey.t) < 0.001;
                                            return (
                                                <button
                                                    className={classNames(
                                                        styles.animKey,
                                                        selected && styles.animKeySelected
                                                    )}
                                                    key={`${prop}_${key.t}`}
                                                    style={{left: `${Math.min(100, (key.t / duration) * 100)}%`}}
                                                    title={`${label} @ ${key.t.toFixed(2)}s = ${formatNumber(key.v)}`}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedKey({prop, t: key.t});
                                                        seekTo(key.t);
                                                    }}
                                                    onPointerDown={event => event.stopPropagation()}
                                                >◆</button>
                                            );
                                        })}
                                        <span
                                            className={styles.animPlayhead}
                                            style={{left: `${ratio * 100}%`}}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {liveKey ? (
                        <div className={styles.animKeyEditor}>
                            <span className={styles.animKeyEditorTitle}>
                                关键帧：{ANIMATION_PROPERTY_LABELS[selectedKey.prop]}
                            </span>
                            <label className={styles.animField}>
                                <span>时间 (秒)</span>
                                <DraftInput
                                    className={styles.animNum}
                                    max={clip.duration}
                                    min={0}
                                    step={0.05}
                                    type="number"
                                    value={formatNumber(liveKey.t)}
                                    onCommit={raw => {
                                        const n = Number(raw);
                                        if (Number.isFinite(n)) updateKey(n, liveKey.v, liveKey.easing);
                                    }}
                                />
                            </label>
                            <label className={styles.animField}>
                                <span>数值</span>
                                <DraftInput
                                    className={styles.animNum}
                                    step={0.1}
                                    type="number"
                                    value={formatNumber(liveKey.v)}
                                    onCommit={raw => {
                                        const n = Number(raw);
                                        if (Number.isFinite(n)) updateKey(liveKey.t, n, liveKey.easing);
                                    }}
                                />
                            </label>
                            <label className={styles.animField}>
                                <span>缓动</span>
                                <select
                                    className={styles.animSelect}
                                    value={liveKey.easing}
                                    onChange={event => updateKey(liveKey.t, liveKey.v, event.target.value)}
                                >
                                    {EASING_OPTIONS.map(item => (
                                        <option key={item[0]} value={item[0]}>{item[1]}</option>
                                    ))}
                                </select>
                            </label>
                            <button
                                className={classNames(styles.animBtn, styles.animBtnDanger)}
                                title="删除选中的关键帧"
                                type="button"
                                onClick={deleteSelectedKey}
                            >删除关键帧</button>
                        </div>
                    ) : null}
                </React.Fragment>
            ) : (
                <div className={styles.animEmpty}>
                    <div className={styles.animEmptyTitle}>这个 3D 角色还没有动画</div>
                    <div className={styles.animEmptyText}>
                        点右上角「＋ 新建动画」，然后移动 / 旋转 / 缩放角色，在时间轴上点「◆ 记录当前姿态」生成关键帧。
                    </div>
                    <button
                        className={classNames(styles.animBtn, styles.animBtnPrimary)}
                        type="button"
                        onClick={handleCreateClip}
                    >＋ 新建动画</button>
                </div>
            )}
        </div>
    );
};

AnimationTimeline.propTypes = {
    targetId: PropTypes.string,
    vm: PropTypes.instanceOf(VM).isRequired
};

AnimationTimeline.defaultProps = {
    targetId: ''
};

export default AnimationTimeline;
