import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import ensureRenderer from '../ensure-renderer';
import {StageView} from './shell-common.jsx';
import styles from './shell.css';

/**
 * 机器码版本的独立舞台：每个版本都有自己的 VM 和渲染器，
 * 所以保存过的版本可以同时跑，互不影响，也不会被之后的代码改动影响。
 */
export default class VersionStage extends React.Component {
    constructor (props) {
        super(props);
        this.state = {status: 'loading', error: null};
        this.vm = null;
        this.handleRun = this.handleRun.bind(this);
        this.handleStop = this.handleStop.bind(this);
    }
    componentDidMount () {
        let vm = null;
        try {
            vm = new VM();
            this.vm = vm;
            ensureRenderer(vm);
            vm.loadProject(this.props.project).then(() => {
                if (!this.vm || this.unmounted) return;
                this.setState({status: 'ready'});
                vm.start();
                vm.greenFlag();
            }).catch(error => {
                if (this.unmounted) return;
                this.setState({status: 'error', error: (error && error.message) || '无法载入这个版本'});
            });
        } catch (error) {
            this.setState({status: 'error', error: (error && error.message) || '无法载入这个版本'});
        }
    }
    componentWillUnmount () {
        this.unmounted = true;
        const vm = this.vm;
        this.vm = null;
        if (!vm) return;
        try {
            vm.stopAll();
        } catch (e) {
            // ignore
        }
        try {
            // 每个版本都自带 runtime 的计时循环与 WebGL 渲染器，卸载时必须一起停掉，
            // 否则切标签页会越积越多，最后整个界面卡住。
            if (vm.runtime && typeof vm.runtime.dispose === 'function') vm.runtime.dispose();
            else if (typeof vm.quit === 'function') vm.quit();
        } catch (e) {
            // ignore
        }
        try {
            if (vm.runtime && vm.runtime.renderer && typeof vm.runtime.renderer.dispose === 'function') {
                vm.runtime.renderer.dispose();
            }
        } catch (e) {
            // ignore
        }
    }
    handleRun () {
        if (!this.vm) return;
        try {
            this.vm.greenFlag();
        } catch (e) {
            // ignore
        }
    }
    handleStop () {
        if (!this.vm) return;
        try {
            this.vm.stopAll();
        } catch (e) {
            // ignore
        }
    }
    render () {
        const {version, active, onRemove} = this.props;
        const {status, error} = this.state;
        return (
            <div className={styles.versionStage}>
                <div className={styles.versionBar}>
                    <span className={styles.versionName}>{version.name}</span>
                    <span className={styles.versionMeta}>{version.time} 保存</span>
                    <span className={styles.dockSpacer} />
                    <button
                        className={styles.versionBtn}
                        title="运行这个版本"
                        type="button"
                        onClick={this.handleRun}
                    >▶</button>
                    <button
                        className={styles.versionBtn}
                        title="停止这个版本"
                        type="button"
                        onClick={this.handleStop}
                    >⏹</button>
                    <button
                        className={styles.versionBtn}
                        title="删除这个版本"
                        type="button"
                        onClick={() => onRemove(version.id)}
                    >✕</button>
                </div>
                <div className={styles.versionBody}>
                    {status === 'error' ? (
                        <div className={styles.versionError}>{error}</div>
                    ) : this.vm ? (
                        <StageView mode={active ? 'fill' : 'dock'} vm={this.vm} />
                    ) : (
                        <div className={styles.versionError}>正在还原机器码…</div>
                    )}
                </div>
            </div>
        );
    }
}

VersionStage.propTypes = {
    version: PropTypes.shape({
        id: PropTypes.string.isRequired,
        name: PropTypes.string,
        time: PropTypes.string
    }).isRequired,
    project: PropTypes.string.isRequired,
    active: PropTypes.bool,
    onRemove: PropTypes.func
};

VersionStage.defaultProps = {
    active: true,
    onRemove: () => {}
};
