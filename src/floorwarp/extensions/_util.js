// 扩展共用的小工具：避免每个扩展各自重复一套取值/裁切函数。
export const toNumber = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

export const toText = value => String(value == null ? '' : value);

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const clampInt = (value, min, max) => clamp(Math.round(toNumber(value)), min, max);

// 用内联 SVG 生成 data URI 图标，断网也能显示
export const iconURI = svg => `data:image/svg+xml;base64,${btoa(svg)}`;
