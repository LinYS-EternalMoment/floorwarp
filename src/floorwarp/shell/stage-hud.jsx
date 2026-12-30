import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';

import styles from './shell.css';
import {getSettings, subscribeSettings} from './settings.js';

const readClones = runtime => {
    if (!runtime || !Array.isArray(runtime.targets)) return 0;
    return runtime.targets.filter(target => target && !target.isOriginal && !target.isStage).length;
};

const readMouse = runtime => {
    try {
        const mouse = runtime.ioDevices && runtime.ioDevices.mouse;
        if (!mouse || typeof mouse.getScratchX !== 'function') return null;
        return {x: Math.round(mouse.getScratchX()), y: Math.round(mouse.getScratchY())};
    } catch (e) {
        return null;
    }
};

/**
 * 舞台左上角的透明浮层：帧率 / 克隆数 / 鼠标坐标。
 * 全在本地算，不碰渲染管线，所以开与关都不影响帧率。
 */
const StageHud = props => {
    const {vm} = props;
    const [conf, setConf] = React.useState(getSettings);
    const [fps, setFps] = React.useState(0);
    const [clones, setClones] = React.useState(0);
    const [mouse, setMouse] = React.useState(null);

    React.useEffect(() => subscribeSettings(setConf), []);

    React.useEffect(() => {
        let frames = 0;
        let start = performance.now();
        let raf = 0;
        const tick = now => {
            frames += 1;
            if (now - start >= 500) {
                setFps(Math.round((frames * 1000) / (now - start)));
                frames = 0;
                start = now;
            }
            raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);
        return () => window.cancelAnimationFrame(raf);
    }, []);

    React.useEffect(() => {
        const runtime = vm && vm.runtime;
        if (!runtime) return undefined;
        const sample = () => {
            setClones(readClones(runtime));
            setMouse(readMouse(runtime));
        };
        sample();
        const timer = window.setInterval(sample, 250);
        return () => window.clearInterval(timer);
    }, [vm]);

    const items = [];
    if (conf.hudFps) items.push(`FPS ${fps}`);
    if (conf.hudClones) items.push(`克隆 ${clones}`);
    if (conf.hudMouse && mouse) items.push(`X ${mouse.x} Y ${mouse.y}`);
    if (!items.length) return null;

    return (
        <div className={styles.stageHud}>
            {items.map(text => <span className={styles.stageHudItem} key={text}>{text}</span>)}
        </div>
    );
};

StageHud.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired
};

export default StageHud;
