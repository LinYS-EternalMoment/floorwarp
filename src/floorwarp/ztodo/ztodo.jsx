import React from 'react';

import {collectProject, generateZtodo, ZTODO_LANGUAGES} from './compilers.js';
import styles from './ztodo.css';

const getVm = () => window.vm || null;
const langById = id => ZTODO_LANGUAGES.find(l => l.id === id) || ZTODO_LANGUAGES[0];

const copyText = text => {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (e) {
            ok = false;
        }
        document.body.removeChild(ta);
        return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(() => true).catch(fallback);
    }
    return Promise.resolve(fallback());
};

const downloadText = (text, filename) => {
    const blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Ztodo 面板：作为工作区页签（Godot 的「转码」、TurboWarp / VS Code 工作台的同名页签）内嵌显示，
 * 不再是悬浮球。切换语言或项目积木变化时自动重新生成。
 */
const ZtodoPanel = ({vm}) => {
    const [langId, setLangId] = React.useState('gdscript');
    const [code, setCode] = React.useState('');
    const [info, setInfo] = React.useState('');
    const [status, setStatus] = React.useState(null);

    const regenerate = React.useCallback(id => {
        const target = vm || getVm();
        if (!target || !target.runtime || !target.runtime.targets) {
            setCode('');
            setInfo('当前还没有打开项目');
            return;
        }
        try {
            const project = collectProject(target);
            const sprites = project.filter(t => !t.isStage);
            const withCode = sprites.filter(t => t.tree.length);
            const text = generateZtodo(id, project);
            setCode(text);
            if (id === 'dofloor' || id === 'gfl') {
                const filled = project.filter(t => String(id === 'gfl' ? t.gfl : t.code).trim());
                setInfo(`角色 ${sprites.length} 个，其中 ${withCode.length} 个有积木脚本 · 有内容 ${filled.length} 个 · ${text ? text.split('\n').length : 0} 行`);
            } else {
                setInfo(`角色 ${sprites.length} 个，其中 ${withCode.length} 个有积木脚本 · ${text.split('\n').length} 行`);
            }
            setStatus(null);
        } catch (e) {
            setCode('');
            setInfo('转换失败');
            setStatus({ok: false, text: String((e && e.message) || e)});
        }
    }, [vm]);

    React.useEffect(() => {
        regenerate(langId);
    }, [langId, regenerate]);

    React.useEffect(() => {
        const target = vm || getVm();
        if (!target || typeof target.on !== 'function') return undefined;
        const onUpdate = () => regenerate(langId);
        target.on('workspaceUpdate', onUpdate);
        return () => target.off('workspaceUpdate', onUpdate);
    }, [vm, langId, regenerate]);

    const lang = langById(langId);

    const doCopy = async () => {
        if (!code) return;
        const ok = await copyText(code);
        setStatus(ok ? {ok: true, text: '已复制到剪贴板'} : {ok: false, text: '复制失败，请手动全选复制'});
    };

    const doDownload = () => {
        if (!code) return;
        downloadText(code, lang.file);
        setStatus({ok: true, text: `已保存 ${lang.file}`});
    };

    return (
        <div className={styles.panel}>
            <div className={styles.side}>
                <div className={styles.brand}>
                    <span className={styles.mark}>{'{ }'}</span>
                    <span className={styles.brandText}>
                        <span className={styles.brandTitle}>Ztodo</span>
                        <span className={styles.brandSub}>积木 → 文本编程语言</span>
                    </span>
                </div>
                <div className={styles.langList}>
                    {ZTODO_LANGUAGES.map(l => (
                        <button
                            key={l.id}
                            type="button"
                            className={l.id === langId ? styles.langActive : styles.lang}
                            onClick={() => setLangId(l.id)}
                        >
                            <span className={styles.langName}>{l.name}</span>
                            <span className={styles.langSub}>{l.sub}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className={styles.main}>
                <div className={styles.bar}>
                    <span className={styles.info}>{info}</span>
                    <button className={styles.barBtn} type="button" onClick={() => regenerate(langId)}>刷新</button>
                    <button className={styles.barBtn} type="button" disabled={!code} onClick={doCopy}>复制</button>
                    <button className={styles.barBtnPrimary} type="button" disabled={!code} onClick={doDownload}>
                        下载 {lang.file}
                    </button>
                </div>
                <div className={styles.hint}>{lang.hint}</div>
                {status ? (
                    <div className={status.ok ? styles.ok : styles.err}>{status.text}</div>
                ) : null}
                <pre className={styles.code}>{code || '（没有可转换的脚本：先在角色里搭几块积木，再回到这里刷新）'}</pre>
            </div>
        </div>
    );
};

export default ZtodoPanel;
