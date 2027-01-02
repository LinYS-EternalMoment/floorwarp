import {fwFiles, fwResultText, isDesktopBridge} from '../../system-bridge.js';

const ICON = 'data:image/svg+xml;base64,' + btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="3" y="5" width="34" height="30" rx="6" fill="#0f8a6a"/>' +
    '<path d="M11 29V13h7l3 3h8v13z" fill="#fff" opacity=".95"/>' +
    '<path d="M11 20h18M19 16v13" stroke="#0f8a6a" stroke-width="1.6"/>' +
    '</svg>'
);

const S = 'string';
const N = 'number';
const B = 'Boolean';
const CMD = 'command';
const REP = 'reporter';

/**
 * 项目树扩展：把「项目」当作真实文件夹来搭。
 * 所有路径都被主进程限制在当前项目根目录里，默认是「文档\FloorWarp 项目树」，
 * 可以换根目录，但任何读写都逃不出这个根。
 */
export default class FwFileTreeBlocks {
    constructor (runtime) {
        this.runtime = runtime;
        this.lastMessage = '';
    }

    _ok (res, text) {
        if (!res || !res.ok) {
            this.lastMessage = `错误：${(res && res.error) || '未知错误'}`;
            return false;
        }
        this.lastMessage = text || '完成';
        return true;
    }

    _value (res, pick) {
        if (!res || !res.ok) {
            this.lastMessage = `错误：${(res && res.error) || '未知错误'}`;
            return `错误：${(res && res.error) || '未知错误'}`;
        }
        this.lastMessage = '完成';
        return pick ? pick(res) : '';
    }

    async root (args) {
        const res = await fwFiles.info();
        return this._value(res, r => r.root);
    }

    async rootInfo () {
        const res = await fwFiles.info();
        return this._value(res, r => `根目录：${r.root}\n平台：${r.platform}`);
    }

    async setRoot (args) {
        const raw = String(args.ROOT || '').trim();
        const res = raw ? await fwFiles.setRoot(raw) : await fwFiles.resetRoot();
        return this._ok(res, `项目根目录已设为 ${res && res.root}`) ? '' : '';
    }

    async chooseRoot () {
        const res = await fwFiles.chooseRoot();
        if (res && res.canceled) {
            this.lastMessage = '已取消选择根目录';
            return '';
        }
        this._ok(res, `项目根目录已设为 ${res && res.root}`);
        return '';
    }

    async resetRoot () {
        const res = await fwFiles.resetRoot();
        this._ok(res, `项目根目录已重置为 ${res && res.root}`);
        return '';
    }

    async mkdir (args) {
        const res = await fwFiles.mkdir(String(args.PATH || ''));
        this._ok(res, `已创建文件夹 ${res && res.path}`);
        return '';
    }

    async write (args) {
        const res = await fwFiles.writeFile(String(args.PATH || ''), String(args.TEXT == null ? '' : args.TEXT));
        this._ok(res, `已写入 ${res && res.path}（${res && res.bytes} 字节）`);
        return '';
    }

    async append (args) {
        const res = await fwFiles.appendFile(String(args.PATH || ''), String(args.TEXT == null ? '' : args.TEXT));
        this._ok(res, `已追加到 ${res && res.path}`);
        return '';
    }

    async writeBase64 (args) {
        const res = await fwFiles.writeFile(String(args.PATH || ''), String(args.TEXT || ''), 'base64');
        this._ok(res, `已写入二进制文件 ${res && res.path}`);
        return '';
    }

    async importFile (args) {
        let source = String(args.SRC || '').trim();
        if (!source) {
            const picked = await fwFiles.pickFile();
            if (!picked || !picked.ok) {
                this.lastMessage = '已取消导入';
                return '';
            }
            source = picked.path;
        }
        const res = await fwFiles.importFile(source, String(args.PATH || '').trim() || undefined);
        this._ok(res, `已导入到 ${res && res.to}（${res && res.bytes} 字节）`);
        return '';
    }

    async pickImport () {
        const picked = await fwFiles.pickFile();
        if (!picked || !picked.ok) {
            this.lastMessage = '已取消选择';
            return '';
        }
        const res = await fwFiles.importFile(picked.path);
        this._ok(res, `已导入 ${res && res.to}`);
        return '';
    }

    async copy (args) {
        const res = await fwFiles.copy(String(args.FROM || ''), String(args.TO || ''), true);
        this._ok(res, `已复制 ${res && res.from} → ${res && res.to}`);
        return '';
    }

    async move (args) {
        const res = await fwFiles.move(String(args.FROM || ''), String(args.TO || ''), true);
        this._ok(res, `已移动 ${res && res.from} → ${res && res.to}`);
        return '';
    }

    async remove (args) {
        const res = await fwFiles.remove(String(args.PATH || ''));
        this._ok(res, `已删除 ${res && res.path}`);
        return '';
    }

    async read (args) {
        const res = await fwFiles.readFile(String(args.PATH || ''));
        return this._value(res, r => r.content);
    }

    async readBase64 (args) {
        const res = await fwFiles.readBase64(String(args.PATH || ''));
        return this._value(res, r => r.base64);
    }

    async exists (args) {
        const res = await fwFiles.exists(String(args.PATH || ''));
        return Boolean(res && res.ok && res.exists);
    }

    async isDir (args) {
        const res = await fwFiles.exists(String(args.PATH || ''));
        return Boolean(res && res.ok && res.isDir);
    }

    async isFile (args) {
        const res = await fwFiles.exists(String(args.PATH || ''));
        return Boolean(res && res.ok && res.isFile);
    }

    async listDir (args) {
        const res = await fwFiles.readDir(String(args.PATH || ''));
        return this._value(res, r => r.entries.map(e => (e.isDir ? `${e.name}/` : e.name)).join('\n'));
    }

    async dirCount (args) {
        const res = await fwFiles.readDir(String(args.PATH || ''));
        return res && res.ok ? res.entries.length : 0;
    }

    async tree (args) {
        const path = String(args.PATH || '').trim();
        const depth = Number(args.DEPTH) || 4;
        const res = await fwFiles.tree(path, depth);
        return this._value(res, r => r.text);
    }

    async listFiles (args) {
        const res = await fwFiles.files(String(args.PATH || '').trim(), 800);
        return this._value(res, r => r.files.join('\n'));
    }

    async searchFiles (args) {
        const res = await fwFiles.search(String(args.PATH || '').trim() || '', String(args.QUERY || ''), false);
        return this._value(res, r => r.results.map(x => x.path).join('\n'));
    }

    async searchContent (args) {
        const res = await fwFiles.search(String(args.PATH || '').trim() || '', String(args.QUERY || ''), true);
        return this._value(res, r => r.results.map(x => `${x.path}:${x.line}: ${x.text}`).join('\n'));
    }

    async fileSize (args) {
        const res = await fwFiles.stat(String(args.PATH || ''));
        return res && res.ok && res.exists ? res.size : 0;
    }

    async fileSizeText (args) {
        const res = await fwFiles.stat(String(args.PATH || ''));
        if (!res || !res.ok || !res.exists) return this._value(res, () => '0 B');
        const n = Number(res.size) || 0;
        if (n < 1024) return `${n} B`;
        if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
        return `${(n / 1024 / 1024).toFixed(2)} MB`;
    }

    async pathKind (args) {
        const res = await fwFiles.exists(String(args.PATH || ''));
        if (!res || !res.ok) return '错误';
        if (!res.exists) return '不存在';
        return res.isDir ? '文件夹' : '文件';
    }

    fileName (args) {
        const raw = String(args.PATH || '').replace(/[\\/]+$/, '');
        const parts = raw.split(/[\\/]/);
        return parts[parts.length - 1] || '';
    }

    parentPath (args) {
        const raw = String(args.PATH || '').replace(/[\\/]+$/, '');
        const idx = Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\'));
        return idx >= 0 ? raw.slice(0, idx) : '';
    }

    joinPath (args) {
        const left = String(args.A || '').replace(/[\\/]+$/, '');
        const right = String(args.B || '').replace(/^[\\/]+/, '');
        if (!left) return right;
        if (!right) return left;
        return `${left}/${right}`;
    }

    fileExt (args) {
        const name = String(this.fileName(args) || '');
        const idx = name.lastIndexOf('.');
        return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
    }

    async openPath (args) {
        const res = await fwFiles.openPath(String(args.PATH || ''));
        this._ok(res, `已打开 ${res && res.path}`);
        return '';
    }

    async revealPath (args) {
        const res = await fwFiles.revealPath(String(args.PATH || ''));
        this._ok(res, `已在资源管理器中显示 ${res && res.path}`);
        return '';
    }

    lastResult () {
        return this.lastMessage;
    }

    getInfo () {
        if (!isDesktopBridge()) {
            // 网页版仍可展示积木，运行时统一给出「需要桌面版」的错误
        }
        return {
            id: 'fwfiletree',
            name: '项目树',
            color1: '#0f8a6a',
            color2: '#0b7157',
            color3: '#085c47',
            menuIconURI: ICON,
            blockIconURI: ICON,
            blocks: [
                {blockType: REP, text: '当前项目根目录', func: 'root'},
                {blockType: REP, text: '项目根目录信息', func: 'rootInfo'},
                {blockType: CMD, text: '设置项目根目录为 [ROOT]（留空则重置）', arguments: {ROOT: {type: S, defaultValue: ''}}, func: 'setRoot'},
                {blockType: CMD, text: '选择项目根目录…', func: 'chooseRoot'},
                {blockType: CMD, text: '重置项目根目录', func: 'resetRoot'},
                '---',
                {blockType: CMD, text: '新建文件夹 [PATH]', arguments: {PATH: {type: S, defaultValue: 'src'}}, func: 'mkdir'},
                {blockType: CMD, text: '把 [TEXT] 写入文件 [PATH]', arguments: {TEXT: {type: S, defaultValue: 'hello'}, PATH: {type: S, defaultValue: 'README.md'}}, func: 'write'},
                {blockType: CMD, text: '把 [TEXT] 追加到文件 [PATH]', arguments: {TEXT: {type: S, defaultValue: 'hello'}, PATH: {type: S, defaultValue: 'notes.txt'}}, func: 'append'},
                {blockType: CMD, text: '把 Base64 数据 [TEXT] 写入文件 [PATH]', arguments: {TEXT: {type: S, defaultValue: ''}, PATH: {type: S, defaultValue: 'assets/a.txt'}}, func: 'writeBase64'},
                {blockType: CMD, text: '导入外部文件 [SRC] 到 [PATH]（来源留空则弹窗选择）', arguments: {SRC: {type: S, defaultValue: ''}, PATH: {type: S, defaultValue: ''}}, func: 'importFile'},
                {blockType: CMD, text: '选择外部文件并导入项目树', func: 'pickImport'},
                {blockType: CMD, text: '复制 [FROM] 到 [TO]', arguments: {FROM: {type: S, defaultValue: 'a.txt'}, TO: {type: S, defaultValue: 'backup/a.txt'}}, func: 'copy'},
                {blockType: CMD, text: '移动 [FROM] 到 [TO]', arguments: {FROM: {type: S, defaultValue: 'a.txt'}, TO: {type: S, defaultValue: 'archive/a.txt'}}, func: 'move'},
                {blockType: CMD, text: '删除 [PATH]', arguments: {PATH: {type: S, defaultValue: 'temp.txt'}}, func: 'remove'},
                '---',
                {blockType: REP, text: '读取文件 [PATH] 的文本', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'read'},
                {blockType: REP, text: '读取文件 [PATH] 的 Base64', arguments: {PATH: {type: S, defaultValue: 'assets/icon.png'}}, func: 'readBase64'},
                {blockType: B, text: '路径 [PATH] 存在？', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'exists'},
                {blockType: B, text: '路径 [PATH] 是文件夹？', arguments: {PATH: {type: S, defaultValue: 'src'}}, func: 'isDir'},
                {blockType: B, text: '路径 [PATH] 是文件？', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'isFile'},
                {blockType: REP, text: '路径 [PATH] 的类型', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'pathKind'},
                {blockType: REP, text: '列出目录 [PATH]（换行分隔）', arguments: {PATH: {type: S, defaultValue: ''}}, func: 'listDir'},
                {blockType: REP, text: '目录 [PATH] 的条目数', arguments: {PATH: {type: S, defaultValue: ''}}, func: 'dirCount'},
                {blockType: REP, text: '项目树（目录 [PATH]，深度 [DEPTH]）', arguments: {PATH: {type: S, defaultValue: ''}, DEPTH: {type: N, defaultValue: 4}}, func: 'tree'},
                {blockType: REP, text: '列出目录 [PATH] 下所有文件（换行分隔）', arguments: {PATH: {type: S, defaultValue: ''}}, func: 'listFiles'},
                {blockType: REP, text: '在 [PATH] 中搜索文件名 [QUERY]', arguments: {PATH: {type: S, defaultValue: ''}, QUERY: {type: S, defaultValue: 'main'}}, func: 'searchFiles'},
                {blockType: REP, text: '在 [PATH] 中搜索包含 [QUERY] 的内容', arguments: {PATH: {type: S, defaultValue: ''}, QUERY: {type: S, defaultValue: 'TODO'}}, func: 'searchContent'},
                '---',
                {blockType: REP, text: '文件 [PATH] 的大小（字节）', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'fileSize'},
                {blockType: REP, text: '文件 [PATH] 的大小（可读）', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'fileSizeText'},
                {blockType: REP, text: '[PATH] 的文件名', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'fileName'},
                {blockType: REP, text: '[PATH] 的父目录', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'parentPath'},
                {blockType: REP, text: '[PATH] 的扩展名', arguments: {PATH: {type: S, defaultValue: 'src/main.gd'}}, func: 'fileExt'},
                {blockType: REP, text: '拼接路径 [A] / [B]', arguments: {A: {type: S, defaultValue: 'src'}, B: {type: S, defaultValue: 'main.gd'}}, func: 'joinPath'},
                {blockType: CMD, text: '用系统程序打开 [PATH]', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'openPath'},
                {blockType: CMD, text: '在资源管理器中显示 [PATH]', arguments: {PATH: {type: S, defaultValue: 'README.md'}}, func: 'revealPath'},
                {blockType: REP, text: '上次文件操作结果', func: 'lastResult'}
            ]
        };
    }
}
