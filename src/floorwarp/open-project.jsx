import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';
import VM from 'scratch-vm';

import {setProjectTitle} from '../reducers/project-title';
import {desktopProjects} from './desktop.js';

/**
 * 桌面版：接收主进程传来的「打开项目」请求（双击 .sb3、或启动参数里的项目文件），
 * 直接读入编辑器，省掉「先打开编辑器 → 从电脑中打开」这一步骤。
 * 网页版不渲染任何内容。
 */
class OpenProjectBridge extends React.Component {
    componentDidMount () {
        const api = desktopProjects();
        if (!api || !api.onOpen) return;
        this.unsubscribe = api.onOpen(payload => this.load(payload));
    }

    componentWillUnmount () {
        if (this.unsubscribe) this.unsubscribe();
    }

    load (payload) {
        const url = payload && payload.url;
        if (!url) return;
        fetch(url)
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.arrayBuffer();
            })
            .then(data => {
                this.props.vm.quit();
                return this.props.vm.loadProject(data);
            })
            .then(() => {
                if (payload.name) this.props.setProjectTitle(payload.name);
                if (this.props.vm.renderer) this.props.vm.renderer.draw();
            })
            .catch(error => {
                window.console.error('[FloorWarp] 打开项目失败：', error);
            });
    }

    render () {
        return null;
    }
}

OpenProjectBridge.propTypes = {
    setProjectTitle: PropTypes.func.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default connect(null, {setProjectTitle})(OpenProjectBridge);
