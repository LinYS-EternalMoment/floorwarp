import React from 'react';

/**
 * 快捷键与命令内核。
 *
 * 编辑器里每个可以“一键完成”的动作都写成一个命令对象：
 *   {id, title, group, combo, keywords, run, when, allowInInput}
 * 顶部按钮、命令面板（Ctrl+K）和快捷键速查（F1）都从同一份命令表派生，
 * 因此新增动作只需要在一处登记，不会出现“按钮有、快捷键没有”的割裂感。
 */

const isMacPlatform = () => (
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')
);

/** 组合键描述器：combo('s', {ctrl: true}) */
export const combo = (key, mods = {}) => ({
    key: String(key).toLowerCase(),
    ctrl: Boolean(mods.ctrl),
    shift: Boolean(mods.shift),
    alt: Boolean(mods.alt)
});

const KEY_LABEL = {
    space: 'Space',
    esc: 'Esc',
    delete: 'Delete',
    backspace: 'Backspace',
    left: '←',
    right: '→',
    up: '↑',
    down: '↓',
    '`': '`',
    '?': '?'
};

export const formatCombo = value => {
    if (!value) return '';
    const list = Array.isArray(value) ? value : [value];
    return list.map(spec => {
        const parts = [];
        if (spec.ctrl) parts.push(isMacPlatform() ? '⌘' : 'Ctrl');
        if (spec.alt) parts.push(isMacPlatform() ? '⌥' : 'Alt');
        if (spec.shift) parts.push(isMacPlatform() ? '⇧' : 'Shift');
        parts.push(KEY_LABEL[spec.key] || spec.key.toUpperCase());
        return parts.join(isMacPlatform() ? '' : '+');
    }).join(' / ');
};

/** 把 KeyboardEvent 归一化成组合键里的 key */
const eventKey = event => {
    const raw = event.key || '';
    if (raw === ' ' || event.code === 'Space') return 'space';
    if (raw === 'Escape' || event.code === 'Escape') return 'esc';
    if (raw === 'Delete') return 'delete';
    if (raw === 'Backspace') return 'backspace';
    if (raw.indexOf('Arrow') === 0) return raw.slice(5).toLowerCase();
    return raw.toLowerCase();
};

const matchesCombo = (event, spec) => {
    if (!spec) return false;
    const ctrl = event.ctrlKey || event.metaKey;
    return eventKey(event) === spec.key &&
        ctrl === Boolean(spec.ctrl) &&
        Boolean(event.shiftKey) === Boolean(spec.shift) &&
        Boolean(event.altKey) === Boolean(spec.alt);
};

const isEditable = el => {
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
};

const within = (el, selector) => Boolean(el && el.closest && el.closest(selector));

const BLOCKLY_SELECTOR = '.blocklySvg, .blocklyWidgetDiv, .blocklyTooltipDiv, .injectionDiv';
const MODELER_SELECTOR = '[data-fw-surface="modeler"]';

/** 当前焦点是否落在会自己解释按键的区域（输入框 / 积木 / 建模器） */
export const resolveKeyGuard = event => {
    const target = event.target;
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    return {
        // 输入状态以焦点为准（输入法、粘贴等都由控件自己处理）
        typing: isEditable(target) || isEditable(active),
        // 积木区只看按键事件的落点：焦点残留在积木区但用户已经在画布上操作时，
        // 编辑器快捷键仍应生效，否则会出现「点了画布 Ctrl+Z 却撤销积木」的割裂
        blocks: within(target, BLOCKLY_SELECTOR),
        // 3D 建模器挂着时（G / R / S / Tab / 1-3 等自带快捷键），按键默认归它
        modeler: typeof document !== 'undefined' && Boolean(document.querySelector(MODELER_SELECTOR)),
        overlay: typeof document !== 'undefined' && Boolean(document.querySelector('.ReactModal__Content'))
    };
};

export const searchCommands = (commands, query) => {
    const keyword = String(query || '').trim().toLowerCase();
    const list = (commands || []).filter(command => command && command.title);
    if (!keyword) return list;
    const scored = [];
    list.forEach(command => {
        const title = command.title.toLowerCase();
        const group = (command.group || '').toLowerCase();
        const extra = String(command.keywords || '').toLowerCase();
        const combos = (Array.isArray(command.combo) ? command.combo : [command.combo])
            .filter(Boolean)
            .map(spec => formatCombo(spec).toLowerCase())
            .join(' ');
        let score = -1;
        if (title.indexOf(keyword) === 0) score = 0;
        else if (title.indexOf(keyword) > 0) score = 1;
        else if (group.indexOf(keyword) >= 0) score = 2;
        else if (extra.indexOf(keyword) >= 0) score = 3;
        else if (combos.indexOf(keyword) >= 0) score = 4;
        if (score >= 0) scored.push({command, score});
    });
    scored.sort((a, b) => (a.score - b.score) || a.command.title.localeCompare(b.command.title));
    return scored.map(item => item.command);
};

/** 把命令表按分组聚合成帮助面板数据（只保留有快捷键的命令） */
export const groupShortcuts = commands => {
    const order = [];
    const map = new Map();
    (commands || []).forEach(command => {
        if (!command || !command.combo) return;
        const group = command.group || '其他';
        if (!map.has(group)) {
            map.set(group, []);
            order.push(group);
        }
        map.get(group).push(command);
    });
    return order.map(group => ({group, items: map.get(group)}));
};

/**
 * 注册全局快捷键。
 * - 输入框、积木区、3D 建模器内的按键默认交给它们自己处理，
 *   只有标记 allowInInput 的命令（保存、命令面板、帮助）会穿透。
 * - 命令数组每次渲染重建，内部用 ref 保持最新闭包。
 */
export const useShortcuts = commands => {
    const ref = React.useRef(commands);
    ref.current = commands;
    React.useEffect(() => {
        const onKeyDown = event => {
            if (event.isComposing || event.defaultPrevented) return;
            if (!event.key) return;
            const guard = resolveKeyGuard(event);
            const list = ref.current || [];
            for (let i = 0; i < list.length; i++) {
                const command = list[i];
                if (!command || !command.run || !command.combo) continue;
                const combos = Array.isArray(command.combo) ? command.combo : [command.combo];
                if (!combos.some(spec => matchesCombo(event, spec))) continue;
                const busy = guard.typing || guard.blocks || guard.modeler || guard.overlay;
                const modelerOnly = guard.modeler && !guard.typing && !guard.blocks && !guard.overlay;
                if (busy && !command.allowInInput && !(command.allowInModeler && modelerOnly)) continue;
                if (command.when && !command.when()) continue;
                event.preventDefault();
                command.run(event);
                return;
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
};
