import Renderer from 'scratch-render';

import VideoProvider from '../lib/video/video-provider';
import {BitmapAdapter as V2BitmapAdapter} from '@turbowarp/scratch-svg-renderer';

const STAGE_WIDTH = 480;
const STAGE_HEIGHT = 360;

/**
 * 渲染器必须早于项目加载就存在，否则角色不会建 drawable / 皮肤，舞台会一直是白底。
 * 这里先建好渲染器，后面任何舞台组件（含机器码版本的独立 VM）直接复用 vm.renderer。
 */
const ensureRenderer = vm => {
    if (!vm || !vm.runtime || vm.runtime.renderer) return vm ? vm.runtime.renderer : null;
    let renderer = null;
    try {
        const canvas = document.createElement('canvas');
        renderer = new Renderer(
            canvas,
            -STAGE_WIDTH / 2,
            STAGE_WIDTH / 2,
            -STAGE_HEIGHT / 2,
            STAGE_HEIGHT / 2
        );
        vm.setStageSize(STAGE_WIDTH, STAGE_HEIGHT);
        vm.attachRenderer(renderer);
        vm.setVideoProvider(new VideoProvider());
        vm.attachV2BitmapAdapter(new V2BitmapAdapter());
        renderer.draw();
    } catch (e) {
        renderer = null;
    }
    return renderer;
};

export default ensureRenderer;
