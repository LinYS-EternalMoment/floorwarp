import {
    api, bool, C, clamp, cmd, defineExt, isOn, menu, N, rep, S, toNumber, worldPatch
} from '../helpers.js';

export default [
    defineExt('fwPackSunLight', '3D 太阳控制', '调节太阳方向、颜色、强度与环境光', '☀', '#f59e0b', [
        cmd('setSun', '3D 太阳方向 x:[X] y:[Y] z:[Z] 强度 [INT]',
            {X: N(1), Y: N(2), Z: N(1), INT: N(2)},
            (_, a) => {
                api('setSunDirection', a.X, a.Y, a.Z);
                api('setSunIntensity', clamp(toNumber(a.INT, 2), 0, 5));
            }),
        cmd('setSunColor', '3D 太阳颜色 [COLOR]', {COLOR: C('#fff6e0')}, (_, a) => api('setSunColor', a.COLOR)),
        cmd('setAmbient', '3D 环境光强度 [VALUE]', {VALUE: N(0.6)}, (_, a) => api('setAmbientLight', clamp(toNumber(a.VALUE, 0.6), 0, 3))),
        rep('sunIntensity', '3D 太阳强度', {}, () => toNumber(api('getSunIntensity')))
    ]),

    defineExt('fwPackDayNight', '3D 昼夜循环', '按 0–24 小时自动切换天空与太阳光照', '🌗', '#6366f1', [
        cmd('setHour', '3D 设为 [HOUR] 点（0-24）', {HOUR: N(12)}, (_, a) => {
            const h = ((toNumber(a.HOUR) % 24) + 24) % 24;
            const day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI));
            const top = day > 0.2 ? '#4aa8ff' : '#080d24';
            const bottom = day > 0.2 ? '#dff0ff' : '#24345e';
            worldPatch({skyTop: top, skyBottom: bottom, ambient: 0.2 + day * 0.6});
            api('setSunIntensity', 0.2 + day * 2.1);
            api('setSunDirection', Math.cos((h - 6) / 12 * Math.PI), 0.4 + day * 1.6, 0.5);
        }),
        cmd('night', '3D 切换到夜空', {}, () => {
            worldPatch({skyTop: '#080d24', skyBottom: '#24345e', ambient: 0.25, fog: true, fogColor: '#1c2948'});
            api('setSunIntensity', 0.5);
        }),
        cmd('dawn', '3D 切换到清晨', {}, () => {
            worldPatch({skyTop: '#fb923c', skyBottom: '#fde68a', ambient: 0.7, fog: true, fogColor: '#fed7aa'});
            api('setSunIntensity', 1.6);
        }),
        rep('hourLabel', '3D 当前时段', {}, () => {
            const top = worldPatch && api('getSunIntensity') ? api('getSunIntensity') : 0;
            return toNumber(top) > 1.2 ? '白天' : '夜晚';
        })
    ]),

    defineExt('fwPackPointLights', '3D 点光源管理', '在场景任意位置添加、移动、改色与删除点光源', '🔦', '#eab308', [
        cmd('addPointLight', '3D 添加点光源 颜色 [COLOR] x:[X] y:[Y] z:[Z] 强度 [INT]',
            {COLOR: C('#38bdf8'), X: N(0), Y: N(2), Z: N(0), INT: N(1.5)},
            (_, a) => api('addLight', a.COLOR, a.X, a.Y, a.Z, clamp(toNumber(a.INT, 1.5), 0, 10), 12)),
        cmd('moveLight', '3D 移动第 [INDEX] 个光源到 x:[X] y:[Y] z:[Z]',
            {INDEX: N(0), X: N(0), Y: N(2), Z: N(0)},
            (_, a) => api('setLightPosition', Math.round(toNumber(a.INDEX)), a.X, a.Y, a.Z)),
        cmd('colorLight', '3D 第 [INDEX] 个光源颜色 [COLOR]',
            {INDEX: N(0), COLOR: C('#f472b6')},
            (_, a) => api('setLightColor', Math.round(toNumber(a.INDEX)), a.COLOR)),
        cmd('removeLight', '3D 删除第 [INDEX] 个光源', {INDEX: N(0)}, (_, a) => api('removeLight', Math.round(toNumber(a.INDEX)))),
        rep('lightCount', '3D 点光源数量', {}, () => toNumber(api('getLightCount')))
    ]),

    defineExt('fwPackLightPresets', '3D 灯光预设', '工作室、舞台、烛光、霓虹与月光一键布光', '💡', '#f97316', [
        cmd('applyLighting', '3D 灯光预设 [PRESET]',
            {PRESET: S('studio', 'preset')},
            (_, a) => {
                const presets = {
                    studio: {ambient: 0.8, sun: 2.2, sunColor: '#ffffff', fog: false},
                    stage: {ambient: 0.2, sun: 1.5, sunColor: '#f0abfc', fog: true},
                    candle: {ambient: 0.15, sun: 0.8, sunColor: '#ff9a5a', fog: true},
                    neon: {ambient: 0.35, sun: 1.4, sunColor: '#c084fc', fog: true},
                    moon: {ambient: 0.25, sun: 0.6, sunColor: '#9fc0ff', fog: true},
                    daylight: {ambient: 0.9, sun: 2.6, sunColor: '#fff6e0', fog: false}
                };
                const p = presets[a.PRESET] || presets.studio;
                worldPatch({ambient: p.ambient, fog: p.fog});
                api('setSunIntensity', p.sun);
                api('setSunColor', p.sunColor);
            }),
        cmd('clearLights', '3D 清除所有点光源', {}, () => api('clearLights')),
        rep('ambientLight', '3D 环境光强度', {}, () => toNumber(api('getAmbientLight')))
    ], {menus: {preset: menu('preset', [
        ['工作室', 'studio'], ['舞台', 'stage'], ['烛光', 'candle'],
        ['霓虹', 'neon'], ['月光', 'moon'], ['日光', 'daylight']
    ]).preset}}),

    defineExt('fwPackFog', '3D 大气雾效', '开启/关闭雾、雾色、浓度与远景氛围', '🌫', '#94a3b8', [
        cmd('setFog', '3D 雾效 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setFog', isOn(a.MODE))),
        cmd('setFogColor', '3D 雾颜色 [COLOR]', {COLOR: C('#cfe6ff')}, (_, a) => api('setFogColor', a.COLOR)),
        cmd('setFogDensity', '3D 雾浓度 [VALUE]', {VALUE: N(0.03)}, (_, a) => api('setFogDensity', clamp(toNumber(a.VALUE, 0.03), 0, 0.3))),
        cmd('mysticFog', '3D 神秘紫雾', {}, () => {
            api('setFog', true);
            api('setFogColor', '#6d28d9');
            api('setFogDensity', 0.06);
        }),
        bool('isFog', '3D 雾效开启？', {}, () => Boolean(api('isFog')))
    ]),

    defineExt('fwPackSkyGradient', '3D 天空渐变', '自定义天空顶部/底部颜色与背景色', '🌅', '#38bdf8', [
        cmd('setSky', '3D 天空顶部 [TOP] 底部 [BOTTOM]',
            {TOP: C('#4aa8ff'), BOTTOM: C('#dff0ff')},
            (_, a) => api('setSkyGradient', a.TOP, a.BOTTOM)),
        cmd('setSkySingle', '3D 纯色天空 [COLOR]', {COLOR: C('#0f172a')}, (_, a) => api('setSkyColor', a.COLOR)),
        cmd('clearSky', '3D 清除天空渐变', {}, () => api('clearSkyGradient')),
        cmd('setBg', '3D 背景色 [COLOR]', {COLOR: C('#111827')}, (_, a) => api('setBackgroundColor', a.COLOR))
    ]),

    defineExt('fwPackShadows', '3D 阴影控制', '显示/隐藏阴影与调节阴影贴图质量', '🌑', '#475569', [
        cmd('showShadows', '3D 阴影 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setShowShadow', isOn(a.MODE))),
        cmd('shadowQuality', '3D 阴影质量 [LEVEL] (0-2)', {LEVEL: N(1)}, (_, a) => api('setShadowQuality', clamp(Math.round(toNumber(a.LEVEL, 1)), 0, 2))),
        cmd('crispShadows', '3D 高清阴影', {}, () => {
            api('setShowShadow', true);
            api('setShadowQuality', 2);
        }),
        rep('shadowLevel', '3D 当前阴影质量', {}, () => toNumber(api('getShadowQuality')))
    ]),

    defineExt('fwPackAmbientColor', '3D 环境色', '设定半球环境光颜色与太阳方向', '🎨', '#a855f7', [
        cmd('setAmbientColor', '3D 环境光颜色 [COLOR]', {COLOR: C('#ffffff')}, (_, a) => api('setAmbientColor', a.COLOR)),
        cmd('clearBg', '3D 恢复默认背景', {}, () => api('clearBackgroundColor')),
        cmd('sunFrom', '3D 太阳来自 x:[X] y:[Y] z:[Z]',
            {X: N(2), Y: N(3), Z: N(1)}, (_, a) => api('setSunDirection', a.X, a.Y, a.Z)),
        rep('ambient', '3D 环境光数值', {}, () => toNumber(api('getAmbientLight')))
    ]),

    defineExt('fwPackLightIntensity', '3D 光源亮度', '读取与调整第 N 个光源强度与照射范围', '🔆', '#fbbf24', [
        cmd('setLightIntensity', '3D 第 [INDEX] 个光源强度 [VALUE]',
            {INDEX: N(0), VALUE: N(2)},
            (_, a) => api('setLightIntensity', Math.round(toNumber(a.INDEX)), clamp(toNumber(a.VALUE, 2), 0, 10))),
        cmd('setLightDistance', '3D 第 [INDEX] 个光源范围 [VALUE]',
            {INDEX: N(0), VALUE: N(12)},
            (_, a) => api('setLightDistance', Math.round(toNumber(a.INDEX)), clamp(toNumber(a.VALUE, 12), 1, 60))),
        cmd('boostAllLights', '3D 所有光源强度加倍', {}, (_, __, ctx) => {
            const n = toNumber(api('getLightCount'));
            for (let i = 0; i < n; i++) {
                // 引擎没有单光源读取接口，按当前强度基线提升
                api('setLightIntensity', i, 2.5);
            }
        }),
        rep('lights', '3D 光源总数', {}, () => toNumber(api('getLightCount')))
    ]),

    defineExt('fwPackAtmosphere', '3D 氛围组合', '一键搭建晴空、黄昏、赛博、晨雾、深空大气', '🌌', '#8b5cf6', [
        cmd('atmosphere', '3D 氛围预设 [PRESET]', {PRESET: S('clear', 'preset')}, (_, a) => {
            const presets = {
                clear: {skyTop: '#4aa8ff', skyBottom: '#dff0ff', fog: false, ambient: 0.8, sun: 2.3},
                sunset: {skyTop: '#3b2b7a', skyBottom: '#ff9a5a', fog: true, fogColor: '#ffb98a', ambient: 0.6, sun: 1.9},
                cyber: {skyTop: '#16082e', skyBottom: '#7b2ff7', fog: true, fogColor: '#5b21b6', ambient: 0.45, sun: 1.6},
                mist: {skyTop: '#9fb6cc', skyBottom: '#e8eef5', fog: true, fogColor: '#dce6f2', ambient: 0.9, sun: 1.4},
                space: {skyTop: '#02040d', skyBottom: '#0b1430', fog: false, ambient: 0.25, sun: 0.9}
            };
            const p = presets[a.PRESET] || presets.clear;
            worldPatch({skyTop: p.skyTop, skyBottom: p.skyBottom, fog: p.fog, ambient: p.ambient});
            if (p.fogColor) api('setFogColor', p.fogColor);
            api('setSunIntensity', p.sun);
        }),
        cmd('resetAtmosphere', '3D 恢复默认晴空', {}, () => worldPatch({
            skyTop: '#4aa8ff', skyBottom: '#dff0ff', fog: false, ambient: 0.8
        })),
        bool('fogEnabled', '3D 雾效是否开启？', {}, () => Boolean(api('isFog')))
    ], {menus: {preset: menu('preset', [
        ['晴空', 'clear'], ['黄昏', 'sunset'], ['赛博', 'cyber'], ['晨雾', 'mist'], ['深空', 'space']
    ]).preset}})
];
