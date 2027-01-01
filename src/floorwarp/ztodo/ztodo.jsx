import React from 'react';
import ReactDOM from 'react-dom';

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

const Ztodo = () => {
    const [open, setOpen] = React.useState(false);
    const [langId, setLangId] = React.useState('gdscript');
    const [code, setCode] = React.useState('');
    const [info, setInfo] = React.useState('');
    const [status, setStatus] = React.useState(null);

    const regenerate = React.useCallback(id => {
        const vm = getVm();
        if (!vm || !vm.runtime || !vm.runtime.targets) {
            setCode('');
            setInfo('当前还没有打开项目');
            return;
        }
        try {
            const project = collectProject(vm);
            const sprites = project.filter(t => !t.isStage);
            const withCode = sprites.filter(t => t.tree.length);
            const text = generateZtodo(id, project);
            setCode(text);
            setInfo(`角色 ${sprites.length} 个，其中 ${withCode.length} 个有积木脚本 · ${text.split('\n').length} 行`);
            setStatus(null);
        } catch (e) {
            setCode('');
            setInfo('转换失败');
            setStatus({ok: false, text: String((e && e.message) || e)});
        }
    }, []);

    React.useEffect(() => {
        if (open) regenerate(langId);
    }, [open, langId, regenerate]);

    const lang = langById(langId);

    const toggleBall = () => {
        setOpen(prev => !prev);
    };

    const selectLang = id => {
        setLangId(id);
    };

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
        <div className={styles.root}>
            {open ? (
                <div className={styles.panel}>
                    <div className={styles.header}>
                        <span className={styles.headerMark}>{'{ }'}</span>
                        <span className={styles.headerTitle}>Ztodo</span>
                        <span className={styles.headerSub}>积木 → 文本编程语言</span>
                        <button
                            className={styles.iconBtn}
                            type="button"
                            title="关闭"
                            onClick={() => setOpen(false)}
                        >
                            ×
                        </button>
                    </div>
                    <div className={styles.tabs}>
                        {ZTODO_LANGUAGES.map(l => (
                            <button
                                key={l.id}
                                type="button"
                                className={l.id === langId ? styles.tabActive : styles.tab}
                                onClick={() => selectLang(l.id)}
                            >
                                <span className={styles.tabName}>{l.name}</span>
                                <span className={styles.tabSub}>{l.sub}</span>
                            </button>
                        ))}
                    </div>
                    <div className={styles.bar}>
                        <span className={styles.info}>{info}</span>
                        <button className={styles.barBtn} type="button" onClick={() => regenerate(langId)}>刷新</button>
                        <button className={styles.barBtn} type="button" disabled={!code} onClick={doCopy}>复制</button>
                        <button className={styles.barBtnPrimary} type="button" disabled={!code} onClick={doDownload}>
                            下载 .{lang.file.split('.').pop()}
                        </button>
                    </div>
                    <div className={styles.hint}>{lang.hint}</div>
                    {status ? (
                        <div className={status.ok ? styles.ok : styles.err}>{status.text}</div>
                    ) : null}
                    <pre className={styles.code}>{code || '（没有可转换的脚本：先在角色里搭几块积木）'}</pre>
                </div>
            ) : null}
            <button
                className={styles.ball}
                type="button"
                title="Ztodo 代码转换器"
                onClick={toggleBall}
            >
                {'{ }'}
            </button>
        </div>
    );
};

let mounted = false;

/** 把 Ztodo 挂到 body 上（独立 fixed 浮层） */
export const mountZtodo = () => {
    if (mounted || typeof document === 'undefined') return;
    mounted = true;
    const host = document.createElement('div');
    host.id = 'fw-ztodo-host';
    document.body.appendChild(host);
    ReactDOM.render(<Ztodo />, host);
};

export default Ztodo;
