import {fwSystem} from '../../system-bridge.js';

const ICON = 'data:image/svg+xml;base64,' + btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="3" y="5" width="34" height="30" rx="6" fill="#1f2430"/>' +
    '<path d="M10 14l6 5-6 5" fill="none" stroke="#7ee787" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M19 25h10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' +
    '</svg>'
);

const S = 'string';
const N = 'number';
const REP = 'reporter';
const CMD = 'command';

/** 命令行扩展：从积木里执行本机命令并读回输出、错误与退出码 */
export default class FwTerminalBlocks {
    constructor (runtime) {
        this.runtime = runtime;
        this.last = {stdout: '', stderr: '', code: -1, ok: false, error: ''};
    }

    async _run (command, cwd, timeoutMs) {
        const cmd = String(command == null ? '' : command);
        if (!cmd.trim()) {
            this.last = {stdout: '', stderr: '', code: -1, ok: false, error: '命令为空'};
            return this.last;
        }
        const options = {timeoutMs: Number(timeoutMs) || 15000};
        if (cwd) options.cwd = String(cwd);
        const res = await fwSystem.exec(cmd, options);
        if (!res || typeof res !== 'object') {
            this.last = {stdout: '', stderr: '', code: -1, ok: false, error: '桌面桥不可用'};
        } else {
            this.last = {
                stdout: String(res.stdout || ''),
                stderr: String(res.stderr || ''),
                code: Number(res.code == null ? (res.ok ? 0 : -1) : res.code),
                ok: Boolean(res.ok),
                error: String(res.error || '')
            };
        }
        return this.last;
    }

    _outText (text) {
        const s = String(text || '').replace(/\s+$/, '');
        return s || '(无输出)';
    }

    async run (args) {
        await this._run(args.CMD, '', args.MS);
        return '';
    }

    async runIn (args) {
        await this._run(args.CMD, String(args.CWD || ''), args.MS);
        return '';
    }

    async execOut (args) {
        const res = await this._run(args.CMD, '', args.MS);
        if (!res.stderr.trim()) return this._outText(res.stdout);
        return this._outText(res.stdout ? `${res.stdout}\n${res.stderr}` : res.stderr);
    }

    async execErr (args) {
        const res = await this._run(args.CMD, '', args.MS);
        if (res.error) return res.error;
        return res.stderr || '';
    }

    async execCode (args) {
        const res = await this._run(args.CMD, '', args.MS);
        return res.code;
    }

    async execOk (args) {
        const res = await this._run(args.CMD, '', args.MS);
        return res.ok;
    }

    lastOut () {
        const res = this.last;
        if (res.error && !res.stdout && !res.stderr) return `错误：${res.error}`;
        return this._outText(res.stdout ? res.stdout : res.stderr);
    }

    lastErr () {
        return this.last.error || this.last.stderr || '';
    }

    lastCode () {
        return this.last.code;
    }

    lastOk () {
        return this.last.ok;
    }

    clear () {
        this.last = {stdout: '', stderr: '', code: -1, ok: false, error: ''};
        return '';
    }

    getInfo () {
        return {
            id: 'fwterm',
            name: '命令行',
            color1: '#1f2430',
            color2: '#161a24',
            color3: '#0e1118',
            menuIconURI: ICON,
            blockIconURI: ICON,
            blocks: [
                {blockType: CMD, text: '在项目根目录执行命令 [CMD] 超时 [MS] 毫秒', arguments: {CMD: {type: S, defaultValue: 'dir'}, MS: {type: N, defaultValue: 15000}}, func: 'run'},
                {blockType: CMD, text: '在目录 [CWD] 执行命令 [CMD] 超时 [MS] 毫秒', arguments: {CWD: {type: S, defaultValue: 'src'}, CMD: {type: S, defaultValue: 'dir'}, MS: {type: N, defaultValue: 15000}}, func: 'runIn'},
                {blockType: REP, text: '执行命令 [CMD] 并取输出', arguments: {CMD: {type: S, defaultValue: 'echo hello'}}, func: 'execOut'},
                {blockType: REP, text: '执行命令 [CMD] 并取错误输出', arguments: {CMD: {type: S, defaultValue: 'echo err 1>&2'}}, func: 'execErr'},
                {blockType: REP, text: '执行命令 [CMD] 并取退出码', arguments: {CMD: {type: S, defaultValue: 'echo hello'}}, func: 'execCode'},
                {blockType: 'Boolean', text: '执行命令 [CMD] 成功？', arguments: {CMD: {type: S, defaultValue: 'echo hello'}}, func: 'execOk'},
                '---',
                {blockType: REP, text: '上次命令输出', func: 'lastOut'},
                {blockType: REP, text: '上次命令错误输出', func: 'lastErr'},
                {blockType: REP, text: '上次命令退出码', func: 'lastCode'},
                {blockType: 'Boolean', text: '上次命令成功？', func: 'lastOk'},
                {blockType: CMD, text: '清空上次命令记录', func: 'clear'}
            ]
        };
    }
}
