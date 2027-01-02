/**
 * 3D 主题扩展共用桥接层。
 * 统一从引擎拿 VM / 世界设置 / API，避免每个扩展各写一遍全局查找。
 */
import {
    api as engineApi,
    create3DSprite,
    DEFAULT_WORLD,
    getEffectiveWorld,
    getRuntimeOverrides,
    getState,
    setWorldValues,
    saveModelToTarget,
    UNIT_PIXELS,
    notify
} from '../../engine.js';
import {createModel, createObject, deepClone, uid} from '../../model.js';

export {DEFAULT_WORLD, UNIT_PIXELS, create3DSprite, createModel, createObject, deepClone, getRuntimeOverrides, getState, uid, engineApi, notify, saveModelToTarget};

export const getVm = () => globalThis.__fwVm || (typeof window !== 'undefined' ? window.vm : null);
export const getBridge = () => globalThis.FloorWarp3D || null;

export const getWorld = vm => {
    const target = vm || getVm();
    if (!target) return {...DEFAULT_WORLD};
    return getEffectiveWorld(target);
};

export const patchWorld = (patch, vm) => {
    const target = vm || getVm();
    if (!target || !target.runtime) return;
    setWorldValues(target, patch);
};

export const patchOverrides = patch => {
    const vm = getVm();
    if (!vm || !vm.runtime) return;
    Object.assign(getRuntimeOverrides(vm), patch);
    notify(vm);
};

export const callApi = (method, ...args) => {
    const vm = getVm();
    const fn = engineApi[method];
    if (!vm || typeof fn !== 'function') return undefined;
    return fn(vm, ...args);
};

export const get3DTargets = vm => {
    const t = vm || getVm();
    if (!t || !t.runtime || !Array.isArray(t.runtime.targets)) return [];
    return t.runtime.targets.filter(target => target && target.sprite && target.sprite.fw3d);
};

export const findTarget = (name, vm) => {
    const targets = get3DTargets(vm);
    const key = String(name || '').trim();
    if (!key) return null;
    return targets.find(target => target.sprite.name === key) ||
        targets.find(target => target.sprite.name && target.sprite.name.indexOf(key) !== -1) ||
        targets[0] || null;
};

export const editingTarget = vm => {
    const t = vm || getVm();
    if (!t) return null;
    return t.editingTarget || (t.runtime && t.runtime.getTargetForStage && t.runtime.getTargetForStage()) || null;
};

export const toNumber = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const hexToRgb = hex => {
    const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex || '').trim());
    if (!m) return [255, 255, 255];
    const raw = m[1].length === 3 ? m[1].split('').map(ch => ch + ch).join('') : m[1];
    return [0, 2, 4].map(i => parseInt(raw.slice(i, i + 2), 16));
};

export const rgbToHex = (r, g, b) => {
    const part = v => clamp(Math.round(toNumber(v)), 0, 255).toString(16).padStart(2, '0');
    return `#${part(r)}${part(g)}${part(b)}`;
};

export const mixHex = (a, b, t) => {
    const ca = hexToRgb(a);
    const cb = hexToRgb(b);
    const k = clamp(toNumber(t), 0, 1);
    return rgbToHex(ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k);
};

export const makeIcon = (bg, glyph) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">` +
        `<rect x="2" y="2" width="36" height="36" rx="9" fill="${bg}"/>` +
        `<text x="20" y="27" text-anchor="middle" font-size="21" font-family="sans-serif" fill="#ffffff">${glyph}</text>` +
        `</svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
