import {
    api, bool, clamp, cmd, defineExt, isOn, menu, N, rep, S, toNumber, worldPatch
} from '../helpers.js';

export default [
    defineExt('fwPackGravity', '3D 重力控制', '世界重力、角色重力、落地吸附与自由落体', '⬇', '#0ea5e9', [
        cmd('setWorldGravity', '3D 世界重力 [VALUE]', {VALUE: N(9.8)}, (_, a) => api('setWorldGravity', clamp(toNumber(a.VALUE, 9.8), 0, 50))),
        cmd('setBodyGravity', '3D 当前角色重力 [VALUE]', {VALUE: N(9.8)}, (_, a) => api('setGravity', clamp(toNumber(a.VALUE, 9.8), 0, 50))),
        cmd('snapGround', '3D 吸附当前角色到地面', {}, () => api('snapToGround')),
        rep('gravity', '3D 世界重力', {}, () => toNumber(api('getWorldGravity')))
    ]),

    defineExt('fwPackRigidBody', '3D 刚体属性', '开关物理、设置弹性、摩擦、质量与固体属性', '⚖', '#6366f1', [
        cmd('enablePhysics', '3D 物理 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setPhysics', isOn(a.MODE) ? 'on' : 'off')),
        cmd('setBounce', '3D 弹性系数 [VALUE]', {VALUE: N(0.7)}, (_, a) => api('setBounce', clamp(toNumber(a.VALUE, 0.7), 0, 1))),
        cmd('setFriction', '3D 摩擦系数 [VALUE]', {VALUE: N(0.3)}, (_, a) => api('setFriction', clamp(toNumber(a.VALUE, 0.3), 0, 1))),
        cmd('setSolid', '3D 固体碰撞 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setSolid', isOn(a.MODE) ? 'on' : 'off')),
        rep('mass', '3D 当前角色质量', {}, () => toNumber(api('getMass')))
    ]),

    defineExt('fwPackCollision', '3D 碰撞检测', '检测触碰、重叠、落地与最近角色', '💥', '#f43f5e', [
        bool('touching', '3D 当前角色碰到 [NAME]？', {NAME: S('')}, (_, a) => Boolean(api('touching3D', a.NAME))),
        bool('overlapping', '3D 当前角色与 [NAME] 重叠？', {NAME: S('')}, (_, a) => Boolean(api('isOverlapping3D', a.NAME))),
        bool('touchingAny', '3D 当前角色碰到任意物体？', {}, () => Boolean(api('touchingAny3D'))),
        bool('onFloor', '3D 当前角色在地面上？', {}, () => Boolean(api('isOnFloor3D')))
    ]),

    defineExt('fwPackRaycast', '3D 射线检测', '向下射线、方向射线与命中角色查询', '🔍', '#8b5cf6', [
        rep('rayDown', '3D 向下射线命中高度', {}, () => toNumber(api('raycastDown'))),
        rep('rayName', '3D 方向 dx:[DX] dy:[DY] dz:[DZ] 命中角色',
            {DX: N(0), DY: N(0), DZ: N(-1)},
            (_, a) => {
                const t = api('raycastName3D', a.DX, a.DY, a.DZ, 30);
                return (t && t.sprite && t.sprite.name) || '';
            }),
        rep('rayDistance', '3D 方向 dx:[DX] dy:[DY] dz:[DZ] 命中距离',
            {DX: N(0), DY: N(0), DZ: N(-1)},
            (_, a) => toNumber(api('raycast3D', a.DX, a.DY, a.DZ, 30))),
        rep('groundY', '3D 当前角色地面高度', {}, () => toNumber(api('getGroundHeight')))
    ]),

    defineExt('fwPackImpulse', '3D 冲量与跳跃', '施加冲量、起跳、设置竖直速度与急停', '🦘', '#f97316', [
        cmd('jump', '3D 以速度 [SPEED] 跳跃', {SPEED: N(8)}, (_, a) => api('jump3D', toNumber(a.SPEED))),
        cmd('setVelY', '3D 设置竖直速度 [VALUE]', {VALUE: N(5)}, (_, a) => api('setVelocityY3D', toNumber(a.VALUE))),
        cmd('addImpulse', '3D 施加冲量 dx:[DX] dy:[DY] dz:[DZ]',
            {DX: N(0), DY: N(5), DZ: N(0)},
            (_, a) => api('changeVelocity', a.DX, a.DY, a.DZ)),
        cmd('stopAllMotion', '3D 急停当前角色', {}, () => api('stopMotion3D'))
    ]),

    defineExt('fwPackMoveSafe', '3D 安全移动', '带碰撞的子步移动，避免穿墙与高速穿透', '🛡', '#10b981', [
        cmd('moveSafe', '3D 安全移动 dx:[DX] dy:[DY] dz:[DZ]',
            {DX: N(1), DY: N(0), DZ: N(0)},
            (_, a) => api('moveWithCollide3D', a.DX, a.DY, a.DZ)),
        cmd('moveForward', '3D 向前移动 [STEPS] 步', {STEPS: N(1)}, (_, a) => api('moveForward3D', toNumber(a.STEPS))),
        cmd('moveAxis', '3D 沿 [AXIS] 移动 [STEPS] 步',
            {AXIS: S('x', 'axis'), STEPS: N(1)},
            (_, a) => api('moveAxis3D', a.AXIS, toNumber(a.STEPS))),
        bool('isFalling', '3D 当前角色正在下落？', {}, () => Boolean(api('isFalling')))
    ], {menus: {axis: menu('axis', [['X', 'x'], ['Y', 'y'], ['Z', 'z']]).axis}}),

    defineExt('fwPackLayerMask', '3D 层与碰撞掩码', '用 0–15 层与 16 位掩码控制谁和谁碰撞', '🧮', '#7c3aed', [
        cmd('setLayer', '3D 设置角色层号 [LAYER] (0-15)', {LAYER: N(0)}, (_, a) => api('setLayer3D', clamp(Math.round(toNumber(a.LAYER)), 0, 15))),
        cmd('setMask', '3D 设置碰撞掩码 [MASK]', {MASK: N(65535)}, (_, a) => api('setCollisionMask3D', Math.round(clamp(toNumber(a.MASK, 65535), 0, 65535)))),
        cmd('onlyLayer', '3D 仅与第 [LAYER] 层碰撞', {LAYER: N(1)}, (_, a) => api('setCollisionMask3D', 1 << clamp(Math.round(toNumber(a.LAYER)), 0, 15))),
        rep('layer', '3D 当前层号', {}, () => toNumber(api('getLayer3D'))),
        rep('mask', '3D 当前碰撞掩码', {}, () => toNumber(api('getCollisionMask3D')))
    ]),

    defineExt('fwPackForces', '3D 力场模拟', '浮力、风力、阻力与持续推力', '🌬', '#38bdf8', [
        cmd('wind', '3D 持续风力 dx:[DX] dy:[DY] dz:[DZ]', {DX: N(0.2), DY: N(0), DZ: N(0)},
            (_, a) => api('changeVelocity', a.DX, a.DY, a.DZ)),
        cmd('buoyancy', '3D 向上浮力 [VALUE]', {VALUE: N(2)}, (_, a) => api('changeVelocity', 0, toNumber(a.VALUE), 0)),
        cmd('setDrag', '3D 空气阻力 [VALUE]', {VALUE: N(0.05)}, (_, a) => api('setAirDrag', clamp(toNumber(a.VALUE), 0, 1))),
        rep('drag', '3D 当前空气阻力', {}, () => toNumber(api('getAirDrag')))
    ]),

    defineExt('fwPackSensors', '3D 物理感知', '读取速度分量、是否在地面、固体状态与大小', '📡', '#14b8a6', [
        rep('velAxis', '3D 速度 [AXIS] 分量', {AXIS: S('x', 'axis')},
            (_, a) => {
                const v = api('getVelocity');
                return toNumber(v && v[a.AXIS]);
            }),
        rep('velY', '3D 竖直速度', {}, () => toNumber(api('getVelocityY3D'))),
        bool('isSolid', '3D 当前角色是固体？', {}, () => Boolean(api('isSolid'))),
        rep('sizeAxis', '3D 角色 [AXIS] 尺寸', {AXIS: S('x', 'axis')}, (_, a) => toNumber(api('getSize3D', a.AXIS)))
    ], {menus: {axis: menu('axis', [['X', 'x'], ['Y', 'y'], ['Z', 'z']]).axis}}),

    defineExt('fwPackGround', '3D 地面设置', '控制地面显示、高度、阴影与碰撞平面', '🟩', '#22c55e', [
        cmd('setGround', '3D 地面高度 [Y] 显示 [MODE]',
            {Y: N(-1), MODE: S('on', 'onOff')},
            (_, a) => worldPatch({groundY: toNumber(a.Y), groundVisible: isOn(a.MODE)})),
        cmd('hideGround', '3D 隐藏地面', {}, () => worldPatch({groundVisible: false})),
        cmd('showGround', '3D 显示地面', {}, () => worldPatch({groundVisible: true})),
        cmd('setBodyGround', '3D 当前角色落地高度 [Y]', {Y: N(-1)}, (_, a) => api('setGround', toNumber(a.Y))),
        rep('bodyGround', '3D 当前角色落地高度', {}, () => toNumber(api('getGround')))
    ])
];
