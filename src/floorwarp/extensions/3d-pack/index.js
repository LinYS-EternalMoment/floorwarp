/**
 * FloorWarp 3D 扩展包（v1.1.5）：10 个主题 × 10 个扩展 = 100 个真实可用的 3D 扩展。
 * 每个扩展都由声明式规格 + 工厂生成，积木调用真实引擎 API / 世界设置 / 粒子 / Web Audio。
 */
import createExtension from './factory.js';
import shapes from './specs/shapes.js';
import materials from './specs/materials.js';
import motion from './specs/motion.js';
import camera from './specs/camera.js';
import lighting from './specs/lighting.js';
import physics from './specs/physics.js';
import particles from './specs/particles.js';
import world from './specs/world.js';
import interaction from './specs/interaction.js';
import utility from './specs/utility.js';

const withGroup = (list, group, file) => list.map(spec => ({...spec, group, sourceFile: `3d-pack/specs/${file}`}));

export const PACK_SPECS = [
    ...withGroup(shapes, '3D 形状', 'shapes'),
    ...withGroup(materials, '3D 材质', 'materials'),
    ...withGroup(motion, '3D 运动', 'motion'),
    ...withGroup(camera, '3D 镜头', 'camera'),
    ...withGroup(lighting, '3D 光照', 'lighting'),
    ...withGroup(physics, '3D 物理', 'physics'),
    ...withGroup(particles, '3D 粒子', 'particles'),
    ...withGroup(world, '3D 世界', 'world'),
    ...withGroup(interaction, '3D 交互', 'interaction'),
    ...withGroup(utility, '3D 工具', 'utility')
];

export const PACK_SOURCE_BY_ID = Object.fromEntries(PACK_SPECS.map(spec => [spec.id, spec.sourceFile]));

export const PACK_CATALOG = PACK_SPECS.map(spec => ({
    id: spec.id,
    name: spec.name,
    group: spec.group,
    desc: spec.desc,
    color: spec.color
}));

export const PACK_GROUPS = [...new Set(PACK_SPECS.map(spec => spec.group))];

export const registerPackExtensions = vm => {
    if (!vm || !vm.extensionManager || typeof vm.extensionManager.addBuiltinExtension !== 'function') return;
    for (const spec of PACK_SPECS) {
        vm.extensionManager.addBuiltinExtension(spec.id, createExtension(spec));
    }
};

export default PACK_SPECS;
