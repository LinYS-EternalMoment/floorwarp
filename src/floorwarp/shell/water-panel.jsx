import PropTypes from 'prop-types';
import React from 'react';
import DraggableWindow from './draggable-window.jsx';
import styles from './water-panel.css';

const WaterPanel = ({onClose}) => {
    const [target, setTarget] = React.useState('python');
    const [busy, setBusy] = React.useState(false);
    const [result, setResult] = React.useState(null);
    const run = async mode => {
        const api = window.floorwarpDesktop && window.floorwarpDesktop.water;
        if (!api) {
            setResult({error: 'Water 需要桌面版支持，请在 FloorWarp 桌面应用中运行。'});
            return;
        }
        setBusy(true);
        setResult(null);
        try {
            const res = await api.decompile({mode, target});
            setResult(res || {error: 'Water 未返回结果。'});
        } catch (e) {
            setResult({error: String((e && e.message) || e)});
        } finally {
            setBusy(false);
        }
    };
    return (
        <DraggableWindow title="Water 反编译工具" width={790} height={610} onClose={onClose}>
            <div className={styles.root}>
                <div className={styles.controls}>
                    <select value={target} disabled={busy} onChange={e => setTarget(e.target.value)}>
                        {['python', 'javascript', 'c', 'rust', 'go', 'java', 'water'].map(id => <option key={id} value={id}>{id}</option>)}
                    </select>
                    <button type="button" disabled={busy} onClick={() => run('wt')}>WT 反编译</button>
                    <button type="button" disabled={busy} onClick={() => run('traditional')}>传统反编译</button>
                </div>
                <div className={styles.info}>选择 Water 的 .wbc 字节码后立即运行。WT 通过控制流、符号表达式与结构化分析恢复 if / for / while；传统模式保留线性指令流程。Water 不用于还原任意 exe。</div>
                {busy ? <div className={styles.busy}>正在调用 Water 引擎，请稍候…</div> : null}
                {result && result.error ? <div className={styles.error}>{result.error}</div> : null}
                {result && result.metrics ? <pre className={styles.metrics}>{JSON.stringify(result.metrics, null, 2)}</pre> : null}
                <pre className={styles.code}>{result && result.code ? result.code : '选择一种反编译方式，结果会显示在这里。'}</pre>
            </div>
        </DraggableWindow>
    );
};
WaterPanel.propTypes = {onClose: PropTypes.func.isRequired};
export default WaterPanel;
