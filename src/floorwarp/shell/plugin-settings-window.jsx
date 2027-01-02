import PropTypes from 'prop-types';
import React from 'react';

import DraggableWindow from './draggable-window.jsx';

// 插件中心：内嵌 TurboWarp 的完整插件（addons）设置界面。
// 插件不新增积木，只改变编辑器的外观与功能；扩展（统一扩展库）才负责新增积木分类。
const AddonSettings = React.lazy(() => import('../../addons/settings/settings.jsx'));

// 内嵌模式标记：必须在 AddonSettings 模块加载前就位，避免它覆盖 document.title
if (typeof window !== 'undefined') window.__fwEmbeddedAddons = true;

const PluginSettingsWindow = ({onClose}) => (
    <DraggableWindow
        title="插件中心（TurboWarp 插件）"
        width={940}
        height={680}
        onClose={onClose}
    >
        <div
            style={{flex: 1, minHeight: 0, overflow: 'auto', background: 'var(--ui-primary, #eef3fb)'}}
            ref={node => {
                // 标记内嵌模式，阻止 AddonSettings 覆盖窗口标题等页面级行为
                if (node && node.ownerDocument && node.ownerDocument.defaultView) {
                    node.ownerDocument.defaultView.__fwEmbeddedAddons = true;
                }
            }}
        >
            <React.Suspense fallback={<div style={{padding: 24, opacity: 0.7}}>正在加载插件中心…</div>}>
                <AddonSettings />
            </React.Suspense>
        </div>
    </DraggableWindow>
);

PluginSettingsWindow.propTypes = {
    onClose: PropTypes.func.isRequired
};

export default PluginSettingsWindow;
