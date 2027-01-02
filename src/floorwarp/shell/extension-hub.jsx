import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import UnifiedExtensionLibrary from './unified-extension-library.jsx';
import DraggableWindow from './draggable-window.jsx';
import styles from './shell.css';

/**
 * 扩展中心弹窗：与「扩展库」完全共用同一套统一扩展库 UI。
 * 不再存在两套库，也不会跳转到 TurboWarp 外部网页。
 */
const ExtensionHub = ({vm, onClose}) => (
    <DraggableWindow title="统一扩展库" width={920} height={700} onClose={onClose}>
        <UnifiedExtensionLibrary vm={vm} onClose={onClose} className={styles.uelEmbedded} />
    </DraggableWindow>
);

ExtensionHub.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired,
    onClose: PropTypes.func.isRequired
};

export default ExtensionHub;
