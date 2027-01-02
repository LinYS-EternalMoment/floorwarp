import PropTypes from 'prop-types';
import React from 'react';
import styles from './workspace-windows.css';

const findNativeView = (root, kind) => {
    if (!root) return null;
    if (kind === 'code') return root.querySelector('.injectionDiv');
    return root.querySelector('[class*="stage-wrapper_stageWrapper"]') || (() => {
        const canvas = root.querySelector('[class*="stageCanvasWrapper"]');
        return canvas ? canvas.parentElement : null;
    })();
};

/**
 * TurboWarp 原版舞台和 Blockly 都只有一套实例。这里移动真实 DOM，而不是再创建
 * 一份 Stage / Blocks，避免双渲染器崩溃；关闭窗口或切换外壳前会原位恢复。
 */
const NativeWorkspaceView = ({kind, sourceRef}) => {
    const hostRef = React.useRef(null);
    const [error, setError] = React.useState('');
    React.useLayoutEffect(() => {
        const host = hostRef.current;
        const root = sourceRef.current;
        const node = findNativeView(root, kind);
        if (!host || !node) {
            setError(kind === 'code' ? '未找到原版积木区，请先打开“积木”标签再试。' : '原版舞台尚未加载完成，请稍后重试。');
            return undefined;
        }
        setError('');
        const placeholder = document.createComment(`fw-workspace-${kind}`);
        node.parentNode.insertBefore(placeholder, node);
        host.appendChild(node);
        const resizeTimer = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
        return () => {
            window.clearTimeout(resizeTimer);
            if (placeholder.parentNode) placeholder.parentNode.insertBefore(node, placeholder);
            if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
            window.setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
        };
    }, [kind, sourceRef]);
    return (
        <div className={kind === 'code' ? styles.nativeCode : styles.nativeStage} ref={hostRef}>
            {error ? <div className={styles.nativeError}>{error}</div> : null}
        </div>
    );
};

NativeWorkspaceView.propTypes = {
    kind: PropTypes.oneOf(['code', 'stage']).isRequired,
    sourceRef: PropTypes.object.isRequired
};

export default NativeWorkspaceView;
