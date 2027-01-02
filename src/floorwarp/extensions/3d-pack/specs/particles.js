import {
    api, burst, C, clamp, cmd, defineExt, isOn, N, rep, S, toNumber
} from '../helpers.js';

export default [
    defineExt('fwPackFireworks', '3D 烟花秀', '多点烟花、彩色礼花与自动连发', '🎆', '#f43f5e', [
        cmd('firework', '3D 在 x:[X] y:[Y] z:[Z] 放烟花 颜色 [COLOR]',
            {X: N(0), Y: N(3), Z: N(0), COLOR: C('#facc15')},
            (_, a) => burst(a.X, a.Y, a.Z, 60, a.COLOR, 6, 1.8)),
        cmd('fireworkShow', '3D 放 5 发随机烟花', {}, () => {
            const colors = ['#facc15', '#f472b6', '#38bdf8', '#4ade80', '#c084fc'];
            for (let i = 0; i < 5; i++) {
                burst((Math.random() - 0.5) * 8, 2 + Math.random() * 4, (Math.random() - 0.5) * 8, 40, colors[i], 5, 1.5);
            }
        }),
        cmd('clearParticles', '3D 清除所有粒子', {}, () => api('stopParticles')),
        rep('particleCount', '3D 当前粒子数量', {}, () => {
            const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
            return vm && Array.isArray(vm.fwParticles) ? vm.fwParticles.length : 0;
        })
    ]),

    defineExt('fwPackFire', '3D 火焰与余烬', '生成火焰、余烬上升与篝火效果', '🔥', '#f97316', [
        cmd('flame', '3D 在 x:[X] y:[Y] z:[Z] 点火', {X: N(0), Y: N(0), Z: N(0)},
            (_, a) => burst(a.X, a.Y, a.Z, 30, '#f97316', 2.5, 0.9)),
        cmd('bonfire', '3D 点燃篝火', {}, () => {
            burst(0, 0, 0, 40, '#f97316', 3, 1.2);
            burst(0, 0.4, 0, 20, '#facc15', 2, 1.4);
        }),
        cmd('ember', '3D 火星四散 颜色 [COLOR]', {COLOR: C('#fb923c')},
            (_, a) => burst(0, 0, 0, 18, a.COLOR, 4, 1.5))
    ]),

    defineExt('fwPackWeather', '3D 天气系统', '下雪、下雨、冰雹与清空天气粒子', '🌨', '#38bdf8', [
        cmd('snow', '3D 下雪 [COUNT] 片', {COUNT: N(40)},
            (_, a) => burst(0, 6, 0, clamp(toNumber(a.COUNT, 40), 1, 100), '#ffffff', 1.2, 4)),
        cmd('rain', '3D 下雨 [COUNT] 滴', {COUNT: N(50)},
            (_, a) => burst(0, 6, 0, clamp(toNumber(a.COUNT, 50), 1, 100), '#38bdf8', 2, 2.5)),
        cmd('hail', '3D 冰雹 [COUNT] 颗', {COUNT: N(30)},
            (_, a) => burst(0, 6, 0, clamp(toNumber(a.COUNT, 30), 1, 100), '#bae6fd', 3, 2)),
        cmd('stopWeather', '3D 停止天气', {}, () => api('stopParticles'))
    ]),

    defineExt('fwPackMagicFX', '3D 魔法特效', '魔法阵、治疗光环、传送门与护盾爆发', '🪄', '#a855f7', [
        cmd('magicRing', '3D 魔法圆环 颜色 [COLOR]', {COLOR: C('#c084fc')}, (_, a) => burst(0, 0.5, 0, 36, a.COLOR, 3.5, 1.4)),
        cmd('heal', '3D 治疗光效', {}, () => burst(0, 0.5, 0, 28, '#4ade80', 2, 1.6)),
        cmd('portal', '3D 传送门特效', {}, () => burst(0, 1, 0, 48, '#38bdf8', 4.5, 1.5)),
        cmd('shield', '3D 护盾爆发', {}, () => burst(0, 0.5, 0, 40, '#60a5fa', 3, 1.2))
    ]),

    defineExt('fwPackTrails', '3D 拖尾粒子', '给当前角色发射拖尾、尾焰与星尘', '✨', '#ec4899', [
        cmd('emitTrail', '3D 当前角色发射 [COUNT] 拖尾 颜色 [COLOR]',
            {COUNT: N(12), COLOR: C('#f472b6')},
            (_, a) => {
                const p = api('getPosition');
                return burst(p && p.x, p && p.y, p && p.z, a.COUNT, a.COLOR, 1.2, 0.8);
            }),
        cmd('stardust', '3D 星尘爆发 [COUNT]', {COUNT: N(32)},
            (_, a) => {
                const p = api('getPosition');
                return burst(p && p.x, p && p.y, p && p.z, a.COUNT, '#fde68a', 2.5, 1.4);
            }),
        cmd('burstOnTarget', '3D 角色爆发 [COUNT] 粒子 颜色 [COLOR]',
            {COUNT: N(24), COLOR: C('#38bdf8')},
            (_, a) => api('burstParticles', a.COUNT, a.COLOR, 3, 1.2))
    ]),

    defineExt('fwPackExplosion', '3D 爆炸与冲击波', '爆炸粒子、震屏与泛光联动', '💣', '#dc2626', [
        cmd('explode', '3D 在 x:[X] y:[Y] z:[Z] 爆炸', {X: N(0), Y: N(1), Z: N(0)},
            (_, a) => {
                burst(a.X, a.Y, a.Z, 60, '#f97316', 7, 0.9);
                api('shakeCamera', 0.5, 0.5);
            }),
        cmd('shockwave', '3D 冲击波 颜色 [COLOR]', {COLOR: C('#38bdf8')},
            (_, a) => {
                burst(0, 0.5, 0, 70, a.COLOR, 9, 0.7);
                api('shakeCamera', 0.3, 0.3);
            }),
        cmd('smoke', '3D 烟雾 [COUNT]', {COUNT: N(24)}, (_, a) => burst(0, 0, 0, a.COUNT, '#94a3b8', 1.5, 2.5))
    ]),

    defineExt('fwPackBloomFX', '3D 泛光与辉光', '调节 Bloom、SSAO、FXAA 与粒子泛光组合', '🌟', '#facc15', [
        cmd('setBloom', '3D 泛光 [MODE] 强度 [VALUE]',
            {MODE: S('on', 'onOff'), VALUE: N(0.8)},
            (_, a) => api('setPostSettings', {postBloom: isOn(a.MODE), postBloomStrength: clamp(toNumber(a.VALUE, 0.8), 0, 3)})),
        cmd('setSSAO', '3D 环境光遮蔽 [MODE]', {MODE: S('on', 'onOff')},
            (_, a) => api('setPostSettings', {postSSAO: isOn(a.MODE)})),
        cmd('setFXAA', '3D 抗锯齿 [MODE]', {MODE: S('on', 'onOff')},
            (_, a) => api('setPostSettings', {postFXAA: isOn(a.MODE)})),
        cmd('cinematicFX', '3D 电影级后处理', {}, () => api('setPostSettings', {
            postBloom: true, postBloomStrength: 0.8, postSSAO: true, postFXAA: true
        })),
        rep('postSettings', '3D 后处理设置 JSON', {}, () => JSON.stringify(api('getPostSettings') || {}))
    ]),

    defineExt('fwPackBubble', '3D 气泡与漂浮', '泡泡、羽毛、落叶与漂浮微粒', '🫧', '#06b6d4', [
        cmd('bubbles', '3D 生成 [COUNT] 个气泡', {COUNT: N(30)}, (_, a) => burst(0, 0, 0, a.COUNT, '#bae6fd', 1.8, 2.5)),
        cmd('leaves', '3D 落叶 [COUNT] 片', {COUNT: N(28)}, (_, a) => burst(0, 4, 0, a.COUNT, '#a3e635', 1.5, 3)),
        cmd('petals', '3D 花瓣 [COUNT] 片', {COUNT: N(30)}, (_, a) => burst(0, 3, 0, a.COUNT, '#f9a8d4', 1.5, 2.8))
    ]),

    defineExt('fwPackParticleLab', '3D 粒子实验室', '精细控制粒子数量、速度、寿命与颜色', '🧪', '#8b5cf6', [
        cmd('emitCustom', '3D 自定义粒子 数量 [COUNT] 速度 [SPEED] 寿命 [LIFE] 颜色 [COLOR]',
            {COUNT: N(20), SPEED: N(3), LIFE: N(1.2), COLOR: C('#a78bfa')},
            (_, a) => burst(0, 0, 0, a.COUNT, a.COLOR, a.SPEED, a.LIFE)),
        cmd('emitAtTarget', '3D 角色处发射 [COUNT] 粒子 颜色 [COLOR]',
            {COUNT: N(20), COLOR: C('#38bdf8')},
            (_, a) => {
                const p = api('getPosition');
                return burst(p && p.x, p && p.y, p && p.z, a.COUNT, a.COLOR, 3, 1.2);
            }),
        cmd('stopAllParticles', '3D 停止所有粒子', {}, () => api('stopParticles')),
        rep('activeParticles', '3D 活跃粒子数', {}, () => {
            const vm = globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
            return vm && Array.isArray(vm.fwParticles) ? vm.fwParticles.length : 0;
        })
    ]),

    defineExt('fwPackGlowBurst', '3D 光爆组合', '粒子爆发 + 灯光 + 泛光一气呵成', '☄', '#f59e0b', [
        cmd('glowBurst', '3D 光爆 颜色 [COLOR]', {COLOR: C('#fbbf24')},
            (_, a) => {
                burst(0, 1, 0, 50, a.COLOR, 5, 1.3);
                api('addLight', a.COLOR, 0, 1, 0, 2.5, 10);
                api('setPostSettings', {postBloom: true, postBloomStrength: 1.1});
            }),
        cmd('pulseLight', '3D 第 [INDEX] 个光源强度 [VALUE]',
            {INDEX: N(0), VALUE: N(3)},
            (_, a) => api('setLightIntensity', Math.round(toNumber(a.INDEX)), clamp(toNumber(a.VALUE, 3), 0, 10))),
        cmd('clearFx', '3D 清除粒子与点光源', {}, () => {
            api('stopParticles');
            api('clearLights');
        })
    ])
];
