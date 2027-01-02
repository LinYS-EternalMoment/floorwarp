import {fwFiles, fwSystem} from '../system-bridge.js';

/** Sonar 与工作区文件（项目树）之间的桥接与解析工具 */

export const workspaceAvailable = () => fwFiles.available();

export const wsInfo = () => fwFiles.info();

export const wsList = async (limit = 400) => {
    const res = await fwFiles.files('', limit);
    if (!res || !res.ok) return {ok: false, error: (res && res.error) || '无法读取工作区', files: []};
    return {ok: true, files: res.files, truncated: res.truncated, root: res.root};
};

export const wsRead = path => fwFiles.readFile(path);
export const wsWrite = (path, content) => fwFiles.writeFile(path, content);
export const wsAppend = (path, content) => fwFiles.appendFile(path, content);
export const wsRemove = path => fwFiles.remove(path);
export const wsMkdir = path => fwFiles.mkdir(path);
export const wsStat = path => fwFiles.stat(path);
export const wsTree = (path = '', depth = 4) => fwFiles.tree(path, depth);
export const wsSearch = (query, content = true) => fwFiles.search('', query, content);
export const wsExec = (command, timeoutMs = 20000) => fwSystem.exec(command, {timeoutMs});

const parsePathMeta = meta => {
    const clean = String(meta || '').trim();
    if (!clean) return '';
    const m = clean.match(/path\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s]+))/i);
    if (m) return String(m[1] || m[2] || m[3] || '').trim();
    const first = clean.split(/\s+/)[0] || '';
    if (/^[^\s]+$/.test(first) && /[./\\]/.test(first)) return first.replace(/^["']|["']$/g, '');
    return '';
};

/**
 * 把助手回复拆成文本块与可执行操作块：
 * dofloor（积木整体替换）、file（写文件）、append（追加）、delete（删除）、exec（执行命令）
 */
export const parseMessageParts = content => {
    const text = String(content || '');
    if (!text) return [];
    const lines = text.split(/\r?\n/);
    const parts = [];
    let buf = [];
    const flush = () => {
        if (!buf.length) return;
        const joined = buf.join('\n');
        if (joined.trim()) parts.push({type: 'text', text: joined});
        buf = [];
    };
    let i = 0;
    while (i < lines.length) {
        const open = lines[i].match(/^```([A-Za-z0-9_-]+)(?:[ \t]+(.*))?$/);
        if (!open) {
            buf.push(lines[i]);
            i += 1;
            continue;
        }
        const lang = open[1].toLowerCase();
        const meta = (open[2] || '').trim();
        const supported = ['dofloor', 'gfl', 'file', 'append', 'delete', 'exec'];
        if (!supported.includes(lang)) {
            buf.push(lines[i]);
            i += 1;
            continue;
        }
        let j = i + 1;
        while (j < lines.length && lines[j].trim() !== '```') j += 1;
        if (j >= lines.length) {
            // 没有闭合围栏，当普通文字显示
            buf.push(lines[i]);
            i += 1;
            continue;
        }
        const body = lines.slice(i + 1, j).join('\n').replace(/\s+$/, '');
        flush();
        if (lang === 'dofloor' || lang === 'gfl') {
            parts.push({type: 'dofloor', hint: meta, code: body});
        } else if (lang === 'exec') {
            parts.push({type: 'exec', command: body.trim(), code: body});
        } else {
            let path = parsePathMeta(meta);
            if (!path && lang === 'delete') path = meta.replace(/^["']|["']$/g, '').trim();
            parts.push({type: lang, path, hint: meta, code: body});
        }
        i = j + 1;
    }
    flush();
    return parts;
};

/** 粗略统计文件改动行数：新增 / 删除（基于行频次，足够做卡片提示） */
export const diffStat = (before, after) => {
    const a = String(before == null ? '' : before).split(/\r?\n/);
    const b = String(after == null ? '' : after).split(/\r?\n/);
    if (a.length === 1 && a[0] === '' && b.length === 1 && b[0] === '') return {added: 0, removed: 0, total: 0};
    const counts = new Map();
    for (const line of a) counts.set(line, (counts.get(line) || 0) + 1);
    let added = 0;
    for (const line of b) {
        const n = counts.get(line) || 0;
        if (n > 0) counts.set(line, n - 1);
        else added += 1;
    }
    let removed = 0;
    for (const n of counts.values()) removed += n;
    if (a.length === 1 && a[0] === '') removed = 0;
    return {added, removed, total: b.length};
};

/** 拼工作区上下文：根目录、文件清单、通过 @ 引用的文件内容 */
export const buildWorkspaceContext = async ({refs = [], includeList = true, maxList = 140, maxRefChars = 36000} = {}) => {
    const chunks = [];
    if (!fwFiles.available()) {
        return {text: '（当前不是桌面版，没有本地工作区文件权限）', files: [], root: ''};
    }
    let files = [];
    let root = '';
    if (includeList) {
        const res = await wsList(maxList);
        if (res.ok) {
            files = res.files;
            root = res.root || '';
            chunks.push(`工作区根目录：${root}\n工作区文件列表（最多 ${maxList} 个，按路径排序）：\n${files.length ? files.map(p => `- ${p}`).join('\n') : '（空）'}${res.truncated ? '\n...（还有更多文件未列出）' : ''}`);
        } else {
            chunks.push(`工作区文件列表读取失败：${res.error}`);
        }
    }
    let budget = maxRefChars;
    for (const rawPath of refs.slice(0, 8)) {
        const path = String(rawPath || '').replace(/^@/, '').trim();
        if (!path) continue;
        if (budget <= 0) {
            chunks.push(`【引用文件 ${path}】因上下文长度限制未展开`);
            break;
        }
        const res = await fwFiles.readFile(path);
        if (!res || !res.ok) {
            chunks.push(`【引用文件 ${path}】读取失败：${(res && res.error) || '未知错误'}`);
            continue;
        }
        const body = res.content.length > budget ? `${res.content.slice(0, budget)}\n...(已截断)` : res.content;
        budget -= body.length;
        chunks.push(`【引用文件 ${path}】\n${body}`);
    }
    return {text: chunks.join('\n\n'), files, root};
};

/** 从一段输入里提取 @路径（供发送时自动补读引用） */
export const extractMentions = text => {
    const out = [];
    const re = /@([A-Za-z0-9_\-./\\\u4e00-\u9fa5]+)/g;
    let m = re.exec(String(text || ''));
    while (m) {
        const p = m[1].replace(/[.,;:]+$/, '');
        if (p && !out.includes(p)) out.push(p);
        m = re.exec(String(text || ''));
    }
    return out;
};
