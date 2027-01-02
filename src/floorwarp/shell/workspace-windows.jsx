import PropTypes from 'prop-types';
import React from 'react';
import DraggableWindow from './draggable-window.jsx';
import styles from './workspace-windows.css';

const LABELS = {stage: '舞台', code: '代码', inspector: '检查器', '2d': '2D 画图', '3d': '3D 建模', anim: '动画'};

/** 真正的多视图工作台：窗口可拖动、缩放，各自切换视图，可同时编辑多个区域。 */
const WorkspaceWindows = ({renderView, windows, onChange, onClose}) => {
    const update = (id, patch) => onChange(windows.map(w => w.id === id ? {...w, ...patch} : w));
    const add = () => {
        if (windows.length >= 6) return;
        const used = windows.map(w => w.view);
        const view = Object.keys(LABELS).find(id => !used.includes(id)) || 'inspector';
        onChange([...windows, {id: Date.now(), view}]);
    };
    return (
        <div className={styles.layer}>
            <div className={styles.bar}>
                <strong>多窗口工作台</strong><span>拖动标题栏移动 · 右下角缩放 · 各窗口可切换视图</span>
                <button type="button" disabled={windows.length >= 6} onClick={add}>＋ 新建窗口</button>
                <button type="button" onClick={onClose}>全部关闭</button>
            </div>
            {windows.map((item, index) => (
                <DraggableWindow
                    key={item.id}
                    title={`${LABELS[item.view] || item.view} · 工作区 ${index + 1}`}
                    width={item.view === 'code' ? 690 : 570}
                    height={item.view === 'inspector' ? 510 : 460}
                    position={{left: 90 + index * 42, top: 120 + index * 34}}
                    onClose={() => onChange(windows.filter(w => w.id !== item.id))}
                >
                    <div className={styles.content}>
                        <div className={styles.viewTabs}>{Object.keys(LABELS).map(view => (
                            <button
                                key={view}
                                type="button"
                                className={item.view === view ? styles.active : ''}
                                disabled={(view === 'code' || view === 'stage') && windows.some(w => w.id !== item.id && w.view === view)}
                                title={view === 'code' || view === 'stage' ? `${LABELS[view]}同一时间只在一个窗口中显示` : `切换到${LABELS[view]}`}
                                onClick={() => update(item.id, {view})}
                            >{LABELS[view]}</button>
                        ))}</div>
                        <div className={styles.view}>{renderView(item.view, item.id)}</div>
                    </div>
                </DraggableWindow>
            ))}
        </div>
    );
};
WorkspaceWindows.propTypes = {
    windows: PropTypes.array.isRequired,
    renderView: PropTypes.func.isRequired,
    onChange: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired
};
export default WorkspaceWindows;
