import BlockType from 'scratch-vm/src/extension-support/block-type.js';
import ArgumentType from 'scratch-vm/src/extension-support/argument-type.js';

import {
    create3DSprite,
    engineApi,
    getVm,
    makeIcon,
    patchOverrides,
    patchWorld
} from '../_bridge.js';

const iconURI = makeIcon('#8b5cf6', '▣');

/** 模板配方：纯数据，便于单测与扩展 */
export const TEMPLATE_RECIPES = {
    platformer: {
        name: '平台跳跃',
        world: {skyTop: '#4aa8ff', skyBottom: '#dff0ff', groundVisible: true, groundY: -1, cameraDistance: 10, cameraPitch: 15},
        objects: [
            {name: '玩家', shape: 'cube', x: 0, y: 0, z: 0, color: '#60a5fa', physics: true, ground: -1},
            {name: '起始平台', shape: 'cube', x: 0, y: -1.5, z: 0, color: '#4ade80', scale: 2.5},
            {name: '浮空平台 A', shape: 'cube', x: 3, y: 0.5, z: -1, color: '#fbbf24', scale: 1.6},
            {name: '浮空平台 B', shape: 'cube', x: 6, y: 2, z: -2, color: '#fbbf24', scale: 1.6},
            {name: '金币', shape: 'sphere', x: 3, y: 2.2, z: -1, color: '#facc15', scale: 0.5}
        ]
    },
    fps: {
        name: '第一人称漫游',
        world: {skyTop: '#1e3a8a', skyBottom: '#93c5fd', groundVisible: true, groundY: -1, cameraFree: true, cameraPos: [0, 0.5, 2], cameraTarget: [0, 0.5, -4]},
        objects: [
            {name: '立柱 A', shape: 'cylinder', x: -2, y: 0, z: -3, color: '#94a3b8'},
            {name: '立柱 B', shape: 'cylinder', x: 2, y: 0, z: -3, color: '#94a3b8'},
            {name: '目标球', shape: 'sphere', x: 0, y: 0, z: -6, color: '#f43f5e'}
        ]
    },
    physicsBall: {
        name: '物理弹球',
        world: {skyTop: '#0f172a', skyBottom: '#1e293b', groundVisible: true, groundY: -2, cameraDistance: 12, cameraPitch: 20, worldGravity: 12},
        objects: [
            {name: '弹球', shape: 'sphere', x: 0, y: 4, z: 0, color: '#38bdf8', physics: true, bounce: 0.85, ground: -2},
            {name: '斜坡', shape: 'cube', x: 0, y: -2, z: 0, color: '#64748b', scale: 3},
            {name: '障碍 A', shape: 'cube', x: -3, y: -1, z: 1, color: '#f59e0b'},
            {name: '障碍 B', shape: 'cube', x: 3, y: -1, z: -1, color: '#f59e0b'}
        ]
    },
    solar: {
        name: '太阳系旋转',
        world: {skyTop: '#02040d', skyBottom: '#0b1430', groundVisible: false, cameraDistance: 14, cameraPitch: 25, ambient: 0.35},
        objects: [
            {name: '太阳', shape: 'sphere', x: 0, y: 0, z: 0, color: '#fbbf24', scale: 2},
            {name: '水星', shape: 'sphere', x: 3, y: 0, z: 0, color: '#a8a29e', scale: 0.4},
            {name: '地球', shape: 'sphere', x: 5, y: 0, z: 1, color: '#3b82f6', scale: 0.6},
            {name: '火星', shape: 'sphere', x: 7, y: 0, z: -1, color: '#ef4444', scale: 0.5},
            {name: '光环球', shape: 'torus', x: 9, y: 0, z: 2, color: '#c084fc', scale: 0.8}
        ]
    },
    maze: {
        name: '迷宫探索',
        world: {skyTop: '#111827', skyBottom: '#374151', groundVisible: true, groundY: -1, cameraDistance: 12, cameraPitch: 40},
        objects: [
            {name: '探索者', shape: 'sphere', x: -3, y: 0, z: -3, color: '#22d3ee', physics: true, ground: -1},
            {name: '墙 1', shape: 'cube', x: -1, y: 0, z: -3, color: '#64748b', scale: 1},
            {name: '墙 2', shape: 'cube', x: -1, y: 0, z: -1, color: '#64748b', scale: 1},
            {name: '墙 3', shape: 'cube', x: 2, y: 0, z: -1, color: '#64748b', scale: 1},
            {name: '出口', shape: 'cylinder', x: 3, y: 0, z: -3, color: '#4ade80'}
        ]
    },
    gallery: {
        name: '3D 几何展厅',
        world: {skyTop: '#e0e7ff', skyBottom: '#f8fafc', groundVisible: true, groundY: -1, cameraDistance: 12, cameraPitch: 18},
        objects: [
            {name: '立方体', shape: 'cube', x: -4, y: 0, z: 0, color: '#ff4c4c'},
            {name: '球体', shape: 'sphere', x: -2, y: 0, z: 0, color: '#38bdf8'},
            {name: '圆柱', shape: 'cylinder', x: 0, y: 0, z: 0, color: '#f59e0b'},
            {name: '圆环', shape: 'torus', x: 2, y: 0, z: 0, color: '#f43f5e'},
            {name: '圆锥', shape: 'cone', x: 4, y: 0, z: 0, color: '#22c55e'}
        ]
    }
};

const applyObjectSpec = (vm, spec, index) => {
    const name = spec.name || `3D 模板物体 ${index + 1}`;
    return create3DSprite(vm, {shape: spec.shape || 'cube', name}).then(target => {
        engineApi.setPosition(vm, target, spec.x || 0, spec.y || 0, spec.z || 0);
        if (spec.scale && spec.scale !== 1) engineApi.setScale3D(vm, target, spec.scale * 100);
        if (spec.color) engineApi.setColor(vm, target, spec.color);
        if (spec.physics) {
            engineApi.setPhysics(vm, target, 'on');
            if (spec.bounce != null) engineApi.setBounce(vm, target, spec.bounce);
            if (spec.ground != null) engineApi.setGround(vm, target, spec.ground);
        }
        return target;
    });
};

/** 应用模板：返回创建的 3D 角色数量 */
export const applyTemplate = async (vm, key) => {
    const recipe = TEMPLATE_RECIPES[key] || TEMPLATE_RECIPES.gallery;
    if (!vm || !vm.runtime) return 0;
    patchWorld(recipe.world, vm);
    if (recipe.world && recipe.world.cameraFree) {
        patchOverrides({cameraFree: true});
    }
    let created = 0;
    for (let i = 0; i < recipe.objects.length; i++) {
        try {
            await applyObjectSpec(vm, recipe.objects[i], i);
            created += 1;
        } catch (e) {
            // 单个物体创建失败不影响后续模板内容
        }
    }
    vm.emitTargetsUpdate && vm.emitTargetsUpdate();
    return created;
};

class Fw3DTemplatesExtension {
    getInfo () {
        return {
            id: 'fw3DTemplates',
            name: '3D 模板库',
            color1: '#8b5cf6',
            color2: '#7c3aed',
            color3: '#6d28d9',
            menuIconURI: iconURI,
            blockIconURI: iconURI,
            menus: {
                template: {
                    acceptReporters: true,
                    items: Object.keys(TEMPLATE_RECIPES).map(key => ({text: TEMPLATE_RECIPES[key].name, value: key}))
                },
                shape: {
                    acceptReporters: true,
                    items: [
                        {text: '立方体', value: 'cube'}, {text: '球体', value: 'sphere'},
                        {text: '圆柱', value: 'cylinder'}, {text: '圆锥', value: 'cone'},
                        {text: '圆环', value: 'torus'}, {text: '平面', value: 'plane'}
                    ]
                }
            },
            blocks: [
                {opcode: 'loadTemplate', text: '3D 载入模板 [TEMPLATE]', blockType: BlockType.COMMAND,
                    arguments: {TEMPLATE: {type: ArgumentType.STRING, menu: 'template', defaultValue: 'platformer'}}},
                {opcode: 'spawnShape', text: '3D 新建 [SHAPE] 于 x:[X] y:[Y] z:[Z] 颜色 [COLOR]', blockType: BlockType.COMMAND,
                    arguments: {
                        SHAPE: {type: ArgumentType.STRING, menu: 'shape', defaultValue: 'cube'},
                        X: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Y: {type: ArgumentType.NUMBER, defaultValue: 0},
                        Z: {type: ArgumentType.NUMBER, defaultValue: 0},
                        COLOR: {type: ArgumentType.COLOR, defaultValue: '#ff4c4c'}
                    }},
                {opcode: 'templateCount', text: '3D 可用模板数量', blockType: BlockType.REPORTER}
            ]
        };
    }
    loadTemplate (args) { return applyTemplate(getVm(), args.TEMPLATE); }
    spawnShape (args) {
        const vm = getVm();
        if (!vm || !vm.runtime) return;
        return create3DSprite(vm, {shape: args.SHAPE || 'cube', name: `3D ${args.SHAPE || 'cube'}`}).then(target => {
            engineApi.setPosition(vm, target, args.X, args.Y, args.Z);
            if (args.COLOR) engineApi.setColor(vm, target, String(args.COLOR));
            vm.emitTargetsUpdate && vm.emitTargetsUpdate();
            return target;
        });
    }
    templateCount () { return Object.keys(TEMPLATE_RECIPES).length; }
}

export default Fw3DTemplatesExtension;
