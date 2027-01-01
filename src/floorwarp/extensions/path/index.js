const ICON = 'data:image/svg+xml;base64,' + btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="3" y="5" width="34" height="30" rx="6" fill="#7c5cff"/>' +
    '<path d="M9 26c5-12 11-12 13-6s6 6 9-4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="9" cy="26" r="2.4" fill="#fff"/><circle cx="31" cy="16" r="2.4" fill="#fff"/>' +
    '</svg>'
);

const S = 'string';
const REP = 'reporter';

/** 路径工具箱：跨平台处理路径字符串，不触碰磁盘，网页版与桌面版都能用 */
export default class FwPathBlocks {
    constructor (runtime) {
        this.runtime = runtime;
    }

    _norm (value) {
        return String(value == null ? '' : value).trim().replace(/\\/g, '/');
    }

    join (args) {
        const a = this._norm(args.A).replace(/\/+$/, '');
        const b = this._norm(args.B).replace(/^\/+/, '');
        if (!a) return b;
        if (!b) return a;
        return `${a}/${b}`;
    }

    join3 (args) {
        return this.join({A: this.join({A: args.A, B: args.B}), B: args.C});
    }

    dirname (args) {
        const raw = this._norm(args.PATH).replace(/\/+$/, '');
        const idx = raw.lastIndexOf('/');
        if (idx < 0) return '';
        if (idx === 0) return '/';
        return raw.slice(0, idx);
    }

    filename (args) {
        const raw = this._norm(args.PATH).replace(/\/+$/, '');
        const idx = raw.lastIndexOf('/');
        return idx < 0 ? raw : raw.slice(idx + 1);
    }

    stem (args) {
        const name = this.filename(args);
        const idx = name.lastIndexOf('.');
        return idx > 0 ? name.slice(0, idx) : name;
    }

    ext (args) {
        const name = this.filename(args);
        const idx = name.lastIndexOf('.');
        return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
    }

    normalize (args) {
        let raw = this._norm(args.PATH);
        if (!raw) return '.';
        const driveMatch = raw.match(/^([A-Za-z]:)(\/|$)/);
        const drive = driveMatch ? driveMatch[1] : '';
        if (drive) raw = raw.slice(2);
        const absolute = raw.startsWith('/');
        const parts = [];
        for (const part of raw.split('/')) {
            if (!part || part === '.') continue;
            if (part === '..') {
                if (parts.length && parts[parts.length - 1] !== '..') parts.pop();
                else if (!absolute) parts.push('..');
            } else {
                parts.push(part);
            }
        }
        const body = parts.join('/');
        if (drive) return `${drive}/${body}`;
        return `${absolute ? '/' : ''}${body}` || (absolute ? '/' : '.');
    }

    isAbsolute (args) {
        const raw = this._norm(args.PATH);
        return raw.startsWith('/') || /^[A-Za-z]:\//.test(raw);
    }

    isInside (args) {
        const parent = this.normalize({PATH: args.PARENT}).toLowerCase();
        const child = this.normalize({PATH: args.CHILD}).toLowerCase();
        if (parent === '.') return !child.startsWith('..') && !child.startsWith('/');
        return child === parent || child.startsWith(`${parent}/`);
    }

    depth (args) {
        const raw = this.normalize({PATH: args.PATH});
        if ([ '', '.', '/' ].includes(raw)) return 0;
        return raw.split('/').filter(Boolean).length;
    }

    swapExt (args) {
        const name = this.filename({PATH: args.PATH});
        const ext = String(args.EXT || '').replace(/^\./, '');
        const stem = name.lastIndexOf('.') > 0 ? name.slice(0, name.lastIndexOf('.')) : name;
        const next = ext ? `${stem}.${ext}` : stem;
        const dir = this.dirname({PATH: args.PATH});
        return dir && dir !== '/' ? `${dir}/${next}` : next;
    }

    fromWin (args) {
        return this._norm(args.PATH);
    }

    getInfo () {
        return {
            id: 'fwpath',
            name: '路径工具',
            color1: '#7c5cff',
            color2: '#6446d6',
            color3: '#4f35b0',
            menuIconURI: ICON,
            blockIconURI: ICON,
            blocks: [
                {blockType: REP, text: '拼接路径 [A] 与 [B]', arguments: {A: {type: S, defaultValue: 'src'}, B: {type: S, defaultValue: 'main.gd'}}, func: 'join'},
                {blockType: REP, text: '拼接路径 [A] / [B] / [C]', arguments: {A: {type: S, defaultValue: 'project'}, B: {type: S, defaultValue: 'src'}, C: {type: S, defaultValue: 'player.gd'}}, func: 'join3'},
                {blockType: REP, text: '路径 [PATH] 的目录', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'dirname'},
                {blockType: REP, text: '路径 [PATH] 的文件名', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'filename'},
                {blockType: REP, text: '路径 [PATH] 的文件名（不含扩展名）', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'stem'},
                {blockType: REP, text: '路径 [PATH] 的扩展名', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'ext'},
                {blockType: REP, text: '替换路径 [PATH] 的扩展名为 [EXT]', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}, EXT: {type: S, defaultValue: 'tscn'}}, func: 'swapExt'},
                {blockType: REP, text: '规范化路径 [PATH]', arguments: {PATH: {type: S, defaultValue: 'src/../src/./main.gd'}}, func: 'normalize'},
                {blockType: REP, text: '把反斜杠路径 [PATH] 转成 / 分隔', arguments: {PATH: {type: S, defaultValue: 'src\\scripts\\main.gd'}}, func: 'fromWin'},
                {blockType: 'Boolean', text: '路径 [PATH] 是绝对路径？', arguments: {PATH: {type: S, defaultValue: 'C:/project'}}, func: 'isAbsolute'},
                {blockType: 'Boolean', text: '路径 [CHILD] 位于 [PARENT] 之内？', arguments: {CHILD: {type: S, defaultValue: 'src/main.gd'}, PARENT: {type: S, defaultValue: 'src'}}, func: 'isInside'},
                {blockType: REP, text: '路径 [PATH] 的层级深度', arguments: {PATH: {type: S, defaultValue: 'src/scripts/main.gd'}}, func: 'depth'}
            ]
        };
    }
}
