import {
    api, C, clamp, cmd, defineExt, forEach3D, menu,
    N, pickTarget, rep, S, spawn3D, toNumber, worldPatch
} from '../helpers.js';

const SHAPES = [
    ['立方体', 'cube'], ['球体', 'sphere'], ['圆柱', 'cylinder'],
    ['圆锥', 'cone'], ['圆环', 'torus'], ['平面', 'plane']
];

export default [
    defineExt('fwPackPrimitives', '3D 几何体工厂', '一次生成常见 3D 基础几何体并设定尺寸与颜色', '◼', '#855cd6', [
        cmd('makePrimitive', '3D 新建 [SHAPE] 于 x:[X] y:[Y] z:[Z] 大小 [SIZE] 颜色 [COLOR]',
            {SHAPE: S('cube', 'shape'), X: N(0), Y: N(0), Z: N(0), SIZE: N(1), COLOR: C('#a78bfa')},
            (_, a) => spawn3D(`3D ${a.SHAPE}`, a.SHAPE, a.X, a.Y, a.Z, a.COLOR, a.SIZE)),
        cmd('makeCube', '3D 新建立方体 边长 [SIZE] 颜色 [COLOR]',
            {SIZE: N(1), COLOR: C('#60a5fa')},
            (_, a) => spawn3D('3D 立方体', 'cube', 0, 0, 0, a.COLOR, a.SIZE)),
        cmd('makeSphere', '3D 新建球体 半径 [SIZE] 颜色 [COLOR]',
            {SIZE: N(0.6), COLOR: C('#f472b6')},
            (_, a) => spawn3D('3D 球体', 'sphere', 0, 0, 0, a.COLOR, a.SIZE)),
        rep('primitiveCount', '3D 场景中物体总数', {}, () => forEach3D(() => {}))
    ], {menus: {shape: menu('shape', SHAPES)}}),

    defineExt('fwPackShapeKit', '3D 形体拼装', '组合多个几何体拼成机器人、树木、车辆与房屋', '🧩', '#7c3aed', [
        cmd('buildRobot', '3D 拼装机器人于 x:[X] y:[Y] z:[Z] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), COLOR: C('#38bdf8')},
            (_, a) => {
                const x = toNumber(a.X), y = toNumber(a.Y), z = toNumber(a.Z);
                spawn3D('机器人身体', 'cube', x, y, z, a.COLOR, 1);
                spawn3D('机器人头部', 'cube', x, y + 1, z, a.COLOR, 0.6);
                spawn3D('机器人左臂', 'cylinder', x - 0.8, y, z, '#94a3b8', 0.5);
                spawn3D('机器人右臂', 'cylinder', x + 0.8, y, z, '#94a3b8', 0.5);
                spawn3D('机器人左腿', 'cylinder', x - 0.35, y - 1, z, '#64748b', 0.5);
                spawn3D('机器人右腿', 'cylinder', x + 0.35, y - 1, z, '#64748b', 0.5);
            }),
        cmd('buildTree', '3D 拼装树木于 x:[X] y:[Y] z:[Z]',
            {X: N(0), Y: N(0), Z: N(0)},
            (_, a) => {
                const x = toNumber(a.X), y = toNumber(a.Y), z = toNumber(a.Z);
                spawn3D('树干', 'cylinder', x, y, z, '#92400e', 0.7);
                spawn3D('树冠', 'cone', x, y + 1.4, z, '#22c55e', 1.6);
            }),
        cmd('buildHouse', '3D 拼装房屋于 x:[X] y:[Y] z:[Z]',
            {X: N(0), Y: N(0), Z: N(0)},
            (_, a) => {
                const x = toNumber(a.X), y = toNumber(a.Y), z = toNumber(a.Z);
                spawn3D('房屋墙体', 'cube', x, y, z, '#fef3c7', 2);
                spawn3D('房屋屋顶', 'cone', x, y + 1.6, z, '#ef4444', 2.2);
                spawn3D('房门', 'cube', x, y - 0.5, z + 1.05, '#78350f', 0.6);
            }),
        cmd('buildCar', '3D 拼装小车于 x:[X] y:[Y] z:[Z] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), COLOR: C('#ef4444')},
            (_, a) => {
                const x = toNumber(a.X), y = toNumber(a.Y), z = toNumber(a.Z);
                spawn3D('车身', 'cube', x, y, z, a.COLOR, 1.4);
                spawn3D('车顶', 'cube', x, y + 0.6, z - 0.2, '#bae6fd', 0.8);
                [[-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]].forEach(([dx, dz], i) =>
                    spawn3D(`车轮${i + 1}`, 'cylinder', x + dx, y - 0.6, z + dz, '#1e293b', 0.35));
            })
    ]),

    defineExt('fwPackArray', '3D 阵列复制', '沿直线、环形、网格批量生成 3D 物体阵列', '▦', '#6d28d9', [
        cmd('lineArray', '3D 直线阵列 [SHAPE] 数量 [COUNT] 间距 [GAP] 颜色 [COLOR]',
            {SHAPE: S('cube', 'shape'), COUNT: N(5), GAP: N(1.2), COLOR: C('#a78bfa')},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 5)), 1, 40);
                for (let i = 0; i < n; i++) spawn3D(`阵列${i + 1}`, a.SHAPE, (i - (n - 1) / 2) * toNumber(a.GAP, 1.2), 0, 0, a.COLOR, 0.6);
            }),
        cmd('ringArray', '3D 环形阵列 [SHAPE] 数量 [COUNT] 半径 [RADIUS] 颜色 [COLOR]',
            {SHAPE: S('sphere', 'shape'), COUNT: N(8), RADIUS: N(3), COLOR: C('#38bdf8')},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 8)), 2, 48);
                const r = toNumber(a.RADIUS, 3);
                for (let i = 0; i < n; i++) {
                    const angle = (i / n) * Math.PI * 2;
                    spawn3D(`环阵${i + 1}`, a.SHAPE, Math.cos(angle) * r, 0, Math.sin(angle) * r, a.COLOR, 0.5);
                }
            }),
        cmd('gridArray', '3D 网格阵列 [SHAPE] 行列 [ROWS]×[COLS] 间距 [GAP]',
            {SHAPE: S('cube', 'shape'), ROWS: N(3), COLS: N(3), GAP: N(1.2)},
            (_, a) => {
                const rows = clamp(Math.round(toNumber(a.ROWS, 3)), 1, 12);
                const cols = clamp(Math.round(toNumber(a.COLS, 3)), 1, 12);
                const gap = toNumber(a.GAP, 1.2);
                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        spawn3D(`格阵${r}-${c}`, a.SHAPE, (c - (cols - 1) / 2) * gap, 0, (r - (rows - 1) / 2) * gap, '#c084fc', 0.45);
                    }
                }
            })
    ], {menus: {shape: menu('shape', SHAPES)}}),

    defineExt('fwPackMirror', '3D 对称镜像', '按 X/Y/Z 平面镜像复制 3D 角色与位置', '🪞', '#8b5cf6', [
        cmd('mirrorX', '3D 沿 X 轴镜像复制当前角色', {}, () => {
            const t = pickTarget();
            if (!t) return;
            const p = api('getPosition', t);
            spawn3D(`${t.sprite.name} 镜像X`, 'cube', -toNumber(p && p.x), toNumber(p && p.y), toNumber(p && p.z), api('getColor', t), 1);
        }),
        cmd('mirrorY', '3D 沿地面镜像复制当前角色', {}, () => {
            const t = pickTarget();
            if (!t) return;
            const p = api('getPosition', t);
            spawn3D(`${t.sprite.name} 镜像Y`, 'cube', toNumber(p && p.x), -toNumber(p && p.y), toNumber(p && p.z), api('getColor', t), 1);
        }),
        cmd('mirrorZ', '3D 沿 Z 轴镜像复制当前角色', {}, () => {
            const t = pickTarget();
            if (!t) return;
            const p = api('getPosition', t);
            spawn3D(`${t.sprite.name} 镜像Z`, 'cube', toNumber(p && p.x), toNumber(p && p.y), -toNumber(p && p.z), api('getColor', t), 1);
        }),
        rep('mirrorPosX', '3D 当前角色 X 镜像坐标', {}, () => {
            const p = api('getPosition', pickTarget());
            return -toNumber(p && p.x);
        })
    ]),

    defineExt('fwPackArchitecture', '3D 建筑构件', '快速生成墙、柱、楼梯、拱门、桥梁与围栏', '🏛', '#6366f1', [
        cmd('makeWall', '3D 建墙 长 [LEN] 高 [HEIGHT] 于 x:[X] z:[Z] 颜色 [COLOR]',
            {LEN: N(4), HEIGHT: N(2), X: N(0), Z: N(0), COLOR: C('#94a3b8')},
            (_, a) => spawn3D('3D 墙体', 'cube', a.X, toNumber(a.HEIGHT) / 2, a.Z, a.COLOR, toNumber(a.LEN) / 2)),
        cmd('makePillar', '3D 建柱 高 [HEIGHT] 于 x:[X] z:[Z]',
            {HEIGHT: N(3), X: N(0), Z: N(0)},
            (_, a) => spawn3D('3D 立柱', 'cylinder', a.X, toNumber(a.HEIGHT) / 2, a.Z, '#cbd5e1', toNumber(a.HEIGHT) / 2)),
        cmd('makeStairs', '3D 建楼梯 [STEPS] 级 于 x:[X] z:[Z]',
            {STEPS: N(5), X: N(0), Z: N(0)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.STEPS, 5)), 1, 20);
                for (let i = 0; i < n; i++) spawn3D(`台阶${i + 1}`, 'cube', toNumber(a.X), i * 0.3 + 0.15, toNumber(a.Z) + i * 0.6, '#fbbf24', 0.6);
            }),
        cmd('makeArch', '3D 建拱门 于 x:[X] z:[Z]',
            {X: N(0), Z: N(0)},
            (_, a) => {
                spawn3D('拱门左柱', 'cylinder', toNumber(a.X) - 1.5, 1.5, a.Z, '#e2e8f0', 0.5);
                spawn3D('拱门右柱', 'cylinder', toNumber(a.X) + 1.5, 1.5, a.Z, '#e2e8f0', 0.5);
                spawn3D('拱门顶梁', 'cube', a.X, 3, a.Z, '#e2e8f0', 1.8);
            })
    ]),

    defineExt('fwPackNature', '3D 自然景观', '生成山丘、瀑布、仙人掌、岩石与湖泊组合', '🌲', '#16a34a', [
        cmd('makeMountain', '3D 建山峰 高 [HEIGHT] 于 x:[X] z:[Z]',
            {HEIGHT: N(3), X: N(0), Z: N(0)},
            (_, a) => spawn3D('3D 山峰', 'cone', a.X, toNumber(a.HEIGHT) / 2, a.Z, '#64748b', toNumber(a.HEIGHT) / 1.4)),
        cmd('makeRock', '3D 建岩石 于 x:[X] y:[Y] z:[Z] 大小 [SIZE]',
            {X: N(0), Y: N(0), Z: N(0), SIZE: N(1)},
            (_, a) => spawn3D('3D 岩石', 'cube', a.X, a.Y, a.Z, '#78716c', a.SIZE)),
        cmd('makeCactus', '3D 建仙人掌 于 x:[X] z:[Z]',
            {X: N(0), Z: N(0)},
            (_, a) => {
                spawn3D('仙人掌主干', 'cylinder', a.X, 1, a.Z, '#15803d', 0.7);
                spawn3D('仙人掌左臂', 'cylinder', toNumber(a.X) - 0.5, 1.2, a.Z, '#22c55e', 0.35);
                spawn3D('仙人掌右臂', 'cylinder', toNumber(a.X) + 0.5, 0.9, a.Z, '#22c55e', 0.35);
            }),
        cmd('makeLake', '3D 建湖泊 半径 [RADIUS] 于 z:[Z]',
            {RADIUS: N(4), Z: N(0)},
            (_, a) => spawn3D('3D 湖泊', 'cylinder', 0, -0.15, a.Z, '#38bdf8', toNumber(a.RADIUS)))
    ]),

    defineExt('fwPackProps', '3D 道具装备', '生成宝箱、金币、盾牌、钥匙、药水与旗帜', '🎒', '#f59e0b', [
        cmd('makeChest', '3D 建宝箱 于 x:[X] y:[Y] z:[Z]',
            {X: N(0), Y: N(0), Z: N(0)},
            (_, a) => {
                spawn3D('宝箱箱体', 'cube', a.X, a.Y, a.Z, '#b45309', 0.8);
                spawn3D('宝箱锁扣', 'cube', a.X, toNumber(a.Y) + 0.4, toNumber(a.Z) + 0.42, '#facc15', 0.2);
            }),
        cmd('makeCoin', '3D 建金币 于 x:[X] y:[Y] z:[Z]',
            {X: N(0), Y: N(1), Z: N(0)},
            (_, a) => spawn3D('3D 金币', 'cylinder', a.X, a.Y, a.Z, '#facc15', 0.35)),
        cmd('makePotion', '3D 建药水 于 x:[X] y:[Y] z:[Z] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), COLOR: C('#ec4899')},
            (_, a) => spawn3D('3D 药水', 'sphere', a.X, a.Y, a.Z, a.COLOR, 0.35)),
        cmd('makeFlag', '3D 建旗帜 于 x:[X] z:[Z] 颜色 [COLOR]',
            {X: N(0), Z: N(0), COLOR: C('#ef4444')},
            (_, a) => {
                spawn3D('旗杆', 'cylinder', a.X, 1.5, a.Z, '#94a3b8', 0.4);
                spawn3D('旗面', 'cube', toNumber(a.X) + 0.6, 2.4, a.Z, a.COLOR, 0.7);
            })
    ]),

    defineExt('fwPackSignage', '3D 文字标牌', '在 3D 场景中放标牌、路标与悬浮标签', '🪧', '#0ea5e9', [
        cmd('showLabel', '3D 给当前角色显示标签 [TEXT]',
            {TEXT: S('Hello FloorWarp')}, (_, a) => api('setLabel3D', a.TEXT)),
        cmd('showLabelAt', '3D 在 x:[X] y:[Y] z:[Z] 显示标牌 [TEXT]',
            {X: N(0), Y: N(1), Z: N(0), TEXT: S('标志')},
            (_, a) => {
                spawn3D(`标牌-${a.TEXT}`, 'cube', a.X, a.Y, a.Z, '#0f172a', 0.8);
                api('setLabel3D', a.TEXT);
            }),
        cmd('clearLabels', '3D 清除所有标签', {}, () => api('clearLabel3D')),
        rep('getLabel', '3D 当前角色标签文字', {}, () => api('getLabel3D') || '')
    ]),

    defineExt('fwPackVoxel', '3D 体素工坊', '按坐标放置/移除体素方块，搭建像素立体场景', '🧱', '#14b8a6', [
        cmd('placeVoxel', '3D 放置体素 x:[X] y:[Y] z:[Z] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), COLOR: C('#14b8a6')},
            (_, a) => spawn3D(`体素 ${a.X},${a.Y},${a.Z}`, 'cube', a.X, a.Y, a.Z, a.COLOR, 0.5)),
        cmd('voxelFloor', '3D 铺体素地板 [SIZE]×[SIZE] 颜色 [COLOR]',
            {SIZE: N(4), COLOR: C('#5eead4')},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.SIZE, 4)), 1, 10);
                for (let x = 0; x < n; x++) {
                    for (let z = 0; z < n; z++) {
                        spawn3D(`地板${x}-${z}`, 'cube', x - n / 2, -0.3, z - n / 2, a.COLOR, 0.5);
                    }
                }
            }),
        cmd('voxelTower', '3D 建体素塔 高 [HEIGHT] 颜色 [COLOR]',
            {HEIGHT: N(5), COLOR: C('#2dd4bf')},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.HEIGHT, 5)), 1, 20);
                for (let y = 0; y < n; y++) spawn3D(`塔块${y}`, 'cube', 0, y * 0.5, 0, a.COLOR, 0.5);
            }),
        rep('voxelCount', '3D 体素/角色总数', {}, () => forEach3D(() => {}))
    ]),

    defineExt('fwPackTerrainTiles', '3D 地形块', '按高度与颜色拼接地形块、台阶与斜坡', '⛰', '#84cc16', [
        cmd('placeTile', '3D 地形块 x:[X] y:[Y] z:[Z] 高度 [H] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), H: N(1), COLOR: C('#84cc16')},
            (_, a) => spawn3D('地形块', 'cube', a.X, a.Y, a.Z, a.COLOR, toNumber(a.H) / 2)),
        cmd('randomTerrain', '3D 随机地形 [SIZE]×[SIZE] 起伏 [AMP]',
            {SIZE: N(5), AMP: N(1.5)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.SIZE, 5)), 2, 10);
                const amp = toNumber(a.AMP, 1.5);
                for (let x = 0; x < n; x++) {
                    for (let z = 0; z < n; z++) {
                        const h = (Math.sin(x * 0.9) + Math.cos(z * 0.9) + Math.random()) * amp * 0.35;
                        spawn3D(`地形${x}-${z}`, 'cube', x - n / 2, h, z - n / 2, h > 0.5 ? '#a3e635' : '#4ade80', 0.55);
                    }
                }
            }),
        cmd('flatGround', '3D 设置平坦地面高度 [Y] 颜色 [COLOR]',
            {Y: N(-1), COLOR: C('#22c55e')},
            (_, a) => worldPatch({groundVisible: true, groundY: toNumber(a.Y), groundColor: a.COLOR}))
    ])
];
