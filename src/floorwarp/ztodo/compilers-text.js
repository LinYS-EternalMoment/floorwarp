/**
 * Ztodo：导出 FloorWarp 专属的两种积木文本语言。
 *   - dofloor：中文积木文本（和 Sonar 读写积木用的是同一套写法）
 *   - GFL（godotfloorlarfe）：英文 opcode 写法，与 dofloor 一一对应
 * 两种都是“原样还原”的文本，不做二次编译，方便直接交给 Sonar 读取或改回积木。
 */

const sections = (project, pick) => {
    const blocks = [];
    project.forEach(t => {
        const body = String(pick(t) || '').replace(/\r\n/g, '\n').trim();
        if (!body) return;
        blocks.push({name: t.isStage ? '舞台' : `角色：${t.name}`, body});
    });
    if (!blocks.length) return [];
    const lines = [];
    blocks.forEach((b, i) => {
        if (i > 0) lines.push('');
        lines.push(b.body);
    });
    return lines;
};

export const generateDofloor = project => {
    const lines = sections(project, t => t.code);
    if (!lines.length) return '';
    return lines.join('\n') + '\n';
};

export const generateGfl = project => {
    const lines = sections(project, t => t.gfl);
    if (!lines.length) return '';
    return lines.join('\n') + '\n';
};

/** 供 Ztodo 面板显示用：每个角色各有多少行文本 */
export const describeTextExport = project => {
    const rows = [];
    project.forEach(t => {
        const name = t.isStage ? '舞台' : t.name;
        rows.push({
            name,
            dofloorLines: String(t.code || '').trim() ? String(t.code).trim().split('\n').length : 0,
            gflLines: String(t.gfl || '').trim() ? String(t.gfl).trim().split('\n').length : 0
        });
    });
    return rows;
};
