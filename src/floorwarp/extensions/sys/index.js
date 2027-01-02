import {fwSystem, formatBytes} from '../../system-bridge.js';

const ICON = 'data:image/svg+xml;base64,' + btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">' +
    '<rect x="3" y="5" width="34" height="30" rx="6" fill="#3d6dff"/>' +
    '<rect x="11" y="12" width="18" height="12" rx="2" fill="none" stroke="#fff" stroke-width="2.2"/>' +
    '<path d="M15 28h10M20 24v4" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' +
    '<circle cx="15" cy="18" r="1.6" fill="#fff"/><path d="M19 18h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>'
);

const S = 'string';
const N = 'number';
const REP = 'reporter';
const CMD = 'command';
const BOOL = 'Boolean';

/** 系统信息扩展：读取本机环境、环境变量、剪贴板、系统通知与外部链接 */
export default class FwSystemBlocks {
    constructor (runtime) {
        this.runtime = runtime;
        this.lastMessage = '';
        this._cache = null;
        this._cacheAt = 0;
    }

    async _info () {
        const now = Date.now();
        if (this._cache && now - this._cacheAt < 1500) return this._cache;
        const res = await fwSystem.info();
        if (res && res.ok) {
            this._cache = res;
            this._cacheAt = now;
        }
        return res;
    }

    async _pick (key) {
        const res = await this._info();
        if (!res || !res.ok) return `错误：${(res && res.error) || '无法读取系统信息'}`;
        return res[key] == null ? '' : res[key];
    }

    async platformName () {
        const p = await this._pick('platform');
        return {win32: 'Windows', darwin: 'macOS', linux: 'Linux'}[p] || p;
    }

    async arch () { return this._pick('arch'); }
    async hostname () { return this._pick('hostname'); }
    async username () { return this._pick('username'); }
    async osVersion () { return this._pick('osVersion'); }
    async release () { return this._pick('release'); }
    async cpuModel () { return this._pick('cpuModel'); }
    async cpuCount () { return this._pick('cpuCount'); }
    async appVersion () { return this._pick('appVersion'); }
    async electron () { return this._pick('electron'); }
    async chrome () { return this._pick('chrome'); }
    async node () { return this._pick('node'); }
    async home () { return this._pick('home'); }
    async documents () { return this._pick('documents'); }
    async userData () { return this._pick('userData'); }
    async projectRoot () {
        const res = await this._info();
        if (!res || !res.ok) return `错误：${(res && res.error) || ''}`;
        return res.root || '';
    }

    async totalMemMB () {
        const bytes = await this._pick('totalMem');
        return Math.round((Number(bytes) || 0) / 1024 / 1024);
    }

    async freeMemMB () {
        const bytes = await this._pick('freeMem');
        return Math.round((Number(bytes) || 0) / 1024 / 1024);
    }

    async totalMemText () { return formatBytes(await this._pick('totalMem')); }
    async freeMemText () { return formatBytes(await this._pick('freeMem')); }

    async uptimeSec () { return Math.round(Number(await this._pick('uptime')) || 0); }

    async uptimeText () {
        const sec = Math.round(Number(await this._pick('uptime')) || 0);
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        return d > 0 ? `${d}天 ${h}小时 ${m}分钟` : (h > 0 ? `${h}小时 ${m}分钟` : `${m}分钟`);
    }

    async env (args) {
        const key = String(args.KEY || '').trim();
        if (!key) return '';
        const res = await fwSystem.env(key);
        if (!res || !res.ok) return `错误：${(res && res.error) || '读取失败'}`;
        return res.value;
    }

    async clipboardRead () {
        const res = await fwSystem.clipboardRead();
        if (!res || !res.ok) return `错误：${(res && res.error) || '读取剪贴板失败'}`;
        return res.text;
    }

    async clipboardWrite (args) {
        const res = await fwSystem.clipboardWrite(String(args.TEXT == null ? '' : args.TEXT));
        this.lastMessage = res && res.ok ? '已写入剪贴板' : `错误：${(res && res.error) || '写入失败'}`;
        return '';
    }

    async clipboardClear () {
        const res = await fwSystem.clipboardWrite('');
        this.lastMessage = res && res.ok ? '已清空剪贴板' : `错误：${(res && res.error) || '清空失败'}`;
        return '';
    }

    async notify (args) {
        const res = await fwSystem.notify(String(args.TITLE || 'FloorWarp'), String(args.BODY || ''));
        this.lastMessage = res && res.ok ? '已发送通知' : `错误：${(res && res.error) || '通知失败'}`;
        return '';
    }

    async openUrl (args) {
        const res = await fwSystem.openExternal(String(args.URL || ''));
        this.lastMessage = res && res.ok ? '已打开链接' : `错误：${(res && res.error) || '打开失败'}`;
        return '';
    }

    lastResult () {
        return this.lastMessage;
    }

    getInfo () {
        return {
            id: 'fwsys',
            name: '系统信息',
            color1: '#3d6dff',
            color2: '#2f57d6',
            color3: '#2442a8',
            menuIconURI: ICON,
            blockIconURI: ICON,
            blocks: [
                {blockType: REP, text: '操作系统', func: 'platformName'},
                {blockType: REP, text: '处理器架构', func: 'arch'},
                {blockType: REP, text: '计算机名', func: 'hostname'},
                {blockType: REP, text: '当前用户名', func: 'username'},
                {blockType: REP, text: '系统版本', func: 'osVersion'},
                {blockType: REP, text: 'CPU 型号', func: 'cpuModel'},
                {blockType: REP, text: 'CPU 核心数', func: 'cpuCount'},
                '---',
                {blockType: REP, text: '总内存（MB）', func: 'totalMemMB'},
                {blockType: REP, text: '可用内存（MB）', func: 'freeMemMB'},
                {blockType: REP, text: '总内存（可读）', func: 'totalMemText'},
                {blockType: REP, text: '可用内存（可读）', func: 'freeMemText'},
                {blockType: REP, text: '系统开机时长（秒）', func: 'uptimeSec'},
                {blockType: REP, text: '系统开机时长（可读）', func: 'uptimeText'},
                '---',
                {blockType: REP, text: 'FloorWarp 版本', func: 'appVersion'},
                {blockType: REP, text: 'Electron 版本', func: 'electron'},
                {blockType: REP, text: 'Node 版本', func: 'node'},
                {blockType: REP, text: 'Chrome 版本', func: 'chrome'},
                {blockType: REP, text: '用户主目录', func: 'home'},
                {blockType: REP, text: '文档目录', func: 'documents'},
                {blockType: REP, text: '应用数据目录', func: 'userData'},
                {blockType: REP, text: '项目根目录', func: 'projectRoot'},
                '---',
                {blockType: REP, text: '环境变量 [KEY]', arguments: {KEY: {type: S, defaultValue: 'PATH'}}, func: 'env'},
                {blockType: REP, text: '剪贴板文本', func: 'clipboardRead'},
                {blockType: CMD, text: '把剪贴板设为 [TEXT]', arguments: {TEXT: {type: S, defaultValue: 'hello'}}, func: 'clipboardWrite'},
                {blockType: CMD, text: '清空剪贴板', func: 'clipboardClear'},
                {blockType: CMD, text: '发送系统通知：标题 [TITLE] 内容 [BODY]', arguments: {TITLE: {type: S, defaultValue: 'FloorWarp'}, BODY: {type: S, defaultValue: '通知内容'}}, func: 'notify'},
                {blockType: CMD, text: '用浏览器打开链接 [URL]', arguments: {URL: {type: S, defaultValue: 'https://github.com/'}}, func: 'openUrl'},
                {blockType: REP, text: '上次系统操作结果', func: 'lastResult'}
            ]
        };
    }
}
