import {
    api, bool, C, clamp, cmd, defineExt, forEach3D, isOn,
    menu, mixColor, N, parseColor, rep, S, toHex, toNumber
} from '../helpers.js';

export default [
    defineExt('fwPackMetal', '3D 金属材质', '一键切换金属度、粗糙度与抛光预设', '⚙', '#94a3b8', [
        cmd('setMetal', '3D 设置金属度 [VALUE] (0-1)', {VALUE: N(0.8)}, (_, a) => api('setMetalness', clamp(toNumber(a.VALUE), 0, 1))),
        cmd('setRough', '3D 设置粗糙度 [VALUE] (0-1)', {VALUE: N(0.2)}, (_, a) => api('setRoughness', clamp(toNumber(a.VALUE), 0, 1))),
        cmd('polish', '3D 抛光为镜面金属', {}, () => {
            api('setMetalness', 1);
            api('setRoughness', 0.05);
        }),
        rep('metalValue', '3D 当前金属度', {}, () => toNumber(api('getMetalness')))
    ]),

    defineExt('fwPackGlass', '3D 玻璃与透明', '调节透明度、玻璃预设与半透明批量处理', '🫧', '#38bdf8', [
        cmd('setOpacity', '3D 设置透明度 [VALUE] (0-100)', {VALUE: N(40)}, (_, a) => api('setOpacity', clamp(toNumber(a.VALUE), 0, 100))),
        cmd('glassPreset', '3D 切换玻璃质感', {}, () => {
            api('setOpacity', 35);
            api('setMetalness', 0.1);
            api('setRoughness', 0.05);
        }),
        cmd('fadeAll', '3D 全部角色透明度设为 [VALUE]', {VALUE: N(50)}, (_, a) => forEach3D(t => api('setOpacity', t, clamp(toNumber(a.VALUE), 0, 100)))),
        rep('opacityValue', '3D 当前透明度', {}, () => toNumber(api('getOpacity')))
    ]),

    defineExt('fwPackEmissive', '3D 自发光与霓虹', '让物体发光、脉冲呼吸、做霓虹灯效', '💡', '#f472b6', [
        cmd('setGlow', '3D 自发光颜色 [COLOR]', {COLOR: C('#38bdf8')}, (_, a) => api('setEmissive', a.COLOR)),
        cmd('clearGlow', '3D 关闭自发光', {}, () => api('clearEmissive')),
        cmd('neonPulse', '3D 霓虹颜色 [COLOR] 强度 [LEVEL]',
            {COLOR: C('#c084fc'), LEVEL: N(1)},
            (_, a) => {
                api('setEmissive', a.COLOR);
                api('setPostSettings', {postBloom: isOn('on'), postBloomStrength: clamp(toNumber(a.LEVEL, 1), 0, 3)});
            }),
        rep('glowValue', '3D 当前自发光颜色', {}, () => api('getEmissive') || '')
    ]),

    defineExt('fwPackWireframe', '3D 线框与描边', '切换线框、平面着色与材质调试模式', '🕸', '#a78bfa', [
        cmd('setWireframe', '3D 线框模式 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setWireframe', a.MODE)),
        cmd('setFlat', '3D 平面着色 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => api('setFlatShading', a.MODE)),
        cmd('setMaterialMode', '3D 材质模式 [MODE]',
            {MODE: S('standard', 'mode')},
            (_, a) => api('setMaterialMode', a.MODE)),
        bool('isWireframe', '3D 当前是线框模式？', {}, () => isOn(api('getWireframe')))
    ], {menus: {mode: menu('mode', [['标准', 'standard'], ['基础', 'basic'], ['物理', 'physical'], ['兰伯特', 'lambert']])}}),

    defineExt('fwPackTexture', '3D 纹理贴图', '给 3D 角色加载图片纹理、清除贴图与管理 UV 参数', '🖼', '#f59e0b', [
        cmd('setTexture', '3D 加载贴图地址 [URL]', {URL: S('https://')}, (_, a) => api('setTexture', a.URL)),
        cmd('clearTexture', '3D 清除贴图', {}, () => api('clearTexture')),
        cmd('tileTexture', '3D 平铺贴图 [URL] 重复 [REPEAT] 次',
            {URL: S('https://'), REPEAT: N(2)},
            (_, a) => {
                api('setTexture', a.URL);
                api('setRoughness', clamp(1 / Math.max(1, toNumber(a.REPEAT, 2)), 0.05, 1));
            }),
        rep('textureURL', '3D 当前贴图地址', {}, () => api('getTexture') || '')
    ]),

    defineExt('fwPackColorMixer', '3D 调色盘', '色彩混合、渐变插值、互补色与亮度调节', '🎨', '#ec4899', [
        rep('mixTwo', '3D 混合 [A] 与 [B] 比例 [K]', {A: C('#ff0000'), B: C('#0000ff'), K: N(0.5)}, (_, a) => mixColor(a.A, a.B, a.K)),
        rep('complement', '3D 颜色 [COLOR] 的互补色', {COLOR: C('#ff0000')},
            (_, a) => {
                const [r, g, b] = parseColor(a.COLOR);
                return toHex(255 - r, 255 - g, 255 - b);
            }),
        rep('lighten', '3D 颜色 [COLOR] 提亮 [AMOUNT]', {COLOR: C('#336699'), AMOUNT: N(0.3)},
            (_, a) => {
                const [r, g, b] = parseColor(a.COLOR);
                const k = clamp(toNumber(a.AMOUNT), -1, 1);
                return toHex(r + (255 - r) * Math.max(0, k), g + (255 - g) * Math.max(0, k), b + (255 - b) * Math.max(0, k));
            }),
        cmd('applyColor', '3D 把当前角色设为颜色 [COLOR]', {COLOR: C('#a78bfa')}, (_, a) => api('setColor', a.COLOR))
    ]),

    defineExt('fwPackMaterialPresets', '3D 材质预设', '一键套用橡胶、陶瓷、黄金、冰晶、哑光与塑料', '✨', '#8b5cf6', [
        cmd('applyPreset', '3D 套用材质预设 [PRESET]',
            {PRESET: S('gold', 'preset')},
            (_, a) => {
                const presets = {
                    gold: {metalness: 1, roughness: 0.18, color: '#fbbf24'},
                    rubber: {metalness: 0, roughness: 0.92, color: '#1f2937'},
                    ceramic: {metalness: 0.05, roughness: 0.15, color: '#f8fafc'},
                    ice: {metalness: 0.2, roughness: 0.05, opacity: 55, color: '#bae6fd'},
                    plastic: {metalness: 0.1, roughness: 0.35, color: '#f472b6'},
                    matte: {metalness: 0, roughness: 1, color: '#94a3b8'}
                };
                const p = presets[a.PRESET] || presets.gold;
                api('setColor', p.color);
                api('setMetalness', p.metalness);
                api('setRoughness', p.roughness);
                if (p.opacity != null) api('setOpacity', p.opacity);
            }),
        cmd('resetMaterial', '3D 重置当前材质', {}, () => api('resetMaterial')),
        rep('roughValue', '3D 当前粗糙度', {}, () => toNumber(api('getRoughness')))
    ], {menus: {preset: menu('preset', [
        ['黄金', 'gold'], ['橡胶', 'rubber'], ['陶瓷', 'ceramic'], ['冰晶', 'ice'], ['塑料', 'plastic'], ['哑光', 'matte']
    ])}}),

    defineExt('fwPackBatchMaterial', '3D 批量材质', '一次改变场景内全部 3D 角色的外观', '🌐', '#6366f1', [
        cmd('allColor', '3D 全部角色设为颜色 [COLOR]', {COLOR: C('#a78bfa')}, (_, a) => forEach3D(t => api('setColor', a.COLOR, t))),
        cmd('allMetal', '3D 全部角色金属度 [VALUE]', {VALUE: N(0.6)}, (_, a) => forEach3D(t => api('setMetalness', clamp(toNumber(a.VALUE), 0, 1), t))),
        cmd('allWireframe', '3D 全部角色线框 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => forEach3D(t => api('setWireframe', a.MODE, t))),
        cmd('allVisible', '3D 全部角色可见性 [MODE]', {MODE: S('on', 'onOff')}, (_, a) => forEach3D(t => api('setVisible3D', a.MODE, t)))
    ]),

    defineExt('fwPackGradients', '3D 渐变着色', '根据高度、距离和时间给角色计算渐变色', '🌈', '#06b6d4', [
        rep('heightColor', '3D 角色高度 [Y] 的渐变色 低 [LOW] 高 [HIGH]',
            {Y: N(0), LOW: C('#38bdf8'), HIGH: C('#f472b6')},
            (_, a) => mixColor(a.LOW, a.HIGH, clamp((toNumber(a.Y) + 3) / 6, 0, 1))),
        rep('timeColor', '3D 随时间变化的彩虹色 速度 [SPEED]',
            {SPEED: N(0.5)},
            (_, a) => {
                const hue = (Date.now() * 0.001 * toNumber(a.SPEED, 0.5) * 60) % 360;
                const h = hue / 60;
                const x = 1 - Math.abs(h % 2 - 1);
                const rgb = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
                return toHex(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255);
            }),
        cmd('applyGradientAll', '3D 全部角色按高度渐变 [LOW] → [HIGH]',
            {LOW: C('#38bdf8'), HIGH: C('#f472b6')},
            (_, a) => forEach3D((t, i) => api('setColor', t, mixColor(a.LOW, a.HIGH, i / 6))))
    ]),

    defineExt('fwPackRenderQuality', '3D 画质调节', '统一控制像素比、阴影质量、后处理与渲染统计', '⚡', '#0f766e', [
        cmd('setPixelRatio', '3D 渲染分辨率上限 [VALUE]', {VALUE: N(2)}, (_, a) => api('setPixelRatio', clamp(toNumber(a.VALUE, 2), 0.5, 3))),
        cmd('setShadowQuality', '3D 阴影质量 [LEVEL] (0-2)', {LEVEL: N(1)}, (_, a) => api('setShadowQuality', clamp(Math.round(toNumber(a.LEVEL, 1)), 0, 2))),
        cmd('setBloom', '3D 泛光 [MODE] 强度 [STRENGTH]',
            {MODE: S('on', 'onOff'), STRENGTH: N(0.6)},
            (_, a) => api('setPostSettings', {postBloom: isOn(a.MODE), postBloomStrength: clamp(toNumber(a.STRENGTH, 0.6), 0, 3)})),
        rep('renderStats', '3D 渲染统计 JSON', {}, () => JSON.stringify(api('getMonitorStats') || {}))
    ])
];
