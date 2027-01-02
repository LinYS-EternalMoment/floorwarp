import {
    api, bool, clamp, cmd, defineExt, forEach3D, menu,
    N, rep, S, toNumber
} from '../helpers.js';

const AXIS = menu('axis', [['X', 'x'], ['Y', 'y'], ['Z', 'z']]);

export default [
    defineExt('fwPackTransform', '3D 变换控制', '按轴精确移动、旋转、缩放当前 3D 角色', '📐', '#3b82f6', [
        cmd('setAxisPos', '3D 设置 [AXIS] 坐标为 [VALUE]', {AXIS: S('x', 'axis'), VALUE: N(0)}, (_, a) => api('setPositionAxis', a.AXIS, toNumber(a.VALUE))),
        cmd('changeAxisPos', '3D 沿 [AXIS] 移动 [VALUE]', {AXIS: S('x', 'axis'), VALUE: N(1)}, (_, a) => api('changePositionAxis', a.AXIS, toNumber(a.VALUE))),
        cmd('setAxisRot', '3D 设置 [AXIS] 旋转为 [VALUE] 度', {AXIS: S('y', 'axis'), VALUE: N(90)}, (_, a) => api('setRotationAxis', a.AXIS, toNumber(a.VALUE))),
        cmd('setUniformScale', '3D 设置大小为 [VALUE]', {VALUE: N(1)}, (_, a) => api('setScale3D', clamp(toNumber(a.VALUE, 1), 0.05, 50) * 100)),
        rep('axisPos', '3D 当前 [AXIS] 坐标', {AXIS: S('x', 'axis')},
            (_, a) => {
                const p = api('getPosition');
                return toNumber(p && p[a.AXIS]);
            })
    ], {menus: {axis: AXIS.axis}}),

    defineExt('fwPackOrbit', '3D 轨道运动', '让角色围绕中心点公转、自转或沿椭圆轨道运行', '🪐', '#6366f1', [
        cmd('orbitOnce', '3D 绕中心公转 半径 [R] 角度 [DEG] 速度 [SPEED]',
            {R: N(3), DEG: N(360), SPEED: N(1)},
            (_, a, ctx) => {
                const state = ctx.state;
                const r = toNumber(a.R, 3);
                const speed = Math.max(0.05, toNumber(a.SPEED, 1));
                const total = clamp(toNumber(a.DEG, 360), 1, 3600);
                const start = Date.now();
                state.orbit = {r, speed, total, start};
                const tick = () => {
                    if (!state.orbit || state.orbit.start !== start) return;
                    const elapsed = (Date.now() - start) / 1000 * speed;
                    if (elapsed >= total / 60) {
                        state.orbit = null;
                        return;
                    }
                    const rad = elapsed * Math.PI / 180 * 60;
                    api('setPosition', Math.cos(rad) * r, 0, Math.sin(rad) * r);
                    requestAnimationFrame(tick);
                };
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tick);
            }),
        cmd('spin', '3D 绕 Y 轴旋转 [DEG] 度', {DEG: N(90)}, (_, a) => api('changeRotationAxis', 'y', toNumber(a.DEG))),
        cmd('orbitCamera', '3D 摄像机环绕半径 [R] 高度 [Y]', {R: N(8), Y: N(3)}, (_, a) => {
            api('setCameraFree', true);
            api('setCameraPosition', toNumber(a.R), toNumber(a.Y), 0);
            api('setCameraTarget', 0, 0, 0);
        }),
        rep('orbitProgress', '3D 当前公转进度 (%)', {}, (_, __, ctx) =>
            ctx.state.orbit ? Math.round(((Date.now() - ctx.state.orbit.start) / 1000 * ctx.state.orbit.speed) / (ctx.state.orbit.total / 60) * 100) : 0)
    ]),

    defineExt('fwPackBounce', '3D 弹跳运动', '弹跳、悬浮、呼吸缩放与心跳脉冲动画', '🏀', '#f97316', [
        cmd('bounce', '3D 弹跳高度 [HEIGHT] 时长 [SEC] 秒', {HEIGHT: N(2), SEC: N(0.6)}, (_, a) => api('jump3D', toNumber(a.HEIGHT) * 3, toNumber(a.SEC) * 8)),
        cmd('float', '3D 悬浮起伏 幅度 [AMP] 速度 [SPEED]', {AMP: N(0.4), SPEED: N(2)},
            (_, a, ctx) => {
                ctx.state.float = {amp: toNumber(a.AMP, 0.4), speed: toNumber(a.SPEED, 2), start: Date.now()};
            }),
        cmd('pulse', '3D 呼吸缩放 最小 [MIN] 最大 [MAX]', {MIN: N(0.8), MAX: N(1.2)},
            (_, a) => api('tweenScaleTo', clamp(toNumber(a.MAX, 1.2), 0.1, 20), 0.8, 'easeInOut', 'pingpong')),
        cmd('stopMotion', '3D 停止当前角色运动', {}, () => api('stopMotion3D'))
    ]),

    defineExt('fwPackFollow', '3D 跟随与追踪', '让角色接近、跟随、朝向另一个角色', '🎯', '#0ea5e9', [
        cmd('moveTo', '3D 移动到角色 [NAME]', {NAME: S('')}, (_, a) => api('moveToSprite', a.NAME)),
        cmd('lookAt', '3D 朝向角色 [NAME]', {NAME: S('')}, (_, a) => api('lookAtSprite', a.NAME)),
        cmd('lookAtPoint', '3D 看向坐标 x:[X] y:[Y] z:[Z]', {X: N(0), Y: N(0), Z: N(0)}, (_, a) => api('lookAt3D', a.X, a.Y, a.Z)),
        rep('distanceTo', '3D 到角色 [NAME] 的距离', {NAME: S('')},
            (_, a) => toNumber(api('getDistanceToTarget', a.NAME))),
        rep('nearestName', '3D 最近的角色名称', {}, () => {
            const t = api('getNearest3D');
            return (t && t.sprite && t.sprite.name) || '';
        })
    ]),

    defineExt('fwPackVelocity', '3D 速度控制', '分轴设置速度、加速度、空气阻力与质量', '🚀', '#8b5cf6', [
        cmd('setVelAxis', '3D 设置 [AXIS] 速度为 [VALUE]', {AXIS: S('x', 'axis'), VALUE: N(1)}, (_, a) => api('setVelocityAxis', a.AXIS, toNumber(a.VALUE))),
        cmd('changeVelAxis', '3D 增加 [AXIS] 速度 [VALUE]', {AXIS: S('y', 'axis'), VALUE: N(1)}, (_, a) => api('changeVelocityAxis', a.AXIS, toNumber(a.VALUE))),
        cmd('setDrag', '3D 空气阻力 [VALUE]', {VALUE: N(0.02)}, (_, a) => api('setAirDrag', clamp(toNumber(a.VALUE), 0, 1))),
        cmd('setMass', '3D 质量 [VALUE]', {VALUE: N(1)}, (_, a) => api('setMass', Math.max(0.05, toNumber(a.VALUE, 1)))),
        rep('speedValue', '3D 当前速度', {}, () => toNumber(api('getSpeed')))
    ], {menus: {axis: AXIS.axis}}),

    defineExt('fwPackTween', '3D 补间运动', '平滑补间移动、缩放、旋转到目标值', '〰', '#d946ef', [
        cmd('tweenPos', '3D 平滑移动到 x:[X] y:[Y] z:[Z] 用时 [SEC] 秒',
            {X: N(0), Y: N(0), Z: N(0), SEC: N(1)},
            (_, a) => api('tweenPositionTo', a.X, a.Y, a.Z, clamp(toNumber(a.SEC, 1), 0.05, 60))),
        cmd('tweenRot', '3D 平滑旋转到 x:[X] y:[Y] z:[Z] 用时 [SEC] 秒',
            {X: N(0), Y: N(180), Z: N(0), SEC: N(1)},
            (_, a) => api('tweenRotationTo', a.X, a.Y, a.Z, clamp(toNumber(a.SEC, 1), 0.05, 60))),
        cmd('tweenScale', '3D 平滑缩放到 [SIZE] 用时 [SEC] 秒',
            {SIZE: N(2), SEC: N(1)},
            (_, a) => api('tweenScaleTo', clamp(toNumber(a.SIZE, 2), 0.05, 50), clamp(toNumber(a.SEC, 1), 0.05, 60))),
        cmd('stopTween', '3D 停止补间动画', {}, () => api('stopTween')),
        bool('isTweening', '3D 正在补间？', {}, () => Boolean(api('isTweening')))
    ]),

    defineExt('fwPackSway', '3D 摆动与摇摆', '钟摆、风摆、螺旋上升与波浪运动', '🌊', '#14b8a6', [
        cmd('pendulum', '3D 钟摆 幅度 [AMP] 速度 [SPEED]', {AMP: N(30), SPEED: N(2)},
            (_, a, ctx) => {
                ctx.state.pendulum = {amp: toNumber(a.AMP, 30), speed: toNumber(a.SPEED, 2), start: Date.now()};
                const tick = () => {
                    const p = ctx.state.pendulum;
                    if (!p || typeof requestAnimationFrame !== 'function') return;
                    const angle = Math.sin((Date.now() - p.start) * 0.001 * p.speed) * p.amp;
                    api('setRotationAxis', 'z', angle);
                    requestAnimationFrame(tick);
                };
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tick);
            }),
        cmd('stopSway', '3D 停止摆动', {}, (_, __, ctx) => {
            ctx.state.pendulum = null;
            api('setRotationAxis', 'z', 0);
        }),
        cmd('waveAll', '3D 全部角色波浪起伏 幅度 [AMP]',
            {AMP: N(0.4)},
            (_, a) => forEach3D((t, i) => api('setPosition', t, i - 3, Math.sin(i * 0.9) * toNumber(a.AMP, 0.4), 0))),
        cmd('spiralUp', '3D 螺旋上升 高度 [H] 圈数 [TURNS]',
            {H: N(4), TURNS: N(2)},
            (_, a) => {
                const n = clamp(Math.round(toNumber(a.TURNS, 2) * 16), 4, 64);
                for (let i = 0; i < n; i++) {
                    const k = i / n;
                    const angle = k * toNumber(a.TURNS, 2) * Math.PI * 2;
                    api('setPosition', Math.cos(angle) * 2, k * toNumber(a.H, 4), Math.sin(angle) * 2);
                }
            })
    ]),

    defineExt('fwPackGroupMotion', '3D 群体运动', '让全部角色同步移动、旋转或按环形编队', '👥', '#10b981', [
        cmd('shiftAll', '3D 全部角色平移 dx:[DX] dy:[DY] dz:[DZ]',
            {DX: N(1), DY: N(0), DZ: N(0)},
            (_, a) => forEach3D(t => api('changePosition', t, a.DX, a.DY, a.DZ))),
        cmd('spinAll', '3D 全部角色绕 Y 轴旋转 [DEG] 度',
            {DEG: N(15)},
            (_, a) => forEach3D(t => api('changeRotationAxis', t, 'y', toNumber(a.DEG)))),
        cmd('formCircle', '3D 全部角色排成圆环 半径 [R]',
            {R: N(4)},
            (_, a) => {
                const targets = getTargets();
                const r = toNumber(a.R, 4);
                targets.forEach((t, i) => {
                    const angle = (i / Math.max(1, targets.length)) * Math.PI * 2;
                    api('setPosition', t, Math.cos(angle) * r, 0, Math.sin(angle) * r);
                });
            }),
        rep('groupSize', '3D 群体角色数量', {}, () => getTargets().length)
    ]),

    defineExt('fwPackDirection', '3D 朝向与面朝', '设置朝向、转向角度、读取面朝方向与屏幕投影', '🧭', '#f59e0b', [
        cmd('turn', '3D 转向 [DEG] 度', {DEG: N(15)}, (_, a) => api('turn3D', toNumber(a.DEG))),
        cmd('faceDirection', '3D 设置朝向 yaw:[YAW] pitch:[PITCH]',
            {YAW: N(0), PITCH: N(0)}, (_, a) => api('pointInDirection3D', a.YAW, a.PITCH)),
        rep('facing', '3D 当前朝向角度', {}, () => toNumber(api('getFacing'))),
        rep('screenX', '3D 当前屏幕 X 坐标', {}, () => toNumber(api('getScreenPosition', 'x'))),
        rep('screenY', '3D 当前屏幕 Y 坐标', {}, () => toNumber(api('getScreenPosition', 'y')))
    ]),

    defineExt('fwPackTimelapse', '3D 时间缩放', '慢动作、快进、暂停与恢复 3D 世界的时间流速', '⏱', '#64748b', [
        cmd('setTimeScale', '3D 时间流速 [VALUE] 倍', {VALUE: N(1)}, (_, a) => api('setTimeScale', clamp(toNumber(a.VALUE, 1), 0, 10))),
        cmd('slowMotion', '3D 慢动作 [VALUE] 倍', {VALUE: N(0.25)}, (_, a) => api('setTimeScale', clamp(toNumber(a.VALUE, 0.25), 0.05, 1))),
        cmd('pauseWorld', '3D 暂停时间', {}, () => api('setTimeScale', 0)),
        cmd('resumeWorld', '3D 恢复正常时间', {}, () => api('setTimeScale', 1)),
        rep('timeScale', '3D 当前时间流速', {}, () => toNumber(api('getTimeScale')))
    ])
];

const getTargets = () => {
    const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
    return vm && vm.runtime && Array.isArray(vm.runtime.targets) ?
        vm.runtime.targets.filter(t => t && t.sprite && t.sprite.fw3d) : [];
};
