import React from 'react';
import classNames from 'classnames';

import {PROJECT_SAVED, formatTags, parseTags, updateProjectMeta} from './project-library.js';
import styles from './shell.css';

/**
 * 保存 / 另存为成功后弹出：询问是否给项目添加标签。
 * 输入格式：#3D,#小游戏（用逗号隔开，# 标明这是标签）。
 */
const ProjectTagPrompt = () => {
    const [saved, setSaved] = React.useState(null);
    const [value, setValue] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState('');

    React.useEffect(() => {
        const onSaved = event => {
            const detail = event && event.detail;
            const project = detail && detail.project;
            if (!project || !project.path) return;
            setSaved({project, reason: detail.reason || 'save'});
            setValue(formatTags(project.tags || []));
            setError('');
            setBusy(false);
        };
        window.addEventListener(PROJECT_SAVED, onSaved);
        return () => window.removeEventListener(PROJECT_SAVED, onSaved);
    }, []);

    if (!saved) return null;

    const close = () => {
        setSaved(null);
        setBusy(false);
        setError('');
    };

    const submit = async () => {
        const tags = parseTags(value);
        setBusy(true);
        setError('');
        try {
            const res = await updateProjectMeta(saved.project.path, {tags});
            if (!res || !res.ok) throw new Error((res && res.error) || '保存标签失败');
            window.dispatchEvent(new CustomEvent('fw:projects-changed'));
            close();
        } catch (e) {
            setError(String(e.message || e));
            setBusy(false);
        }
    };

    return (
        <div className={styles.tagPromptBackdrop} role="dialog" aria-modal="true">
            <div className={styles.tagPromptCard}>
                <div className={styles.tagPromptTitle}>
                    {saved.reason === 'saveAs' ? '已另存为，要加标签吗？' : '保存完成，要加标签吗？'}
                </div>
                <div className={styles.tagPromptName}>{saved.project.name}</div>
                <div className={styles.tagPromptHint}>
                    用逗号隔开，用 # 标明这是标签，例如：#3D,#小游戏,#实验
                </div>
                <input
                    autoFocus
                    className={styles.tagPromptInput}
                    placeholder="#3D,#小游戏"
                    type="text"
                    value={value}
                    onChange={event => setValue(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === 'Enter') submit();
                        if (event.key === 'Escape') close();
                    }}
                />
                {value.trim() ? (
                    <div className={styles.tagChips}>
                        {parseTags(value).map(tag => (
                            <span key={tag} className={styles.tagChip}>{`#${tag}`}</span>
                        ))}
                    </div>
                ) : null}
                {error ? <div className={styles.tagPromptError}>{error}</div> : null}
                <div className={styles.tagPromptActions}>
                    <button className={styles.pmGhostBtn} disabled={busy} type="button" onClick={close}>暂不添加</button>
                    <button
                        className={classNames(styles.pmPrimaryBtn, busy && styles.pmBtnDisabled)}
                        disabled={busy}
                        type="button"
                        onClick={submit}
                    >{busy ? '保存中…' : '保存标签'}</button>
                </div>
            </div>
        </div>
    );
};

export default ProjectTagPrompt;
