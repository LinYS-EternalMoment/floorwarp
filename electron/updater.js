// FloorWarp 热更新：查 GitHub 最新 Release，下载新版本体，退出后替换固定本体并重建快捷方式
// 只在 Windows 生效；安装器勾选热更新时会写 HKCU\Software\FloorWarp\AutoUpdate
const {app, dialog, ipcMain} = require('electron');
const fs = require('fs');
const path = require('path');
const https = require('https');
const {execFile, spawn} = require('child_process');

const REPO = 'LinYS-EternalMoment/floorwarp';
const API = `https://api.github.com/repos/${REPO}/releases/latest`;
const HOME = path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'FloorWarp');
const CONFIG = path.join(HOME, 'update.json');
const EXE = path.join(HOME, 'FloorWarp.exe');
const REG_PATH = 'HKCU\\Software\\FloorWarp';

function ensureDir (dir) {
    fs.mkdirSync(dir, {recursive: true});
}

function readConfig () {
    try {
        return JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
    } catch (e) {
        return {};
    }
}

function writeConfig (patch) {
    ensureDir(HOME);
    const next = Object.assign({}, readConfig(), patch);
    fs.writeFileSync(CONFIG, JSON.stringify(next, null, 2), 'utf8');
    return next;
}

function readRegistryFlag () {
    return new Promise(resolve => {
        execFile('reg', ['query', REG_PATH, '/v', 'AutoUpdate'], err => resolve(!err));
    });
}

function parseVersion (text) {
    return String(text || '').replace(/^v/i, '').split(/[.\-+]/).map(n => parseInt(n, 10) || 0);
}

function isNewer (latest, current) {
    const a = parseVersion(latest);
    const b = parseVersion(current);
    for (let i = 0; i < 3; i++) {
        if ((a[i] || 0) > (b[i] || 0)) return true;
        if ((a[i] || 0) < (b[i] || 0)) return false;
    }
    return false;
}

function getJson (url, redirects = 0) {
    return new Promise((resolve, reject) => {
        if (redirects > 5) {
            reject(new Error('重定向次数过多'));
            return;
        }
        const req = https.get(url, {
            headers: {'User-Agent': 'FloorWarp-Updater', Accept: 'application/vnd.github+json'}
        }, res => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                getJson(res.headers.location, redirects + 1).then(resolve, reject);
                return;
            }
            if (res.statusCode !== 200) {
                res.resume();
                reject(new Error(`HTTP ${res.statusCode}`));
                return;
            }
            let body = '';
            res.setEncoding('utf8');
            res.on('data', chunk => {
                body += chunk;
            });
            res.on('end', () => {
                try {
                    resolve(JSON.parse(body));
                } catch (e) {
                    reject(e);
                }
            });
        });
        req.on('error', reject);
        req.setTimeout(20000, () => req.destroy(new Error('请求超时')));
    });
}

function download (url, dest, redirects = 0) {
    return new Promise((resolve, reject) => {
        if (redirects > 5) {
            reject(new Error('重定向次数过多'));
            return;
        }
        const req = https.get(url, {headers: {'User-Agent': 'FloorWarp-Updater'}}, res => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                download(res.headers.location, dest, redirects + 1).then(resolve, reject);
                return;
            }
            if (res.statusCode !== 200) {
                res.resume();
                reject(new Error(`下载失败 HTTP ${res.statusCode}`));
                return;
            }
            ensureDir(path.dirname(dest));
            const out = fs.createWriteStream(dest);
            res.pipe(out);
            out.on('finish', () => out.close(() => resolve(dest)));
            out.on('error', reject);
        });
        req.on('error', reject);
        req.setTimeout(30000, () => req.destroy(new Error('下载超时')));
    });
}

function buildApplyScript () {
    const script = path.join(HOME, 'apply-update.ps1');
    const body = [
        'param([string]$Source, [string]$Target)',
        'Start-Sleep -Seconds 3',
        'Copy-Item -LiteralPath $Source -Destination $Target -Force',
        '$W = New-Object -ComObject WScript.Shell',
        '$desk = [Environment]::GetFolderPath("Desktop")',
        '$menu = Join-Path $env:APPDATA "Microsoft\\Windows\\Start Menu\\Programs"',
        'foreach ($p in @((Join-Path $desk "FloorWarp.lnk"), (Join-Path $menu "FloorWarp.lnk"))) {',
        '    $s = $W.CreateShortcut($p)',
        '    $s.TargetPath = $Target',
        '    $s.WorkingDirectory = (Split-Path $Target)',
        '    $s.IconLocation = "$Target,0"',
        '    $s.Save()',
        '}',
        'Start-Process -FilePath $Target',
        'Remove-Item -LiteralPath $MyInvocation.MyCommand.Path -Force'
    ].join('\r\n');
    fs.writeFileSync(script, `\uFEFF${body}`, 'utf8');
    return script;
}

// 把新版本体落到固定位置，退出当前实例，由脚本替换并重启
function applyUpdate (downloaded) {
    ensureDir(HOME);
    const script = buildApplyScript();
    spawn('powershell', [
        '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
        '-File', script, '-Source', downloaded, '-Target', EXE
    ], {detached: true, stdio: 'ignore', windowsHide: true}).unref();
    setImmediate(() => app.quit());
}

async function ensureConfig () {
    const cfg = readConfig();
    if (typeof cfg.autoUpdate === 'boolean') return cfg;
    const fromInstaller = await readRegistryFlag();
    return writeConfig({autoUpdate: fromInstaller});
}

// mode: 'silent'（面板/后台，不弹原生框） | 'interactive'（命令行菜单，弹原生框）
async function run (mode) {
    const interactive = mode === 'interactive';
    const release = await getJson(API);
    const latest = String(release.tag_name || '').replace(/^v/, '');
    const current = app.getVersion();
    if (!latest) {
        if (interactive) {
            await dialog.showMessageBox({
                type: 'warning',
                title: '读不到线上版本号',
                message: `GitHub Release 里没有可识别的版本号，当前本地是 ${current}。`
            });
        }
        return {status: 'unknown', current, latest: ''};
    }
    if (latest === current) {
        if (interactive) {
            await dialog.showMessageBox({
                type: 'info',
                title: '已是最新版本',
                message: `本地 ${current} 与线上公开版一致。`
            });
        }
        return {status: 'latest', current, latest};
    }
    if (!isNewer(latest, current)) {
        // 线上比本地旧：本地是内部迭代版，1.0.0~1.1.0 期间不上传中间版本
        if (interactive) {
            await dialog.showMessageBox({
                type: 'info',
                title: '线上版本更旧，无需更新',
                message: `本地 ${current} 是内部构建版，线上公开的最新版是 ${latest}。` +
                    '内部迭代期不发布中间版本，正式版上线后再走热更新。'
            });
        }
        return {status: 'ahead', current, latest};
    }
    const asset = (release.assets || []).find(a => /^FloorWarp-[\d.]+\.exe$/.test(a.name) && !/Setup/i.test(a.name));
    if (!asset) {
        if (interactive) {
            await dialog.showMessageBox({
                type: 'warning',
                title: '没有可用的更新包',
                message: `最新版本是 ${latest}，但 Release 里没有找到本体 exe。`
            });
        }
        return {status: 'no-asset', latest};
    }
    // 面板手动检查：只报告有新版本，不擅自下载替换
    if (mode === 'silent') return {status: 'available', current, latest};
    const downloaded = path.join(HOME, 'updates', asset.name);
    await download(asset.browser_download_url, downloaded);
    const confirmed = interactive ? await dialog.showMessageBox({
        type: 'question',
        buttons: ['现在重启更新', '稍后'],
        defaultId: 0,
        cancelId: 1,
        title: '更新已下载',
        message: `FloorWarp ${latest} 已下载，重启后替换本体，不需要重新安装。`
    }) : {response: 0};
    if (confirmed.response === 0) applyUpdate(downloaded);
    return {status: 'downloaded', latest, current};
}

let releasesCache = {time: 0, data: null};

async function fetchReleases () {
    if (releasesCache.data && Date.now() - releasesCache.time < 5 * 60 * 1000) {
        return releasesCache.data;
    }
    const list = await getJson(`https://api.github.com/repos/${REPO}/releases?per_page=100`);
    const releases = (Array.isArray(list) ? list : []).map(item => ({
        version: String(item.tag_name || item.name || '').replace(/^v/i, ''),
        title: String(item.name || item.tag_name || ''),
        date: String(item.published_at || item.created_at || '').slice(0, 10),
        notes: String(item.body || ''),
        prerelease: Boolean(item.prerelease),
        draft: Boolean(item.draft),
        htmlUrl: String(item.html_url || ''),
        assets: (item.assets || []).map(asset => ({
            name: String(asset.name || ''),
            size: Number(asset.size) || 0,
            url: String(asset.browser_download_url || '')
        }))
    }));
    releasesCache = {time: Date.now(), data: releases};
    return releases;
}

let running = false;

async function startAutoUpdate () {
    if (process.platform !== 'win32' || process.env.FW_NO_UPDATE) return;
    const cfg = await ensureConfig();
    if (!cfg.autoUpdate) return;
    setTimeout(() => {
        if (running) return;
        running = true;
        run('auto').catch(() => {}).then(() => {
            running = false;
        });
    }, 4000);
}

function registerUpdaterHandlers () {
    ipcMain.handle('fw:update:state', () => ({
        autoUpdate: readConfig().autoUpdate !== false,
        version: app.getVersion()
    }));
    ipcMain.handle('fw:update:set', (event, enabled) => writeConfig({autoUpdate: Boolean(enabled)}));
    ipcMain.handle('fw:update:check', (event, mode) => run(mode === 'interactive' ? 'interactive' : 'silent'));
    ipcMain.handle('fw:update:apply', () => run('auto'));
    ipcMain.handle('fw:update:releases', async () => {
        try {
            return {ok: true, releases: await fetchReleases()};
        } catch (e) {
            return {ok: false, error: String((e && e.message) || e), releases: []};
        }
    });
    ipcMain.handle('fw:update:ask', async () => {
        const cfg = readConfig();
        if (typeof cfg.autoUpdate === 'boolean') return cfg;
        const result = await dialog.showMessageBox({
            type: 'question',
            buttons: ['开启热更新', '先不开'],
            defaultId: 0,
            cancelId: 1,
            title: '热更新',
            message: '以后有新版本时自动下载并替换本体，不需要重新安装。要开启吗？'
        });
        return writeConfig({autoUpdate: result.response === 0});
    });
}

module.exports = {startAutoUpdate, registerUpdaterHandlers};
