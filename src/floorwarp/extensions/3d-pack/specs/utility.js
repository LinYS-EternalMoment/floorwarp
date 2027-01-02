import {
    api, bool, clamp, cmd, create3DSprite, defineExt, forEach3D, menu,
    N, rep, S, spawn3D, toNumber, worldPatch
} from '../helpers.js';

export default [
    defineExt('fwPackVectorMath', '3D 向量数学', '点积、叉积、模长、归一化与夹角计算', '📐', '#4c97ff', [
        rep('dot', '3D 点积 (ax,ay,az)·(bx,by,bz)',
            {AX: N(1), AY: N(0), AZ: N(0), BX: N(0), BY: N(1), BZ: N(0)},
            (_, a) => toNumber(a.AX) * toNumber(a.BX) + toNumber(a.AY) * toNumber(a.BY) + toNumber(a.AZ) * toNumber(a.BZ)),
        rep('crossLength', '3D 叉积模长 |A×B|',
            {AX: N(1), AY: N(0), AZ: N(0), BX: N(0), BY: N(1), BZ: N(0)},
            (_, a) => {
                const x = toNumber(a.AY) * toNumber(a.BZ) - toNumber(a.AZ) * toNumber(a.BY);
                const y = toNumber(a.AZ) * toNumber(a.BX) - toNumber(a.AX) * toNumber(a.BZ);
                const z = toNumber(a.AX) * toNumber(a.BY) - toNumber(a.AY) * toNumber(a.BX);
                return Math.hypot(x, y, z).toFixed(3);
            }),
        rep('length', '3D 向量 (x,y,z) 长度', {X: N(1), Y: N(1), Z: N(1)}, (_, a) => Math.hypot(toNumber(a.X), toNumber(a.Y), toNumber(a.Z)).toFixed(3)),
        rep('lerp', '3D 从 [A] 到 [B] 插值 [K]', {A: N(0), B: N(10), K: N(0.5)}, (_, a) => toNumber(a.A) + (toNumber(a.B) - toNumber(a.A)) * clamp(toNumber(a.K), 0, 1))
    ]),

    defineExt('fwPackTrigonometry', '3D 三角与角度', '弧度角度互转、球面坐标与平滑缓动函数', '📏', '#ff8c1a', [
        rep('deg2rad', '3D [DEG] 度转弧度', {DEG: N(180)}, (_, a) => (toNumber(a.DEG) * Math.PI / 180).toFixed(4)),
        rep('rad2deg', '3D [RAD] 弧度转角度', {RAD: N(3.1416)}, (_, a) => (toNumber(a.RAD) * 180 / Math.PI).toFixed(2)),
        rep('spherical', '3D 球坐标 半径 [R] 水平角 [YAW] 俯仰角 [PITCH] 的 [AXIS]',
            {R: N(3), YAW: N(45), PITCH: N(30), AXIS: S('x', 'axis')},
            (_, a) => {
                const r = toNumber(a.R, 3), y = toNumber(a.YAW) * Math.PI / 180, p = toNumber(a.PITCH) * Math.PI / 180;
                if (a.AXIS === 'y') return (r * Math.sin(p)).toFixed(3);
                if (a.AXIS === 'z') return (r * Math.cos(p) * Math.sin(y)).toFixed(3);
                return (r * Math.cos(p) * Math.cos(y)).toFixed(3);
            }),
        rep('smoothstep', '3D 平滑插值 smoothstep [T]', {T: N(0.5)},
            (_, a) => {
                const t = clamp(toNumber(a.T), 0, 1);
                return (t * t * (3 - 2 * t)).toFixed(4);
            })
    ], {menus: {axis: menu('axis', [['X', 'x'], ['Y', 'y'], ['Z', 'z']]).axis}}),

    defineExt('fwPackRandom3D', '3D 随机生成', '随机坐标、随机颜色、随机球体散布', '🎲', '#f472b6', [
        rep('randomPos', '3D 随机坐标 [MIN] 到 [MAX] 的 [AXIS]',
            {MIN: N(-5), MAX: N(5), AXIS: S('x', 'axis')},
            (_, a) => (toNumber(a.MIN) + Math.random() * (toNumber(a.MAX) - toNumber(a.MIN))).toFixed(2)),
        rep('randomColor', '3D 随机颜色', {}, () => {
            const hex = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
            return `#${hex}`;
        }),
        cmd('scatterRandom', '3D 随机散布 [COUNT] 个物体 半径 [R]',
            {COUNT: N(6), R: N(4)},
            (_, a, ctx) => {
                const n = clamp(Math.round(toNumber(a.COUNT, 6)), 1, 30);
                const r = toNumber(a.R, 4);
                for (let i = 0; i < n; i++) {
                    const ang = Math.random() * Math.PI * 2;
                    const dist = Math.random() * r;
                    const shape = ['cube', 'sphere', 'cylinder', 'cone'][Math.floor(Math.random() * 4)];
                    spawn3D(`随机3D-${i}`, shape, Math.cos(ang) * dist, 0.3, Math.sin(ang) * dist, '#c084fc', 0.5);
                }
            })
    ], {menus: {axis: menu('axis', [['X', 'x'], ['Y', 'y'], ['Z', 'z']]).axis}}),

    defineExt('fwPackCoordConvert', '3D 坐标换算', '像素/世界单位换算、坐标格式化与相对坐标', '🧮', '#10b981', [
        rep('pxToWorld', '3D 像素 [PX] 转世界单位', {PX: N(60)}, (_, a) => (toNumber(a.PX) / 60).toFixed(3)),
        rep('worldToPx', '3D 世界单位 [U] 转像素', {U: N(1)}, (_, a) => Math.round(toNumber(a.U) * 60)),
        rep('coordText', '3D 坐标文本 x:[X] y:[Y] z:[Z]',
            {X: N(0), Y: N(0), Z: N(0)},
            (_, a) => `(${Number(a.X).toFixed(1)}, ${Number(a.Y).toFixed(1)}, ${Number(a.Z).toFixed(1)})`),
        rep('dist3D', '3D 两点距离 (0,0,0)→([X],[Y],[Z])',
            {X: N(1), Y: N(1), Z: N(1)},
            (_, a) => Math.hypot(toNumber(a.X), toNumber(a.Y), toNumber(a.Z)).toFixed(3))
    ]),

    defineExt('fwPackPerfMonitor', '3D 性能监控', '采样帧率、时间步长、粒子与物体数量', '📊', '#0f766e', [
        rep('fpsNow', '3D 实时帧率 FPS', {}, () => Math.round(toNumber(api('getFps')))),
        rep('deltaNow', '3D 实时帧间隔 ms', {}, () => Math.round(toNumber(api('getDeltaTime')) * 1000)),
        rep('particleNow', '3D 当前粒子数', {}, () => {
            const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
            return vm && Array.isArray(vm.fwParticles) ? vm.fwParticles.length : 0;
        }),
        rep('perfJson', '3D 性能报告 JSON', {}, () => JSON.stringify({
            fps: toNumber(api('getFps')),
            delta: toNumber(api('getDeltaTime')),
            scale: toNumber(api('getTimeScale')),
            objects: forEach3D(() => {})
        }))
    ]),

    defineExt('fwPackEasing', '3D 缓动曲线', '使用内置缓动函数补间位置、旋转与缩放', '📈', '#8b5cf6', [
        cmd('easePos', '3D 用 [EASING] 缓动移动到 x:[X] y:[Y] z:[Z]',
            {EASING: S('easeInOut', 'easing'), X: N(0), Y: N(0), Z: N(0)},
            (_, a) => api('tweenPositionTo', a.X, a.Y, a.Z, 1, a.EASING, 'none')),
        cmd('easeScale', '3D 用 [EASING] 缓动缩放到 [SIZE]',
            {EASING: S('easeOutBack', 'easing'), SIZE: N(1.5)},
            (_, a) => api('tweenScaleTo', clamp(toNumber(a.SIZE, 1.5), 0.05, 50), 1, a.EASING, 'none')),
        cmd('setLoop', '3D 补间循环 [LOOP]', {LOOP: S('none', 'loop')}, (_, a) => api('setDebugSettings', {tweenLoop: a.LOOP})),
        bool('tweenActive', '3D 当前角色有补间？', {}, () => Boolean(api('isTweening')))
    ], {menus: {
        easing: menu('easing', [
            ['线性', 'linear'], ['缓入缓出', 'easeInOut'], ['缓出回弹', 'easeOutBack'], ['弹跳', 'bounce']
        ]).easing,
        loop: menu('loop', [['一次', 'none'], ['循环', 'loop'], ['往返', 'pingpong']]).loop
    }}),

    defineExt('fwPackTime', '3D 时钟与节拍', '读取时间缩放、设置节拍与计时器', '⏰', '#f59e0b', [
        cmd('setSpeed', '3D 时间流速 [VALUE] 倍', {VALUE: N(1)}, (_, a) => api('setTimeScale', clamp(toNumber(a.VALUE, 1), 0, 10))),
        cmd('beat', '3D 节拍等待 [MS] 毫秒', {MS: N(500)}, (_, a, ctx) => {
            ctx.state.beatMs = clamp(Math.round(toNumber(a.MS, 500)), 10, 60000);
            ctx.state.beatAt = Date.now();
        }),
        rep('timeScale', '3D 时间流速', {}, () => toNumber(api('getTimeScale'))),
        rep('beatElapsed', '3D 距上次节拍毫秒数', {}, (_, __, ctx) =>
            ctx.state.beatAt ? Date.now() - ctx.state.beatAt : 0)
    ]),

    defineExt('fwPackSceneJson', '3D 场景快照', '导出当前场景物体坐标与颜色为 JSON', '📋', '#6366f1', [
        rep('snapshot', '3D 场景快照 JSON', {}, () => {
            const list = [];
            forEach3D((t, i) => {
                const p = api('getPosition', t);
                list.push({
                    name: t.sprite && t.sprite.name,
                    x: Number((p && p.x || 0).toFixed(2)),
                    y: Number((p && p.y || 0).toFixed(2)),
                    z: Number((p && p.z || 0).toFixed(2)),
                    color: api('getColor', t)
                });
            });
            return JSON.stringify(list);
        }),
        rep('objectNames', '3D 全部角色名称（逗号分隔）', {}, () => {
            const names = [];
            forEach3D(t => names.push(t.sprite && t.sprite.name));
            return names.join(', ');
        }),
        rep('worldJson', '3D 世界配置 JSON', {}, () => JSON.stringify(api('getPostSettings') || {}))
    ]),

    defineExt('fwPackTutorial', '3D 入门向导', '一键搭建第一个 3D 场景、相机与光照示例', '🧭', '#0ea5e9', [
        cmd('starterScene', '3D 生成入门示例场景', {}, () => {
            worldPatch({skyTop: '#4aa8ff', skyBottom: '#dff0ff', groundVisible: true, groundY: -1});
            api('setCameraAngle', 35, 22);
            api('setCameraDistance', 10);
            api('setSunIntensity', 2.2);
        }),
        cmd('addStarterCube', '3D 添加示例方块', {}, () => {
            const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
            if (vm) create3DSprite(vm, {shape: 'cube', name: '示例方块'});
        }),
        rep('help', '3D 入门提示', {}, () => '右键绿旗可编译，打开统一扩展库可一键添加全部 3D 扩展')
    ]),

    defineExt('fwPackSceneShare', '3D 场景快照分享', '把场景布置存到本地快照，随时恢复与复制', '📤', '#3b82f6', [
        cmd('saveSnapshot', '3D 保存场景快照为 [NAME]', {NAME: S('默认')}, (_, a, ctx) => {
            if (!ctx.state.snapshots) ctx.state.snapshots = {};
            const list = [];
            forEach3D(t => {
                const p = api('getPosition', t);
                list.push({
                    name: t.sprite && t.sprite.name,
                    x: Number((p && p.x || 0).toFixed(2)),
                    y: Number((p && p.y || 0).toFixed(2)),
                    z: Number((p && p.z || 0).toFixed(2)),
                    color: api('getColor', t)
                });
            });
            ctx.state.snapshots[String(a.NAME)] = list;
        }),
        cmd('copySnapshot', '3D 复制场景快照 [NAME] 到剪贴板', {NAME: S('默认')}, (_, a, ctx) => {
            const data = ctx.state.snapshots && ctx.state.snapshots[String(a.NAME)];
            if (!data) return;
            try {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(JSON.stringify(data));
                }
            } catch (e) {
                // 忽略剪贴板权限错误
            }
        }),
        rep('snapshotNames', '3D 已保存快照列表', {}, (_, __, ctx) => Object.keys(ctx.state.snapshots || {}).join(', ')),
        rep('snapshotSize', '3D 快照 [NAME] 的物体数', {NAME: S('默认')}, (_, a, ctx) => {
            const data = ctx.state.snapshots && ctx.state.snapshots[String(a.NAME)];
            return data ? data.length : 0;
        })
    ])
];
