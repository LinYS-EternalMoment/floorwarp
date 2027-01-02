import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import UnifiedExtensionLibrary from '../floorwarp/shell/unified-extension-library.jsx';
import styles from '../floorwarp/shell/shell.css';

/**
 * 统一扩展库容器：替换原先的 TurboWarp 扩展库弹窗。
 * 与扩展中心共用同一份 UI，不再出现两套库、不再跳转外部网页、添加后不自动关闭。
 */
const ExtensionLibrary = props => {
    if (!props.visible) return null;
    return (
        <div
            className={styles.uelBackdrop}
            onMouseDown={event => {
                if (event.target === event.currentTarget && props.onRequestClose) props.onRequestClose();
            }}
        >
            <UnifiedExtensionLibrary vm={props.vm} onClose={props.onRequestClose} />
        </div>
    );
};

ExtensionLibrary.propTypes = {
    onRequestClose: PropTypes.func,
    visible: PropTypes.bool,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default ExtensionLibrary;
