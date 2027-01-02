import {
    api, bool, C, clamp, cmd, defineExt, forEach3D, isOn, menu,
    N, overrideGet, rep, S, spawn3D, toNumber, worldPatch
} from '../helpers.js';

export default [
    defineExt('fwPackWorldInfo', '3D 世界信息', '读取世界帧率、时间步长与角色数量', '🌍', '#0ea5e9', [
        rep('fps', '3D 当前帧率', {}, () => Math.round(toNumber(api('getFps')))),
        rep('delta', '3D 帧间隔（秒）', {}, () => toNumber(api('getDeltaTime'))),
        rep('worldStats', '3D 世界运行统计 JSON', {}, () => JSON.stringify(api('getMonitorStats') || {})),
        rep('objectCount', '3D 场景中角色数量', {}, () => forEach3D(() => {}))
    ]),

    defineExt('fwPackGrid', '3D 网格地板', '生成棋盘格、坐标网格与边界围栏', '▦', '#64748b', [
        cmd('checkerFloor', '3D 铺设 [SIZE]×[SIZE] 棋盘格',
            {SIZE: N(4)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.SIZE, 4)), 2, 10);
                for (let x = 0; x < n; x++) {
                    for (let z = 0; z < n; z++) {
                        spawn3D(`棋盘${x}-${z}`, 'cube', x - n / 2, -0.4, z - n / 2, (x + z) % 2 ? '#1e293b' : '#e2e8f0', 0.5);
                    }
                }
            }),
        cmd('makeFence', '3D 围栏 半径 [R] 段数 [COUNT]',
            {R: N(5), COUNT: N(12)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 12)), 4, 32);
                const r = toNumber(a.R, 5);
                for (let i = 0; i < n; i++) {
                    const ang = i / n * Math.PI * 2;
                    spawn3D(`围栏${i}`, 'cylinder', Math.cos(ang) * r, 0.5, Math.sin(ang) * r, '#94a3b8', 0.4);
                }
            }),
        cmd('groundLine', '3D 地面高度 [Y]', {Y: N(-1)}, (_, a) => worldPatch({groundY: toNumber(a.Y), groundVisible: true}))
    ]),

    defineExt('fwPackPathBuilder', '3D 路径建造', '沿点列铺路、建桥、画轨迹方块', '🛤', '#d97706', [
        cmd('buildRoad', '3D 铺直路 长度 [LEN] 宽 [WIDTH] 颜色 [COLOR]',
            {LEN: N(8), WIDTH: N(1.2), COLOR: C('#475569')},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.LEN, 8)), 1, 30);
                for (let i = 0; i < n; i++) {
                    spawn3D(`路面${i}`, 'cube', i - n / 2, -0.35, 0, a.COLOR, toNumber(a.WIDTH, 1.2) / 2);
                }
            }),
        cmd('buildBridge', '3D 建拱桥 跨度 [SPAN]', {SPAN: N(6)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.SPAN, 6)), 3, 20);
                for (let i = 0; i < n; i++) {
                    const k = i / (n - 1);
                    const y = Math.sin(k * Math.PI) * 1.5;
                    spawn3D(`桥板${i}`, 'cube', i - n / 2, y, 0, '#b45309', 0.6);
                }
            }),
        cmd('waypoint', '3D 路标 x:[X] y:[Y] z:[Z] 颜色 [COLOR]',
            {X: N(0), Y: N(0), Z: N(0), COLOR: C('#facc15')},
            (_, a) => spawn3D('路标', 'sphere', a.X, a.Y, a.Z, a.COLOR, 0.3))
    ]),

    defineExt('fwPackLevelBuilder', '3D 关卡搭建', '一键生成跑酷、迷宫、竞技场与收集关卡', '🏗', '#8b5cf6', [
        cmd('buildParkour', '3D 生成跑酷关卡 [COUNT] 个平台',
            {COUNT: N(6)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 6)), 2, 20);
                for (let i = 0; i < n; i++) {
                    spawn3D(`跑酷平台${i}`, 'cube', i * 2.2, Math.sin(i * 0.7) * 0.8, 0, '#fbbf24', 0.8);
                }
            }),
        cmd('buildArena', '3D 生成圆形竞技场 半径 [R]', {R: N(6)},
            (_, a) => {
                const r = toNumber(a.R, 6);
                spawn3D('竞技场地面', 'cylinder', 0, -0.3, 0, '#475569', r);
                for (let i = 0; i < 12; i++) {
                    const ang = i / 12 * Math.PI * 2;
                    spawn3D(`竞技场围墙${i}`, 'cube', Math.cos(ang) * r, 0.6, Math.sin(ang) * r, '#64748b', 0.8);
                }
            }),
        cmd('buildCollectibles', '3D 散布 [COUNT] 个金币', {COUNT: N(8)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 8)), 1, 30);
                for (let i = 0; i < n; i++) {
                    spawn3D(`金币${i}`, 'sphere', (Math.random() - 0.5) * 8, 0.8 + Math.random() * 2, (Math.random() - 0.5) * 8, '#facc15', 0.35);
                }
            })
    ]),

    defineExt('fwPackWater', '3D 水面与湖泊', '创建水面、涟漪与泳池边界', '🌊', '#0284c7', [
        cmd('makeWater', '3D 水面 大小 [SIZE] 颜色 [COLOR]',
            {SIZE: N(6), COLOR: C('#38bdf8')},
            (_, a) => spawn3D('3D 水面', 'cylinder', 0, -0.2, 0, a.COLOR, toNumber(a.SIZE, 6))),
        cmd('makePool', '3D 泳池 长 [LEN] 宽 [WIDTH]',
            {LEN: N(5), WIDTH: N(4)},
            (_, a) => {
                const l = toNumber(a.LEN, 5), w = toNumber(a.WIDTH, 4);
                spawn3D('泳池水面', 'cube', 0, -0.25, 0, '#38bdf8', Math.max(l, w) / 2);
                spawn3D('泳池边左', 'cube', -l / 2, 0, 0, '#e2e8f0', 0.4);
                spawn3D('泳池边右', 'cube', l / 2, 0, 0, '#e2e8f0', 0.4);
            }),
        cmd('ripple', '3D 水面涟漪粒子', {}, (_, __) => {
            const p = api('getPosition');
            const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
            if (!vm) return;
            if (!Array.isArray(vm.fwParticles)) vm.fwParticles = [];
            const x = toNumber(p && p.x), z = toNumber(p && p.z);
            for (let i = 0; i < 18; i++) {
                const a = i / 18 * Math.PI * 2;
                vm.fwParticles.push({
                    x: x + Math.cos(a) * 0.5, y: -0.1, z: z + Math.sin(a) * 0.5,
                    vx: Math.cos(a) * 1.4, vy: 0.5, vz: Math.sin(a) * 1.4,
                    color: '#bae6fd', size: 0.05, life: 0.9, maxLife: 0.9
                });
            }
        })
    ]),

    defineExt('fwPackWorldBounds', '3D 世界边界', '设置可见地面、背景色与边界限制', '🗺', '#10b981', [
        cmd('setBounds', '3D 地面开关 [MODE] 高度 [Y]',
            {MODE: S('on', 'onOff'), Y: N(-1)},
            (_, a) => worldPatch({groundVisible: isOn(a.MODE), groundY: toNumber(a.Y)})),
        cmd('setWorldColor', '3D 世界背景 [COLOR]', {COLOR: C('#0f172a')}, (_, a) => api('setBackgroundColor', a.COLOR)),
        cmd('clearWorldColor', '3D 恢复默认世界背景', {}, () => api('clearBackgroundColor')),
        bool('groundVisible', '3D 地面可见？', {}, () => overrideGet('groundVisible') !== false)
    ]),

    defineExt('fwPackInstances', '3D 模型管理', '切换模型、克隆、删除与读取模型数量', '📦', '#6366f1', [
        cmd('nextModel', '3D 切换下一个模型', {}, () => api('nextModel')),
        cmd('cloneModel', '3D 克隆当前模型', {}, () => api('cloneModel3D')),
        cmd('deleteModel', '3D 删除当前模型', {}, () => api('deleteModel3D')),
        cmd('addPart', '3D 给当前角色添加部件 [SHAPE]',
            {SHAPE: S('cube', 'shape')},
            (_, a) => api('addPart', a.SHAPE)),
        rep('modelCount', '3D 当前模型数量', {}, () => toNumber(api('getModelCount')))
    ], {menus: {shape: menu('shape', [
        ['立方体', 'cube'], ['球体', 'sphere'], ['圆柱', 'cylinder'], ['圆锥', 'cone'], ['圆环', 'torus']
    ]).shape}}),

    defineExt('fwPackScenePresets', '3D 场景预设', '一键搭建空旷草原、赛博城市、星空与展厅', '🏞', '#0f766e', [
        cmd('scene', '3D 场景 [SCENE]', {SCENE: S('meadow', 'scene')}, (_, a) => {
            const scenes = {
                meadow: {skyTop: '#4aa8ff', skyBottom: '#dff0ff', groundVisible: true, groundY: -1},
                cyber: {skyTop: '#16082e', skyBottom: '#7b2ff7', fog: true, fogColor: '#5b21b6'},
                space: {skyTop: '#02040d', skyBottom: '#0b1430', groundVisible: false},
                studio: {skyTop: '#e2e8f0', skyBottom: '#f8fafc', groundVisible: true, groundY: -1}
            };
            worldPatch(scenes[a.SCENE] || scenes.meadow);
            if (a.SCENE === 'cyber') {
                spawn3D('霓虹塔 A', 'cube', -3, 1, -2, '#c084fc', 2);
                spawn3D('霓虹塔 B', 'cube', 3, 1.5, -3, '#38bdf8', 2.5);
            }
            if (a.SCENE === 'space') {
                spawn3D('星球', 'sphere', 0, 0, -3, '#f59e0b', 2.5);
            }
        }),
        cmd('clearOverrides', '3D 恢复默认天空与雾', {}, () => worldPatch({
            skyTop: '#4aa8ff', skyBottom: '#dff0ff', fog: false, groundVisible: true, groundY: -1
        })),
        rep('sceneFps', '3D 场景帧率', {}, () => Math.round(toNumber(api('getFps'))))
    ], {menus: {scene: menu('scene', [
        ['草原', 'meadow'], ['赛博城市', 'cyber'], ['星空', 'space'], ['摄影棚', 'studio']
    ]).scene}}),

    defineExt('fwPackNavMesh', '3D 航点与导航', '放置航点、读取距离与按航点自动移动', '🧭', '#3b82f6', [
        cmd('addWaypoint', '3D 添加航点 [NAME] x:[X] y:[Y] z:[Z]',
            {NAME: S('A'), X: N(0), Y: N(0), Z: N(0)},
            (_, a, ctx) => {
                if (!ctx.state.waypoints) ctx.state.waypoints = {};
                ctx.state.waypoints[String(a.NAME)] = [toNumber(a.X), toNumber(a.Y), toNumber(a.Z)];
            }),
        cmd('gotoWaypoint', '3D 前往航点 [NAME]', {NAME: S('A')}, (_, a, ctx) => {
            const p = ctx.state.waypoints && ctx.state.waypoints[String(a.NAME)];
            if (p) api('tweenPositionTo', p[0], p[1], p[2], 1);
        }),
        rep('waypointDist', '3D 到航点 [NAME] 的距离', {NAME: S('A')}, (_, a, ctx) => {
            const p = ctx.state.waypoints && ctx.state.waypoints[String(a.NAME)];
            return p ? Math.hypot(p[0], p[1], p[2]).toFixed(2) : -1;
        }),
        rep('waypoints', '3D 已保存航点', {}, (_, __, ctx) => Object.keys(ctx.state.waypoints || {}).join(', '))
    ]),

    defineExt('fwPackWorldClone', '3D 场景布置工具', '批量摆放物件、清空场景与重置视角', '🧰', '#f97316', [
        cmd('scatter', '3D 随机散布 [COUNT] 个 [SHAPE] 半径 [R]',
            {COUNT: N(8), SHAPE: S('cube', 'shape'), R: N(4)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 8)), 1, 30);
                for (let i = 0; i < n; i++) {
                    const ang = Math.random() * Math.PI * 2;
                    const r = Math.random() * toNumber(a.R, 4);
                    spawn3D(`散布${i}`, a.SHAPE, Math.cos(ang) * r, 0.3, Math.sin(ang) * r, '#c084fc', 0.5);
                }
            }),
        cmd('lineUp', '3D 全部角色排成一排 间距 [GAP]', {GAP: N(1.5)},
            (_, a) => forEach3D((t, i) => api('setPosition', t, (i - 3) * toNumber(a.GAP, 1.5), 0, 0))),
        cmd('resetViewAll', '3D 重置视角与地面', {}, () => {
            api('resetCamera');
            worldPatch({groundVisible: true, groundY: -1});
        })
    ], {menus: {shape: menu('shape', [
        ['立方体', 'cube'], ['球体', 'sphere'], ['圆柱', 'cylinder'], ['圆锥', 'cone']
    ]).shape}})
];
