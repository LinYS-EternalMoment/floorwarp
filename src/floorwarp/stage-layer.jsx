import React from 'react';
import PropTypes from 'prop-types';
import VM from 'scratch-vm';

import ThreeStageRuntime from './three-runtime.js';
import {NodeStageRuntime, buildNodesBridge} from './nodes-runtime.js';
import {api, attachEngine, create3DSprite, is3DTarget, get3DData} from './engine.js';
import * as engine from './engine.js';
import * as model from './model.js';
import {playNodeTone} from './shell/shell-common.jsx';

const installBridge = vm => {
    attachEngine(vm);
    globalThis.FloorWarp3D = {
        vm,
        api,
        engine,
        model,
        create3DSprite: options => create3DSprite(vm, options),
        is3DTarget: target => is3DTarget(target),
        get3DData: target => get3DData(target)
    };
};

export default class FloorWarpStageLayer extends React.Component {
    constructor (props) {
        super(props);
        this.setCanvas = this.setCanvas.bind(this);
        this.set2DCanvas = this.set2DCanvas.bind(this);
        this.canvas = null;
        this.canvas2d = null;
        this.runtime = null;
        this.runtime2d = null;
    }
    componentDidMount () {
        installBridge(this.props.vm);
        if (this.canvas) {
            this.runtime = new ThreeStageRuntime(this.canvas, this.props.vm);
        }
        if (this.canvas2d) {
            this.runtime2d = new NodeStageRuntime(this.canvas2d, this.props.vm);
            // audio 节点播放走 shell-common 的音调播放
            this.runtime2d.onAudioPlay = node => playNodeTone(node);
            globalThis.FloorWarpNodes = buildNodesBridge(this.props.vm, this.runtime2d);
        }
    }
    componentWillUnmount () {
        if (this.runtime) {
            this.runtime.dispose();
            this.runtime = null;
        }
        if (this.runtime2d) {
            this.runtime2d.dispose();
            this.runtime2d = null;
        }
        delete globalThis.FloorWarpNodes;
    }
    setCanvas (canvas) {
        this.canvas = canvas;
    }
    set2DCanvas (canvas) {
        this.canvas2d = canvas;
    }
    render () {
        return (
            <div
                className="floorwarp3d-layer"
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 1,
                    pointerEvents: 'none'
                }}
            >
                <canvas
                    className="floorwarp3d-canvas"
                    ref={this.setCanvas}
                    style={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        pointerEvents: 'none'
                    }}
                />
                <canvas
                    className="floorwarp2d-node-canvas"
                    ref={this.set2DCanvas}
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        pointerEvents: 'none'
                    }}
                />
            </div>
        );
    }
}

FloorWarpStageLayer.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired
};
