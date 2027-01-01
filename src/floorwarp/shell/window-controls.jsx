import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import {desktopWindow, isDesktop} from '../desktop.js';
import styles from './shell.css';

const MinimizeIcon = () => (
    <svg height="10" viewBox="0 0 10 10" width="10">
        <rect fill="currentColor" height="1" width="8" x="1" y="4.5" />
    </svg>
);

const MaximizeIcon = () => (
    <svg height="10" viewBox="0 0 10 10" width="10">
        <rect fill="none" height="7" stroke="currentColor" strokeWidth="1" width="7" x="1.5" y="1.5" />
    </svg>
);

/** 已最大化时显示「还原」图标：两个叠起来的小方块 */
const RestoreIcon = () => (
    <svg height="10" viewBox="0 0 10 10" width="10">
        <rect fill="none" height="6" stroke="currentColor" strokeWidth="1" width="6" x="1" y="3" />
        <path d="M3 3V1.5h5.5V7H7" fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
);

const CloseIcon = () => (
    <svg height="10" viewBox="0 0 10 10" width="10">
        <path d="M1.5 1.5 8.5 8.5M8.5 1.5 1.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
);

/**
 * 桌面版窗口按钮（最小化 / 最大化-还原 / 关闭）。
 *
 * 3.8.1 起不再依赖 React 的事件委托：直接给按钮挂原生 click 监听。
 * 之前顶栏被登记成系统拖拽区，点击在命中测试阶段就被吞掉，
 * 现在顶栏改成 no-drag，再加上原生监听，两条路都通。
 */
class WindowControls extends React.Component {
    constructor (props) {
        super(props);
        this.state = {maximized: false};
        this.api = null;
        this.minRef = React.createRef();
        this.maxRef = React.createRef();
        this.closeRef = React.createRef();
        this.handleMinimize = this.handleMinimize.bind(this);
        this.handleMaximize = this.handleMaximize.bind(this);
        this.handleClose = this.handleClose.bind(this);
    }
    componentDidMount () {
        const api = desktopWindow();
        if (!api) return;
        this.api = api;
        if (this.minRef.current) this.minRef.current.addEventListener('click', this.handleMinimize);
        if (this.maxRef.current) this.maxRef.current.addEventListener('click', this.handleMaximize);
        if (this.closeRef.current) this.closeRef.current.addEventListener('click', this.handleClose);
        if (api.state) {
            api.state().then(state => {
                if (state && typeof state.maximized === 'boolean') this.setState({maximized: state.maximized});
            }).catch(() => {});
        }
        if (api.onState) {
            this.unsubscribe = api.onState(state => {
                if (state && typeof state.maximized === 'boolean') this.setState({maximized: state.maximized});
            });
        }
    }
    componentWillUnmount () {
        if (this.minRef.current) this.minRef.current.removeEventListener('click', this.handleMinimize);
        if (this.maxRef.current) this.maxRef.current.removeEventListener('click', this.handleMaximize);
        if (this.closeRef.current) this.closeRef.current.removeEventListener('click', this.handleClose);
        if (this.unsubscribe) this.unsubscribe();
    }
    handleMinimize () {
        if (this.api) this.api.minimize();
    }
    handleMaximize () {
        if (this.api) this.api.maximize();
    }
    handleClose () {
        if (this.api) this.api.close();
    }
    render () {
        if (!isDesktop() || !desktopWindow()) return null;
        const {variant} = this.props;
        const {maximized} = this.state;
        return (
            <div className={classNames(styles.winControls, variant === 'light' && styles.winControlsLight)}>
                <button className={styles.winBtn} ref={this.minRef} title="最小化" type="button">
                    <MinimizeIcon />
                </button>
                <button
                    className={styles.winBtn}
                    ref={this.maxRef}
                    title={maximized ? '向下还原' : '最大化'}
                    type="button"
                >
                    {maximized ? <RestoreIcon /> : <MaximizeIcon />}
                </button>
                <button
                    className={classNames(styles.winBtn, styles.winBtnClose)}
                    ref={this.closeRef}
                    title="关闭"
                    type="button"
                >
                    <CloseIcon />
                </button>
            </div>
        );
    }
}

WindowControls.propTypes = {
    variant: PropTypes.oneOf(['light', 'dark'])
};

WindowControls.defaultProps = {
    variant: 'dark'
};

export default WindowControls;
