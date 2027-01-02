/**
 * 积木右上角的 F / Z 小按钮：
 *   F —— 打开 Sonar 风格的单块解释（本地解释立刻显示，配置 API 后自动补充 AI 解释）
 *   Z —— 打开 Ztodo 单块转码检查（dofloor / GFL / GDScript / pygame / Unreal / JS / Lua）
 * 按钮直接挂进每块积木的 SVG 组里，跟着积木拖动、缩放，不依赖额外的定位浮层。
 */
import React from 'react';
import ReactDOM from 'react-dom';
import {inspectBlock} from './sonar/dofloor.js';
import {explainBlock} from './block-docs.js';
import {blockSnippets} from './ztodo/block-snippets.js';
import {chat, isConfigured, loadConfig} from './sonar/sonar-api.js';
import {getSetting, subscribeSettings} from './shell/settings.js';
import styles from './block-assistant.css';

const SVG_NS = 'http://www.w3.org/2000/svg';

const cleanAiText = raw => {
    let text = String(raw || '').replace(/\r\n/g, '\n').trim();
    // 模型偶尔还是带一句空确认，去掉开头这一行，保留后面的真正内容
    text = text.replace(/^(?:好的[，,]?\s*)?已收到[^\n。！!]*[。！!]?\s*\n+/, '').trim();
    // 去掉可能混进来的调试行
    text = text.split('\n').filter(line => !(/当前模型名是/.test(line) && /max_tokens/.test(line))).join('\n').trim();
    return text || String(raw || '').trim();
};

const calcPanelPos = anchor => {
    const width = 400;
    const height = 520;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const ax = anchor && Number.isFinite(anchor.right) ? anchor.right : (vw / 2);
    const ay = anchor && Number.isFinite(anchor.top) ? anchor.top : (vh / 2);
    const leftEdge = anchor && Number.isFinite(anchor.left) ? anchor.left : ax;
    let left = ax + 10;
    if (left + width > vw - 12) left = leftEdge - width - 10;
    if (left < 12) left = Math.max(12, vw - width - 12);
    let top = ay - 24;
    if (top + height > vh - 12) top = vh - height - 12;
    if (top < 12) top = 12;
    return {left: Math.round(left), top: Math.round(top)};
};

const copyToClipboard = text => {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    } catch (e) {
        // 落到下面的兜底方案
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch (e) {
        ok = false;
    }
    document.body.removeChild(area);
    return ok ? Promise.resolve() : Promise.reject(new Error('复制失败'));
};

const buildAiPrompt = info => {
    const ins = info.inspection;
    const local = info.local || {};
    return [
        {
            role: 'system',
            content: '你是 Sonar，FloorWarp（Scratch 3 桌面改版）内置的 AI 编程助手。用户点击了一块积木的 F 按钮，请你用简洁自然的中文解释这一块积木。规则：直接讲这块积木的作用、各个输入/下拉项的含义和典型用法，必要时给一句小提示；不要输出“已收到”、模型名称、max_tokens、temperature 等任何调试信息；控制在 150 字以内。'
        },
        {
            role: 'user',
            content: [
                `角色：${ins ? ins.targetName : '未知'}`,
                `积木 opcode：${ins ? ins.opcode : (info.opcode || '未知')}`,
                `dofloor 写法：\n${ins ? ins.text : (info.fallbackText || '（无法读取）')}`,
                local.title ? `本地说明：${local.title}——${local.summary || ''}` : ''
            ].filter(Boolean).join('\n')
        }
    ];
};

const BlockPanel = ({info, anchor, initialMode, onClose}) => {
    const [mode, setMode] = React.useState(initialMode === 'z' ? 'z' : 'explain');
    const [pos, setPos] = React.useState(() => calcPanelPos(anchor));
    const [ai, setAi] = React.useState({status: 'idle', text: '', error: ''});
    const [nonce, setNonce] = React.useState(0);
    const [lang, setLang] = React.useState('gdscript');
    const [copied, setCopied] = React.useState(false);
    const panelRef = React.useRef(null);
    const anchorRef = React.useRef(anchor);

    React.useEffect(() => {
        const onResize = () => setPos(calcPanelPos(anchorRef.current));
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    React.useEffect(() => {
        const onDown = e => {
            if (panelRef.current && !panelRef.current.contains(e.target)) onClose();
        };
        const onKey = e => {
            if (e.key === 'Escape') onClose();
        };
        const timer = setTimeout(() => {
            document.addEventListener('mousedown', onDown, true);
            document.addEventListener('keydown', onKey);
        }, 0);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', onDown, true);
            document.removeEventListener('keydown', onKey);
        };
    }, [onClose]);

    React.useEffect(() => {
        if (mode !== 'explain') return undefined;
        const ins = info.inspection;
        let cancelled = false;
        if (!ins) {
            setAi({status: 'no-source', text: '', error: ''});
            return undefined;
        }
        const config = loadConfig();
        if (!isConfigured(config)) {
            setAi({status: 'unconfigured', text: '', error: ''});
            return undefined;
        }
        setAi({status: 'loading', text: '', error: ''});
        chat(config, buildAiPrompt(info)).then(res => {
            if (cancelled) return;
            if (res && res.ok) {
                setAi({status: 'done', text: cleanAiText(res.content), error: ''});
            } else {
                setAi({status: 'error', text: '', error: (res && res.error) || '请求失败'});
            }
        });
        return () => {
            cancelled = true;
        };
    }, [mode, info, nonce]);

    const snippets = React.useMemo(() => blockSnippets(info.inspection), [info.inspection]);
    React.useEffect(() => {
        if (!snippets.length) return;
        if (!snippets.some(item => item.id === lang)) setLang(snippets[0].id);
    }, [snippets, lang]);

    const selectedLang = snippets.find(item => item.id === lang) || snippets[0];
    const ins = info.inspection;
    const local = info.local || {};
    const isZ = mode === 'z';

    const openSetup = () => {
        onClose();
        window.dispatchEvent(new CustomEvent('fw:open-sonar-setup'));
    };

    const handleCopy = () => {
        if (!selectedLang) return;
        copyToClipboard(selectedLang.code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        }).catch(() => setCopied(false));
    };

    return (
        <div
            className={styles.panel}
            style={{left: pos.left, top: pos.top}}
            ref={panelRef}
            onMouseDown={e => e.stopPropagation()}
            onClick={e => e.stopPropagation()}
        >
            <div className={styles.header}>
                <div className={`${styles.headerBadge} ${isZ ? styles.headerBadgeZ : ''}`}>{isZ ? 'Z' : 'F'}</div>
                <div className={styles.headerText}>
                    <div className={styles.headerTitle}>{isZ ? 'Ztodo · 单块转码检查' : 'Sonar · 单块解释'}</div>
                    <div className={styles.headerSub}>
                        {ins ? `${ins.targetName} · ${ins.opcode}` : (info.opcode || '未找到积木源码')}
                    </div>
                </div>
                <button className={styles.closeBtn} type="button" title="关闭" onClick={onClose}>×</button>
            </div>
            <div className={styles.tabs}>
                <button
                    className={`${styles.tabBtn} ${!isZ ? styles.tabBtnActive : ''}`}
                    type="button"
                    onClick={() => setMode('explain')}
                >
                    <span className={styles.tabDotF}>F</span> Sonar 解释
                </button>
                <button
                    className={`${styles.tabBtn} ${isZ ? styles.tabBtnActive : ''}`}
                    type="button"
                    onClick={() => setMode('z')}
                >
                    <span className={styles.tabDotZ}>Z</span> Ztodo 转码检查
                </button>
            </div>
            <div className={styles.body}>
                {ins ? (
                    <pre className={styles.blockQuote}>{ins.text}</pre>
                ) : (
                    <div className={styles.warnBox}>
                        没有在当前项目里找到这块积木的源码（可能刚被删除，或来自工具箱）。{info.fallbackText ? `积木信息：${info.fallbackText}` : ''}
                    </div>
                )}
                {!isZ ? (
                    <React.Fragment>
                        <div className={styles.section}>
                            <div className={styles.sectionTitle}>本地解释</div>
                            {ins ? (
                                <React.Fragment>
                                    <div className={styles.localTitle}>{local.title || '积木'}</div>
                                    <p className={styles.localSummary}>{local.summary}</p>
                                    {local.tip ? <p className={styles.localTip}>{local.tip}</p> : null}
                                </React.Fragment>
                            ) : (
                                <p className={styles.localSummary}>这块积木暂时没有可用的本地说明。</p>
                            )}
                        </div>
                        <div className={styles.section}>
                            <div className={styles.sectionTitle}>Sonar 详细解释</div>
                            <div className={styles.aiBox}>
                                {ai.status === 'loading' ? (
                                    <span className={styles.aiMuted}>Sonar 正在看这块积木…</span>
                                ) : null}
                                {ai.status === 'done' && ai.text ? ai.text : null}
                                {ai.status === 'unconfigured' ? (
                                    <span className={styles.aiMuted}>
                                        还没有配置 Sonar API。本地解释已经可以直接看；配置后 Sonar 会结合参数和所在角色再讲一遍。
                                    </span>
                                ) : null}
                                {ai.status === 'error' ? (
                                    <span className={styles.aiError}>{ai.error}</span>
                                ) : null}
                                {ai.status === 'no-source' ? (
                                    <span className={styles.aiMuted}>没有找到这块积木的源码，暂时无法请 Sonar 解释。</span>
                                ) : null}
                            </div>
                            <div className={styles.aiActions}>
                                {ai.status === 'unconfigured' ? (
                                    <button className={styles.miniBtn} type="button" onClick={openSetup}>去配置 Sonar API</button>
                                ) : null}
                                {ins ? (
                                    <button
                                        className={styles.miniBtn}
                                        type="button"
                                        disabled={ai.status === 'loading' || ai.status === 'unconfigured'}
                                        onClick={() => setNonce(v => v + 1)}
                                    >
                                        {ai.status === 'loading' ? '正在解释…' : '重新解释'}
                                    </button>
                                ) : null}
                            </div>
                        </div>
                    </React.Fragment>
                ) : (
                    <div>
                        {snippets.length ? (
                            <React.Fragment>
                                <div className={styles.langTabs}>
                                    {snippets.map(item => (
                                        <button
                                            key={item.id}
                                            className={`${styles.langBtn} ${item.id === (selectedLang && selectedLang.id) ? styles.langBtnActive : ''}`}
                                            type="button"
                                            onClick={() => setLang(item.id)}
                                        >
                                            {item.name}
                                        </button>
                                    ))}
                                </div>
                                {selectedLang ? (
                                    <React.Fragment>
                                        <div className={styles.langHint}>{selectedLang.sub} · {selectedLang.hint}</div>
                                        <pre className={styles.codeBox}>{selectedLang.code}</pre>
                                        <div className={styles.codeFooter}>
                                            <button className={styles.miniBtn} type="button" onClick={handleCopy}>复制代码</button>
                                            {copied ? <span className={styles.copiedTip}>已复制</span> : null}
                                        </div>
                                    </React.Fragment>
                                ) : null}
                            </React.Fragment>
                        ) : (
                            <p className={styles.localSummary}>这块积木暂时无法生成转码片段。</p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

let hostEl = null;

const closePanel = () => {
    if (!hostEl) return;
    ReactDOM.unmountComponentAtNode(hostEl);
};

const openPanel = payload => {
    if (typeof document === 'undefined') return;
    if (!hostEl) {
        hostEl = document.createElement('div');
        hostEl.setAttribute('data-fw-block-assistant', '1');
        document.body.appendChild(hostEl);
    }
    ReactDOM.render(<BlockPanel {...payload} onClose={closePanel} />, hostEl);
};

const makeSvg = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(key => el.setAttribute(key, attrs[key]));
    return el;
};

const buildActionGroup = () => {
    const group = makeSvg('g', {class: styles.blockActions});
    const makeButton = (letter, offsetX, isZ) => {
        const btn = makeSvg('g', {
            class: `${styles.actionIcon} ${isZ ? styles.actionZ : styles.actionF}`,
            transform: `translate(${offsetX}, 0)`
        });
        btn.appendChild(makeSvg('circle', {cx: 0, cy: 0, r: 7.5}));
        const text = makeSvg('text', {
            x: 0,
            y: 0,
            dy: '0.36em',
            class: `${styles.actionText} ${isZ ? styles.actionTextZ : styles.actionTextF}`
        });
        text.textContent = letter;
        btn.appendChild(text);
        return btn;
    };
    group.appendChild(makeButton('F', 0, false));
    group.appendChild(makeButton('Z', 18.5, true));
    return group;
};

/**
 * 给主工作区里每块积木挂上 F / Z 小按钮。
 * 返回一个 detach()，在 Blocks 卸载时调用。
 */
export const attachBlockAssistant = (workspace, vm) => {
    if (!workspace || typeof document === 'undefined') return () => {};
    const groups = new Map();
    let raf = 0;
    let disposed = false;
    const parentSvg = workspace.getParentSvg ? workspace.getParentSvg() : null;

    const applySetting = () => {
        if (!parentSvg) return;
        if (getSetting('showBlockActions')) parentSvg.classList.remove(styles.hiddenActions);
        else parentSvg.classList.add(styles.hiddenActions);
    };
    applySetting();
    const unsubscribeSettings = subscribeSettings(applySetting);

    const handleClick = (block, blockId, group) => event => {
        event.stopPropagation();
        event.preventDefault();
        const circle = group.querySelector('circle');
        const rect = (circle || group).getBoundingClientRect();
        const inspection = inspectBlock(vm, blockId);
        const fallbackText = (() => {
            if (inspection) return '';
            try {
                return String(block.toString ? block.toString() : '').replace(/\s+/g, ' ').slice(0, 240);
            } catch (e) {
                return '';
            }
        })();
        openPanel({
            info: {
                blockId,
                inspection,
                local: inspection ? explainBlock(inspection) : null,
                opcode: (inspection && inspection.opcode) || block.type || '',
                fallbackText
            },
            anchor: {
                left: rect.left,
                right: rect.right,
                top: rect.top,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height
            },
            initialMode: event.currentTarget && event.currentTarget.getAttribute('data-fw-mode') === 'z' ? 'z' : 'explain'
        });
    };

    const attachToBlock = block => {
        if (!block || !block.id) return;
        if (typeof block.isShadow === 'function' && block.isShadow()) return;
        if (block.isInsertionMarker_ || (typeof block.isInsertionMarker === 'function' && block.isInsertionMarker())) return;
        const root = block.getSvgRoot ? block.getSvgRoot() : block.svgGroup_;
        if (!root) return;
        let group = groups.get(block.id);
        if (!group || !root.contains(group)) {
            group = buildActionGroup();
            root.appendChild(group);
            groups.set(block.id, group);
            const blockId = block.id;
            const stop = e => {
                e.stopPropagation();
            };
            group.addEventListener('mousedown', e => {
                stop(e);
                e.preventDefault();
            });
            group.addEventListener('pointerdown', stop);
            group.addEventListener('mouseup', stop);
            group.addEventListener('click', event => {
                const target = event.target && event.target.closest ? event.target.closest('g') : null;
                // 第二个圆是 Z，其余（圆的子节点也会冒泡）按 F 处理
                if (target && target.getAttribute && target.getAttribute('class') && target.getAttribute('class').indexOf(styles.actionZ) !== -1) {
                    event.currentTarget.setAttribute('data-fw-mode', 'z');
                } else {
                    event.currentTarget.setAttribute('data-fw-mode', 'f');
                }
                handleClick(block, blockId, group)(event);
            });
        }
        const path = root.querySelector('.blocklyPath') || root;
        let box = null;
        try {
            box = path.getBBox();
        } catch (e) {
            box = null;
        }
        if (!box || !box.width) return;
        const right = box.x + box.width;
        const top = box.y;
        // 抵消工作区缩放，让按钮始终是固定的 ~15px 小圆；紧贴积木右上角外侧，不遮挡文字
        const wsScale = workspace.scale || 1;
        const inv = Math.max(0.3, Math.min(4, 1 / wsScale));
        group.setAttribute(
            'transform',
            `translate(${(right + 9 * inv).toFixed(2)}, ${(top + 9 * inv).toFixed(2)}) scale(${inv.toFixed(3)})`
        );
    };

    const refresh = () => {
        if (disposed) return;
        let blocks = [];
        try {
            blocks = workspace.getAllBlocks ? workspace.getAllBlocks(false) : [];
        } catch (e) {
            blocks = [];
        }
        const alive = new Set();
        blocks.forEach(block => {
            if (block && block.id) alive.add(block.id);
            attachToBlock(block);
        });
        // 清掉已经删除的积木记录
        groups.forEach((group, id) => {
            if (!alive.has(id)) groups.delete(id);
        });
    };

    const scheduleRefresh = () => {
        if (disposed || raf) return;
        raf = window.requestAnimationFrame(() => {
            raf = 0;
            refresh();
        });
    };

    let changeListener = null;
    try {
        changeListener = workspace.addChangeListener(scheduleRefresh);
    } catch (e) {
        // 老版本没有 addChangeListener 时靠定时器兜底
    }
    const timer = setInterval(scheduleRefresh, 900);
    scheduleRefresh();

    return () => {
        disposed = true;
        if (raf) window.cancelAnimationFrame(raf);
        clearInterval(timer);
        unsubscribeSettings();
        try {
            if (changeListener && workspace.removeChangeListener) workspace.removeChangeListener(changeListener);
        } catch (e) {
            // 忽略
        }
        closePanel();
    };
};
