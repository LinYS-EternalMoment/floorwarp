import {
    api, bool, clamp, cmd, defineExt, menu, N, overrideGet, rep, S, toNumber, worldPatch
} from '../helpers.js';

export default [
    defineExt('fwPackCameraRig', '3D 机位预设', '俯视、平视、等距、电影感与鸟瞰一键切换', '🎥', '#0ea5e9', [
        cmd('setView', '3D 机位 [VIEW]', {VIEW: S('iso', 'view')}, (_, a) => {
            const views = {
                iso: {cameraAngle: [35, 22], cameraDistance: 10},
                top: {cameraAngle: [0, 88], cameraDistance: 12},
                front: {cameraAngle: [0, 0], cameraDistance: 9},
                side: {cameraAngle: [90, 0], cameraDistance: 9},
                cinematic: {cameraAngle: [20, 12], cameraDistance: 14, cameraFov: 32}
            };
            const v = views[a.VIEW] || views.iso;
            worldPatch(v);
        }),
        cmd('setFov', '3D 视野角 FOV [VALUE]', {VALUE: N(45)}, (_, a) => api('setCameraFov', clamp(toNumber(a.VALUE, 45), 10, 120))),
        cmd('setDistance', '3D 摄像机距离 [VALUE]', {VALUE: N(10)}, (_, a) => api('setCameraDistance', clamp(toNumber(a.VALUE, 10), 1.5, 60))),
        rep('fov', '3D 当前视野角', {}, () => toNumber(api('getCameraFov')))
    ], {menus: {view: menu('view', [
        ['等距', 'iso'], ['俯视', 'top'], ['正视', 'front'], ['侧视', 'side'], ['电影感', 'cinematic']
    ]).view}}),

    defineExt('fwPackCameraFollow', '3D 镜头跟随', '平滑跟随指定角色、锁定目标与释放跟随', '👣', '#6366f1', [
        cmd('follow', '3D 摄像机跟随角色 [NAME]', {NAME: S('')}, (_, a) => api('setCameraFollow', a.NAME)),
        cmd('unfollow', '3D 摄像机停止跟随', {}, () => api('setCameraFollow', '')),
        cmd('aimAt', '3D 摄像机看向 x:[X] y:[Y] z:[Z]', {X: N(0), Y: N(0), Z: N(0)}, (_, a) => api('setCameraTarget', a.X, a.Y, a.Z)),
        rep('followName', '3D 当前跟随的角色名', {}, () => api('getCameraFollow') || '')
    ]),

    defineExt('fwPackCameraShake', '3D 震屏特效', '爆炸、撞击、脚步震屏与停止震动', '💥', '#ef4444', [
        cmd('shake', '3D 震动强度 [INTENSITY] 持续 [SEC] 秒',
            {INTENSITY: N(0.3), SEC: N(0.4)},
            (_, a) => api('shakeCamera', clamp(toNumber(a.INTENSITY, 0.3), 0, 3), clamp(toNumber(a.SEC, 0.4), 0.05, 5))),
        cmd('explosionShake', '3D 爆炸震屏', {}, () => api('shakeCamera', 0.7, 0.6)),
        cmd('stopShake', '3D 停止震屏', {}, () => api('stopCameraShake')),
        cmd('microShake', '3D 轻微震动', {}, () => api('shakeCamera', 0.1, 0.15))
    ]),

    defineExt('fwPackCameraOrbit', '3D 环绕镜头', '调整摄像机水平/俯仰角度与自动环绕', '🔄', '#8b5cf6', [
        cmd('rotateCamera', '3D 摄像机水平转 [YAW] 俯仰转 [PITCH]',
            {YAW: N(10), PITCH: N(0)}, (_, a) => api('changeCameraAngle', a.YAW, a.PITCH)),
        cmd('zoomCamera', '3D 摄像机缩放距离 [DELTA]', {DELTA: N(-1)}, (_, a) => api('changeCameraDistance', toNumber(a.DELTA))),
        cmd('setAngles', '3D 摄像机水平角 [YAW] 俯仰角 [PITCH]',
            {YAW: N(30), PITCH: N(20)}, (_, a) => api('setCameraAngle', a.YAW, a.PITCH)),
        rep('cameraAngle', '3D 摄像机 [PART] 角度',
            {PART: S('yaw', 'part')},
            (_, a) => toNumber(api('getCameraAngle', a.PART)))
    ], {menus: {part: menu('part', [['水平角', 'yaw'], ['俯仰角', 'pitch']]).part}}),

    defineExt('fwPackFirstPerson', '3D 第一人称视角', '设置自由相机位置与朝向，搭建 FPS 漫游', '🥽', '#14b8a6', [
        cmd('enableFPS', '3D 开启第一人称自由相机', {}, () => api('setCameraFree', true)),
        cmd('disableFPS', '3D 返回轨道相机', {}, () => api('setCameraFree', false)),
        cmd('setEye', '3D 眼睛位置 x:[X] y:[Y] z:[Z]', {X: N(0), Y: N(1.6), Z: N(0)}, (_, a) => api('setCameraPosition', a.X, a.Y, a.Z)),
        cmd('lookForward', '3D 看向 x:[X] y:[Y] z:[Z]', {X: N(0), Y: N(1.6), Z: N(-5)}, (_, a) => api('setCameraTarget', a.X, a.Y, a.Z)),
        rep('eyeX', '3D 眼睛 X 坐标', {}, () => {
            const p = api('getCameraPosition');
            return toNumber(p && (Array.isArray(p) ? p[0] : p.x));
        })
    ]),

    defineExt('fwPackCameraReset', '3D 镜头复位', '重置机位、恢复默认视角与读取镜头参数', '↺', '#64748b', [
        cmd('resetCamera', '3D 重置摄像机', {}, () => api('resetCamera')),
        cmd('resetView', '3D 恢复默认等距视角', {}, () => worldPatch({cameraAngle: [35, 22], cameraDistance: 10, cameraFov: 40})),
        rep('distance', '3D 当前摄像机距离', {}, () => toNumber(api('getCameraDistance'))),
        bool('isFreeCamera', '3D 是自由相机？', {}, () => Boolean(overrideGet('cameraFree')))
    ]),

    defineExt('fwPackCinematic', '3D 运镜导演', '推镜、拉镜、环绕拍摄与镜头切换配置', '🎬', '#f43f5e', [
        cmd('dollyIn', '3D 推镜 [DELTA] 单位', {DELTA: N(2)}, (_, a) => api('changeCameraDistance', -Math.abs(toNumber(a.DELTA, 2)))),
        cmd('dollyOut', '3D 拉镜 [DELTA] 单位', {DELTA: N(2)}, (_, a) => api('changeCameraDistance', Math.abs(toNumber(a.DELTA, 2)))),
        cmd('pan', '3D 摇镜 [DEG] 度', {DEG: N(15)}, (_, a) => api('changeCameraAngle', toNumber(a.DEG), 0)),
        cmd('tilt', '3D 俯仰镜 [DEG] 度', {DEG: N(10)}, (_, a) => api('changeCameraAngle', 0, toNumber(a.DEG)))
    ]),

    defineExt('fwPackCameraBounds', '3D 镜头边界', '限制摄像机距离、俯仰与视野避免穿模', '🛡', '#7c3aed', [
        cmd('clampDistance', '3D 限制距离在 [MIN] 到 [MAX]', {MIN: N(4), MAX: N(18)}, (_, a) => {
            const d = toNumber(api('getCameraDistance'), 10);
            api('setCameraDistance', clamp(d, toNumber(a.MIN, 4), toNumber(a.MAX, 18)));
        }),
        cmd('safeView', '3D 安全视角（距离 10 / FOV 45）', {}, () => {
            api('setCameraDistance', 10);
            api('setCameraFov', 45);
        }),
        bool('isTooClose', '3D 摄像机过近？', {}, () => toNumber(api('getCameraDistance')) < 3)
    ]),

    defineExt('fwPackScreenProject', '3D 屏幕投影', '读取角色在屏幕上的投影坐标与层级', '📍', '#06b6d4', [
        rep('screenAxis', '3D 角色屏幕 [AXIS] 坐标', {AXIS: S('x', 'axis')},
            (_, a) => toNumber(api('getScreenPosition', a.AXIS))),
        rep('layer', '3D 当前角色层号', {}, () => toNumber(api('getLayer3D'))),
        cmd('setLayer', '3D 设置当前角色层号 [LAYER]', {LAYER: N(0)}, (_, a) => api('setLayer3D', clamp(Math.round(toNumber(a.LAYER)), 0, 15))),
        rep('mask', '3D 当前角色碰撞掩码', {}, () => toNumber(api('getCollisionMask3D')))
    ], {menus: {axis: menu('axis', [['X', 'x'], ['Y', 'y']]).axis}}),

    defineExt('fwPackSplitScreen', '3D 视角切换', '在多个预设机位之间快速切换与保存', '🖥', '#3b82f6', [
        cmd('saveView', '3D 保存当前机位为 [NAME]', {NAME: S('机位1')}, (_, a, ctx) => {
            if (!ctx.state.views) ctx.state.views = {};
            ctx.state.views[ String(a.NAME) ] = {
                distance: api('getCameraDistance'), fov: api('getCameraFov'),
                yaw: api('getCameraAngle', 'yaw'), pitch: api('getCameraAngle', 'pitch')
            };
        }),
        cmd('loadView', '3D 恢复机位 [NAME]', {NAME: S('机位1')}, (_, a, ctx) => {
            const v = ctx.state.views && ctx.state.views[ String(a.NAME) ];
            if (!v) return;
            api('setCameraDistance', v.distance);
            api('setCameraFov', v.fov);
            api('setCameraAngle', v.yaw, v.pitch);
        }),
        rep('viewList', '3D 已保存机位列表', {}, (_, __, ctx) => Object.keys(ctx.state.views || {}).join(', '))
    ])
];
