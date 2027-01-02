import {
    api, bool, C, clamp, cmd, defineExt, isOn, menu, N, rep, S,
    toNumber, tone
} from '../helpers.js';

const NOTES = {C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392, A: 440, B: 493.88};

export default [
    defineExt('fwPackSpatialSound', '3D 空间音效', '按距离衰减播放 3D 提示音与方位音', '🔊', '#38bdf8', [
        cmd('playAt', '3D 在 x:[X] y:[Y] z:[Z] 播放 [FREQ] 赫兹 时长 [SEC]',
            {X: N(0), Y: N(0), Z: N(0), FREQ: N(440), SEC: N(0.3)},
            (_, a) => {
                const p = api('getCameraPosition');
                const cx = toNumber(p && (Array.isArray(p) ? p[0] : p.x));
                const dist = Math.abs(toNumber(a.X) - cx);
                const gain = clamp(0.18 / (1 + dist * 0.25), 0.01, 0.2);
                return tone(a.FREQ, a.SEC, 'sine', gain);
            }),
        cmd('chime', '3D 播放和弦提示音', {}, () => {
            tone(523.25, 0.35, 'sine', 0.1);
            tone(659.25, 0.4, 'sine', 0.08);
            tone(783.99, 0.5, 'sine', 0.06);
        }),
        cmd('beep', '3D 蜂鸣 [FREQ] 赫兹 [SEC] 秒',
            {FREQ: N(660), SEC: N(0.18)}, (_, a) => tone(a.FREQ, a.SEC, 'square', 0.07))
    ]),

    defineExt('fwPackMusicNotes', '3D 音符合成', '用音符名演奏 3D 场景配乐与音效', '🎵', '#d946ef', [
        cmd('playNote', '3D 演奏音符 [NOTE] 时长 [SEC] 秒',
            {NOTE: S('C', 'note'), SEC: N(0.35)},
            (_, a) => tone(NOTES[ a.NOTE ] || 440, a.SEC, 'triangle', 0.1)),
        cmd('playArpeggio', '3D 播放 C 大调琶音', {}, () => {
            [261.63, 329.63, 392, 523.25].forEach((f, i) =>
                setTimeout(() => tone(f, 0.3, 'sine', 0.08), i * 110));
        }),
        cmd('playWave', '3D 播放波形 [WAVE] 频率 [FREQ]',
            {WAVE: S('sine', 'wave'), FREQ: N(440)},
            (_, a) => tone(a.FREQ, 0.4, a.WAVE, 0.1))
    ], {menus: {
        note: menu('note', [['C', 'C'], ['D', 'D'], ['E', 'E'], ['F', 'F'], ['G', 'G'], ['A', 'A'], ['B', 'B']]).note,
        wave: menu('wave', [['正弦', 'sine'], ['方波', 'square'], ['锯齿', 'sawtooth'], ['三角', 'triangle']]).wave
    }}),

    defineExt('fwPackPointerLock', '3D 鼠标锁定', '捕获/释放指针，读取鼠标位移做第一人称视角', '🖱', '#6366f1', [
        cmd('captureMouse', '3D 锁定鼠标指针', {}, () => api('captureMouse3D')),
        cmd('releaseMouse', '3D 释放鼠标指针', {}, () => api('releaseMouse3D')),
        bool('mouseCaptured', '3D 鼠标已锁定？', {}, () => Boolean(api('isMouseCaptured3D'))),
        rep('mouseDX', '3D 鼠标 X 位移', {}, () => toNumber(api('mouseDeltaX3D'))),
        rep('mouseDY', '3D 鼠标 Y 位移', {}, () => toNumber(api('mouseDeltaY3D')))
    ]),

    defineExt('fwPackGamepad', '3D 手柄输入', '读取手柄连接、摇杆轴与按键状态', '🎮', '#f43f5e', [
        bool('padConnected', '3D 手柄 [PAD] 已连接？', {PAD: N(0)}, (_, a) => Boolean(api('gamepadConnected3D', Math.round(toNumber(a.PAD))))),
        rep('padAxis', '3D 手柄 [PAD] 摇杆 [AXIS] 值',
            {PAD: N(0), AXIS: N(0)},
            (_, a) => toNumber(api('gamepadAxis3D', Math.round(toNumber(a.AXIS)), Math.round(toNumber(a.PAD))))),
        bool('padButton', '3D 手柄 [PAD] 按键 [BTN] 按下？',
            {PAD: N(0), BTN: N(0)},
            (_, a) => Boolean(api('gamepadButton3D', Math.round(toNumber(a.BTN)), Math.round(toNumber(a.PAD)))))
    ]),

    defineExt('fwPackPick', '3D 拾取检测', '向下射线拾取、向目标射线与重叠查询', '🧲', '#0ea5e9', [
        rep('pickDown', '3D 向下拾取高度', {}, () => toNumber(api('raycastDown'))),
        rep('pickTarget', '3D 朝 [NAME] 射线命中？', {NAME: S('')},
            (_, a) => {
                const t = api('raycastToSprite', a.NAME);
                return toNumber(t || 0);
            }),
        bool('overlaps', '3D 与 [NAME] 重叠？', {NAME: S('')}, (_, a) => Boolean(api('isOverlapping3D', a.NAME))),
        bool('touchingAny', '3D 碰到任意物体？', {}, () => Boolean(api('touchingAny3D')))
    ]),

    defineExt('fwPackBillboard', '3D 悬浮标牌', '显示/更新/清除角色头顶文字标签', '🏷', '#f59e0b', [
        cmd('label', '3D 头顶标签 [TEXT] 颜色 [COLOR]',
            {TEXT: S('你好'), COLOR: C('#ffffff')},
            (_, a) => api('setLabel3D', a.TEXT, a.COLOR, 16)),
        cmd('hideLabel', '3D 隐藏头顶标签', {}, () => api('clearLabel3D')),
        rep('labelText', '3D 读取头顶标签', {}, () => api('getLabel3D') || '')
    ]),

    defineExt('fwPackDialogue', '3D 对话气泡', '按角色距离显示对话提示与提示音', '💬', '#8b5cf6', [
        cmd('say', '3D 说话 [TEXT] 并提示音', {TEXT: S('你好！')}, (_, a) => {
            api('setLabel3D', a.TEXT, '#ffffff', 16);
            tone(520, 0.12, 'sine', 0.06);
        }),
        cmd('sayNear', '3D 靠近角色 [NAME] 时说 [TEXT]',
            {NAME: S(''), TEXT: S('嗨！')},
            (_, a) => {
                const d = toNumber(api('getDistanceToTarget', a.NAME), 999);
                if (d < 3) {
                    api('setLabel3D', a.TEXT, '#ffffff', 16);
                    tone(620, 0.12, 'sine', 0.06);
                }
            }),
        cmd('closeDialogue', '3D 关闭对话', {}, () => api('clearLabel3D'))
    ]),

    defineExt('fwPackHaptics', '3D 反馈震动', '事件触发时播放不同频率的反馈音与粒子提示', '📳', '#ec4899', [
        cmd('feedback', '3D 反馈 [TYPE]', {TYPE: S('ok', 'type')}, (_, a) => {
            const map = {ok: [660, 0.12], error: [180, 0.3], click: [880, 0.05], levelup: [784, 0.4]};
            const pair = map[a.TYPE] || map.ok;
            tone(pair[0], pair[1], a.TYPE === 'error' ? 'sawtooth' : 'sine', 0.09);
        }),
        cmd('alert', '3D 警报音', {}, () => {
            tone(440, 0.18, 'square', 0.08);
            setTimeout(() => tone(330, 0.25, 'square', 0.08), 190);
        }),
        rep('feedbackTypes', '3D 可用反馈类型', {}, () => 'ok, error, click, levelup')
    ], {menus: {type: menu('type', [
        ['成功', 'ok'], ['错误', 'error'], ['点击', 'click'], ['升级', 'levelup']
    ]).type}}),

    defineExt('fwPackLayerTools', '3D 层筛选工具', '按层号与掩码控制碰撞交互与编辑器分组', '🗂', '#14b8a6', [
        cmd('setLayer', '3D 当前角色层 [LAYER]', {LAYER: N(0)}, (_, a) => api('setLayer3D', clamp(Math.round(toNumber(a.LAYER)), 0, 15))),
        cmd('setMask', '3D 碰撞掩码 [MASK]', {MASK: N(65535)}, (_, a) => api('setCollisionMask3D', Math.round(clamp(toNumber(a.MASK, 65535), 0, 65535)))),
        cmd('noCollision', '3D 关闭当前角色碰撞', {}, () => api('setCollisionMask3D', 0)),
        rep('layer', '3D 当前角色层号', {}, () => toNumber(api('getLayer3D')))
    ]),

    defineExt('fwPackDebugOverlay', '3D 调试与慢放', '开启慢放执行、逐块高亮与渲染统计', '🐞', '#64748b', [
        cmd('slowMotion', '3D 慢放间隔 [MS] 毫秒（0 关闭）', {MS: N(120)}, (_, a) => api('setDebugSettings', {slowMotionMs: clamp(Math.round(toNumber(a.MS)), 0, 2000)})),
        cmd('stepHighlight', '3D 逐块高亮 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setDebugSettings', {stepHighlight: isOn(a.MODE)})),
        cmd('resetDebug', '3D 关闭慢放与高亮', {}, () => api('setDebugSettings', {slowMotionMs: 0, stepHighlight: false})),
        rep('debugSettings', '3D 调试设置 JSON', {}, () => JSON.stringify(api('getDebugSettings') || {}))
    ])
];
