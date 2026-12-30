import React from 'react';
import PropTypes from 'prop-types';
import VM from 'scratch-vm';

import ThreeStageRuntime from './three-runtime.js';
import {api, attachEngine, create3DSprite, is3DTarget, get3DData} from './engine.js';
import * as engine from './engine.js';
import * as model from './model.js';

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
        this.canvas = null;
        this.runtime = null;
    }
    componentDidMount () {
        installBridge(this.props.vm);
        if (this.canvas) {
            this.runtime = new ThreeStageRuntime(this.canvas, this.props.vm);
        }
    }
    componentWillUnmount () {
        if (this.runtime) {
            this.runtime.dispose();
            this.runtime = null;
        }
    }
    setCanvas (canvas) {
        this.canvas = canvas;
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
            </div>
        );
    }
}

FloorWarpStageLayer.propTypes = {
    vm: PropTypes.instanceOf(VM).isRequired
};
