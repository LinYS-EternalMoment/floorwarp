import PropTypes from 'prop-types';
import React from 'react';
import ModelerEngine from './modeler-engine.js';
import {create3DSpriteOfShape} from '../shell/shell-common.jsx';
import {PRIMITIVE_DEFINITIONS} from '../model.js';
import styles from './empty-workspace.css';

/** Godot 式 3D 起点：空白网格场景，而非先选造型才出现的介绍页。 */
const EmptyWorkspace = ({vm}) => {
    const host = React.useRef(null);
    const [notice, setNotice] = React.useState('');
    React.useEffect(() => {
        if (!host.current) return undefined;
        let engine;
        try {
            engine = new ModelerEngine(host.current, {});
        } catch (e) {
            setNotice('无法初始化 3D 视图，请检查显卡加速设置。');
        }
        return () => {
            if (engine) engine.dispose();
        };
    }, []);
    const add = shape => {
        create3DSpriteOfShape(vm, shape).catch(() => setNotice('创建模型失败，请重试。'));
    };
    return (
        <div className={styles.root}>
            <div ref={host} className={styles.viewport} />
            <div className={styles.label}>透视 · 空场景</div>
            <div className={styles.hint}>左键旋转 · 右键平移 · 滚轮缩放<br />从上方工具栏选择几何体，或点击这里开始搭建</div>
            <div className={styles.shapes}>{PRIMITIVE_DEFINITIONS.map(def => (
                <button key={def.id} type="button" onClick={() => add(def.id)}>＋ {def.label}</button>
            ))}</div>
            {notice ? <div className={styles.notice}>{notice}</div> : null}
        </div>
    );
};
EmptyWorkspace.propTypes = {vm: PropTypes.object.isRequired};
export default EmptyWorkspace;
