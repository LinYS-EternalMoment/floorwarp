// FloorWarp 桌面版主进程
// - 内置静态服务器加载编辑器（与网页版行为一致，支持 SharedArrayBuffer 等特性）
// - 无边框窗口 + 自绘标题栏，呈现为真正的桌面软件而不是浏览器页面
// - 通过 IPC 调用本机 git，实现项目版本控制
const {app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, screen, shell, session} = require('electron');
const {execFile, spawn} = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {startAutoUpdate, registerUpdaterHandlers} = require('./updater');

const APP_NAME = 'FloorWarp';
const ICON_PATH = path.join(__dirname, 'icon.png');
const ICO_PATH = path.join(__dirname, 'icon.ico');

// 让 Chromium 缓存编译后的 JS，第二次启动更快
app.commandLine.appendSwitch('v8-cache-options', 'code');

// 双击 .sb3 时由内置服务器提供的临时代理地址
const PROJECT_ROUTE = '/__fw_project__.sb3';
const PROJECT_EXT = /\.(sb3|sb2|sb)$/i;
const ASSOC_PROG_ID = 'FloorWarp.Project';

let projectPath = null;
let serverPort = 0;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.wasm': 'application/wasm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8'
};

// Water 是 WorkBuddy 自研的 WBC 字节码反编译引擎。只接受用户明确选择的 .wbc 文件，
// 通过官方 water-cli.exe 的真实传统 / WT 引擎运行，不伪装成任意 PE / exe 反编译。
ipcMain.handle('fw:water:decompile', async (event, options) => {
    const mode = options && options.mode === 'traditional' ? 'traditional' : 'wt';
    const targets = ['python', 'javascript', 'c', 'rust', 'go', 'java', 'water'];
    const target = targets.includes(options && options.target) ? options.target : 'python';
    const picked = await dialog.showOpenDialog(mainWindow, {
        title: '选择要反编译的 Water 字节码（.wbc）',
        properties: ['openFile'],
        filters: [{name: 'Water Bytecode', extensions: ['wbc']}]
    });
    if (picked.canceled || !picked.filePaths[0]) return {error: '已取消选择文件。'};
    const engine = app.isPackaged ? path.join(process.resourcesPath, 'water', 'water-cli.exe') : path.join(__dirname, 'vendor', 'water-cli.exe');
    if (!fs.existsSync(engine)) return {error: '未找到 Water 引擎，请重新安装 FloorWarp。'};
    return new Promise(resolve => {
        execFile(engine, ['decompile', picked.filePaths[0], '--mode', mode, '--target', target], {
            timeout: 45000,
            windowsHide: true,
            maxBuffer: 12 * 1024 * 1024
        }, (error, stdout, stderr) => {
            if (error) {
                resolve({error: String(stderr || error.message || 'Water 反编译失败')});
                return;
            }
            let text = String(stdout || '');
            let metrics = null;
            const split = text.indexOf('// metrics:');
            if (split >= 0) {
                try {metrics = JSON.parse(text.slice(split + 11).trim());} catch (e) { /* 输出正文优先 */ }
                text = text.slice(0, split).trimEnd();
            }
            resolve({code: text, metrics, mode, target});
        });
    });
});

let mainWindow = null;
let webRoot = path.join(__dirname, '..', 'build');

// ---------------------------------------------------------------------------
// 内置静态服务器
// ---------------------------------------------------------------------------

const startStaticServer = () => new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
        let urlPath;
        try {
            urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
        } catch (e) {
            res.writeHead(400);
            res.end('Bad Request');
            return;
        }
        if (urlPath === '/') urlPath = '/editor.html';
        if (urlPath === PROJECT_ROUTE) {
            let stat;
            try {
                stat = projectPath && fs.statSync(projectPath);
            } catch (e) {
                stat = null;
            }
            if (!stat || !stat.isFile()) {
                res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
                res.end('404 Not Found');
                return;
            }
            res.writeHead(200, {
                'Content-Type': 'application/octet-stream',
                'Content-Length': stat.size,
                'Cache-Control': 'no-store'
            });
            fs.createReadStream(projectPath).pipe(res);
            return;
        }
        let filePath = path.normalize(path.join(webRoot, urlPath));
        if (filePath !== webRoot && !filePath.startsWith(webRoot + path.sep)) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
            // 只有页面路由（无扩展名、非静态资源目录）才回退到编辑器入口；
            // 缺失的 js/css/懒加载分块必须返回 404，否则浏览器会把 editor.html 当脚本执行，
            // 报出难懂的「Cannot find module './src/...'」而不是「加载分块失败」。
            const isAsset = urlPath.startsWith('/js/') || urlPath.startsWith('/static/') ||
                path.extname(urlPath) !== '';
            if (isAsset) {
                console.log(`[FloorWarp] 404 ${urlPath}`);
                res.writeHead(404, {
                    'Content-Type': 'text/plain; charset=utf-8',
                    'Cache-Control': 'no-store',
                    'X-Content-Type-Options': 'nosniff'
                });
                res.end('404 Not Found');
                return;
            }
            filePath = path.join(webRoot, 'editor.html');
        }
        fs.stat(filePath, (err, stat) => {
            if (err || !stat.isFile()) {
                console.log(`[FloorWarp] 404 ${urlPath} -> ${filePath}`);
                res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
                res.end('404 Not Found');
                return;
            }
            const ext = path.extname(filePath).toLowerCase();
            // 带内容哈希的脚本可以长期缓存，避免每次启动都重新校验与解析
            const hashed = /[.-][0-9a-f]{6,}\.[A-Za-z0-9]+$/.test(urlPath) ||
                urlPath.startsWith('/js/pentapod/');
            res.writeHead(200, {
                'Content-Type': MIME[ext] || 'application/octet-stream',
                'Content-Length': stat.size,
                'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
                'X-Content-Type-Options': 'nosniff',
                'Document-Isolation-Policy': 'isolate-and-credentialless',
                'Cross-Origin-Opener-Policy': 'same-origin',
                'Cross-Origin-Embedder-Policy': 'credentialless'
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            fs.createReadStream(filePath).pipe(res);
        });
    });
    // 固定端口：浏览器的 localStorage 按「协议 + 主机 + 端口」隔离，
    // 端口每次都变会让布局、机器码版本、网格吸附等本地设置全部丢失，所以先试固定端口，占用再退到随机端口。
    const stablePorts = [];
    for (let i = 43110; i <= 43129; i++) stablePorts.push(i);
    let portIndex = 0;
    const cleanup = () => {
        server.removeListener('error', onListenError);
        server.removeListener('listening', onListening);
    };
    const tryListen = () => {
        const port = portIndex < stablePorts.length ? stablePorts[portIndex] : 0;
        server.once('error', onListenError);
        server.once('listening', onListening);
        server.listen(port, '127.0.0.1');
    };
    const onListening = () => {
        cleanup();
        resolve(server);
    };
    const onListenError = err => {
        cleanup();
        portIndex += 1;
        if (err && err.code === 'EADDRINUSE' && portIndex <= stablePorts.length) {
            tryListen();
            return;
        }
        reject(err);
    };
    tryListen();
});

// ---------------------------------------------------------------------------
// 设置（项目仓库位置）
// ---------------------------------------------------------------------------

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

const readSettings = () => {
    try {
        return JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    } catch (e) {
        return {};
    }
};

const writeSettings = patch => {
    const next = Object.assign({}, readSettings(), patch);
    try {
        const target = settingsPath();
        fs.mkdirSync(path.dirname(target), {recursive: true});
        const tmp = `${target}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
        fs.renameSync(tmp, target);
    } catch (e) {
        // ignore
    }
    return next;
};

const defaultRepoPath = () => path.join(app.getPath('documents'), 'FloorWarp Projects');

const getRepo = () => {
    const settings = readSettings();
    return settings.repo || defaultRepoPath();
};

// ---------------------------------------------------------------------------
// 项目文件（双击 .sb3 直接打开）
// ---------------------------------------------------------------------------

const projectTitleOf = file => path.basename(file, path.extname(file));

/** 从命令行参数里找出第一个存在的项目文件（Windows 关联会把路径作为参数传入） */
const findProjectArg = argv => {
    if (!Array.isArray(argv)) return null;
    for (const arg of argv) {
        if (typeof arg !== 'string' || !PROJECT_EXT.test(arg)) continue;
        const candidate = arg.replace(/^"+|"+$/g, '');
        try {
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
        } catch (e) {
            // 忽略无法访问的参数
        }
    }
    return null;
};

/** 把项目文件交给已经打开的编辑器窗口，直接载入 */
const openProjectInWindow = file => {
    projectPath = file;
    if (!mainWindow || !serverPort) return;
    console.log(`[FloorWarp] 打开项目：${file}`);
    mainWindow.webContents.send('fw:project:open', {
        url: `http://127.0.0.1:${serverPort}${PROJECT_ROUTE}`,
        name: projectTitleOf(file)
    });
};

// ---------------------------------------------------------------------------
// Windows 文件关联（"打开方式：FloorWarp"）
// ---------------------------------------------------------------------------

const associationExe = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;

const regRun = (action, args) => new Promise(resolve => {
    execFile('reg', [action, ...args], {windowsHide: true}, (error, stdout, stderr) => {
        resolve({ok: !error, output: String(stdout || ''), message: error ? String(stderr || error.message).trim() : ''});
    });
});

const readAssociationState = async () => {
    if (process.platform !== 'win32') {
        return {supported: false, registered: false, exe: associationExe(), message: '当前系统不需要注册文件关联'};
    }
    const res = await regRun('query', [`HKCU\\Software\\Classes\\${ASSOC_PROG_ID}\\shell\\open\\command`]);
    return {supported: true, registered: res.ok, exe: associationExe()};
};

const registerAssociation = async () => {
    if (process.platform !== 'win32') {
        return {supported: false, registered: false, ok: false, exe: associationExe(), message: '当前系统不需要注册文件关联'};
    }
    const exe = associationExe();
    const appKey = `HKCU\\Software\\Classes\\Applications\\${path.basename(exe)}`;
    const commands = [
        [`HKCU\\Software\\Classes\\${ASSOC_PROG_ID}`, '/ve', '/t', 'REG_SZ', '/d', 'FloorWarp 项目'],
        [`HKCU\\Software\\Classes\\${ASSOC_PROG_ID}\\DefaultIcon`, '/ve', '/t', 'REG_SZ', '/d', `"${exe}",0`],
        [`HKCU\\Software\\Classes\\${ASSOC_PROG_ID}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `"${exe}" "%1"`],
        [`HKCU\\Software\\Classes\\.sb3\\OpenWithProgids`, '/v', ASSOC_PROG_ID, '/t', 'REG_SZ', '/d', ''],
        [`HKCU\\Software\\Classes\\.sb3`, '/ve', '/t', 'REG_SZ', '/d', ASSOC_PROG_ID],
        [`${appKey}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `"${exe}" "%1"`],
        [`${appKey}\\FriendlyAppName`, '/ve', '/t', 'REG_SZ', '/d', APP_NAME],
        [`${appKey}\\SupportedTypes`, '/v', '.sb3', '/t', 'REG_SZ', '/d', '']
    ];
    for (const args of commands) {
        const res = await regRun('add', [...args, '/f']);
        if (!res.ok) {
            return {supported: true, registered: false, ok: false, exe, message: res.message || '写入注册表失败'};
        }
    }
    return {supported: true, registered: true, ok: true, exe, message: '已添加「打开方式：FloorWarp」'};
};

/** 首次运行询问是否注册 .sb3 关联，不静默改写系统默认打开方式 */
const autoRegisterAssociation = async () => {
    if (process.platform !== 'win32' || !app.isPackaged) return null;
    const flag = path.join(app.getPath('userData'), 'assoc-choice');
    const exe = associationExe();
    // 便携版运行时会解压到临时目录，指向那里的关联一重启就失效
    if (/[\\/]Temp[\\/]/i.test(exe)) return null;
    const state = await readAssociationState();
    if (state.registered) {
        fs.writeFileSync(flag, 'yes');
        return state;
    }
    if (fs.existsSync(flag)) return null;
    const choice = await dialog.showMessageBox({
        type: 'question',
        buttons: ['交给 FloorWarp', '保持现状'],
        defaultId: 0,
        cancelId: 1,
        title: '文件关联',
        message: '是否把 .sb3 项目文件默认交给 FloorWarp 打开？',
        detail: '之后也可以在设置里重新配置。'
    });
    fs.writeFileSync(flag, choice.response === 0 ? 'yes' : 'no');
    if (choice.response !== 0) return null;
    const res = await registerAssociation();
    return res;
};

const registerProjectHandlers = () => {
    ipcMain.handle('fw:project:assocState', () => readAssociationState());
    ipcMain.handle('fw:project:registerAssoc', () => registerAssociation());
    registerProjectManagerHandlers();
};

// ---------------------------------------------------------------------------
// 项目库（文件项目管理）
// ---------------------------------------------------------------------------

const pmIndexPath = () => path.join(app.getPath('userData'), 'project-library.json');
const defaultPmLibraryDir = () => path.join(app.getPath('documents'), 'FloorWarp 项目库');
const pmLibraryDir = () => {
    const saved = readSettings().pmDir;
    if (typeof saved === 'string' && saved.trim() && path.isAbsolute(saved)) return path.resolve(saved);
    return defaultPmLibraryDir();
};

const readPmIndex = () => {
    try {
        const data = JSON.parse(fs.readFileSync(pmIndexPath(), 'utf8'));
        return data && typeof data === 'object' && data.paths ? data : {paths: {}};
    } catch (e) {
        return {paths: {}};
    }
};

const writePmIndex = index => {
    try {
        fs.mkdirSync(path.dirname(pmIndexPath()), {recursive: true});
        const tmp = `${pmIndexPath()}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(index, null, 2));
        fs.renameSync(tmp, pmIndexPath());
    } catch (e) {
        // 索引写入失败不影响项目文件本身
    }
};

const pmKey = file => path.resolve(file).toLowerCase();
const safePmName = name => {
    const clean = String(name || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').trim();
    return clean || '未命名项目';
};
const pmRecord = (file, meta) => {
    let stat = null;
    try {
        stat = fs.statSync(file);
    } catch (e) {
        return null;
    }
    if (!stat.isFile()) return null;
    const info = meta || {};
    return {
        id: file,
        path: file,
        name: path.basename(file, path.extname(file)),
        size: stat.size,
        createdAt: stat.birthtimeMs || stat.ctimeMs || stat.mtimeMs,
        updatedAt: stat.mtimeMs,
        version: info.version || '1.0',
        tags: Array.isArray(info.tags) ? info.tags : [],
        dir: path.dirname(file)
    };
};
const pmTouchMeta = (file, patch) => {
    const index = readPmIndex();
    const key = pmKey(file);
    const prev = index.paths[key] || {tags: [], version: '1.0'};
    index.paths[key] = Object.assign({path: file}, prev, patch || {});
    writePmIndex(index);
    return index.paths[key];
};
const pmList = () => {
    const index = readPmIndex();
    const dir = pmLibraryDir();
    try {
        fs.mkdirSync(dir, {recursive: true});
    } catch (e) {
        // 目录创建失败时仍返回已登记的路径
    }
    const files = new Set();
    try {
        for (const name of fs.readdirSync(dir)) {
            if (/\.sb3$/i.test(name)) files.add(path.resolve(dir, name));
        }
    } catch (e) {
        // ignore
    }
    Object.keys(index.paths).forEach(key => {
        const saved = index.paths[key] && index.paths[key].path;
        const target = saved || key;
        try {
            if (fs.existsSync(target)) files.add(path.resolve(target));
        } catch (e) {
            // ignore
        }
    });
    const projects = [];
    files.forEach(file => {
        const meta = index.paths[pmKey(file)];
        const record = pmRecord(file, meta);
        if (record) projects.push(record);
    });
    projects.sort((a, b) => b.updatedAt - a.updatedAt);
    return {dir, projects};
};
const pmWriteBytes = (file, bytes) => {
    const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : (bytes || []));
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, buffer);
    return file;
};
const pmUniquePath = (dir, name) => {
    const base = safePmName(name);
    let target = path.join(dir, `${base}.sb3`);
    let n = 2;
    while (fs.existsSync(target)) {
        target = path.join(dir, `${base} (${n}).sb3`);
        n += 1;
    }
    return target;
};

/** 更改项目库位置：把旧目录里的所有 .sb3 连同索引里的工程路径一起迁移到新目录 */
const pmMoveLibrary = rawDir => {
    const oldDir = path.resolve(pmLibraryDir());
    const newDir = path.resolve(String(rawDir || '').trim());
    if (!newDir) throw new Error('新位置无效');
    if (oldDir.toLowerCase() === newDir.toLowerCase()) {
        return {dir: newDir, moved: 0};
    }
    fs.mkdirSync(newDir, {recursive: true});
    const index = readPmIndex();
    const insideOld = file => {
        const abs = path.resolve(String(file || ''));
        return path.dirname(abs).toLowerCase() === oldDir.toLowerCase();
    };
    const files = new Set();
    try {
        for (const name of fs.readdirSync(oldDir)) {
            if (/\.sb3$/i.test(name)) files.add(path.resolve(oldDir, name));
        }
    } catch (e) {
        // 旧目录不存在时只迁移索引里登记过的路径
    }
    Object.keys(index.paths).forEach(key => {
        const item = index.paths[key] || {};
        const abs = path.resolve(String(item.path || key));
        if (insideOld(abs)) files.add(abs);
    });
    const movedMap = new Map();
    files.forEach(src => {
        if (!fs.existsSync(src)) return;
        const base = path.basename(src, path.extname(src));
        let target = path.join(newDir, path.basename(src));
        if (fs.existsSync(target)) target = pmUniquePath(newDir, base);
        try {
            fs.renameSync(src, target);
        } catch (e) {
            if (e && e.code === 'EXDEV') {
                fs.copyFileSync(src, target);
                fs.unlinkSync(src);
            } else {
                throw e;
            }
        }
        movedMap.set(path.resolve(src).toLowerCase(), path.resolve(target));
    });
    const nextPaths = {};
    Object.keys(index.paths).forEach(key => {
        const item = index.paths[key] || {};
        const abs = path.resolve(String(item.path || key));
        const moved = movedMap.get(abs.toLowerCase());
        if (moved) {
            const next = Object.assign({}, item, {path: moved, dir: newDir});
            nextPaths[pmKey(moved)] = next;
        } else if (!insideOld(abs)) {
            nextPaths[key] = item;
        }
    });
    index.paths = nextPaths;
    writePmIndex(index);
    writeSettings({pmDir: newDir});
    if (projectPath) {
        const absCurrent = path.resolve(projectPath);
        const movedCurrent = movedMap.get(absCurrent.toLowerCase());
        if (movedCurrent) projectPath = movedCurrent;
    }
    return {dir: newDir, moved: movedMap.size};
};

const registerProjectManagerHandlers = () => {
    ipcMain.handle('fw:pm:state', () => ({ok: true, dir: pmLibraryDir()}));
    ipcMain.handle('fw:pm:chooseDir', async () => {
        const current = pmLibraryDir();
        try {
            const result = await dialog.showOpenDialog(mainWindow, {
                title: '选择项目库存储位置（现有项目会一起迁移）',
                defaultPath: current,
                properties: ['openDirectory', 'createDirectory']
            });
            if (result.canceled || !result.filePaths.length) return {ok: false, canceled: true, dir: current};
            const moved = pmMoveLibrary(result.filePaths[0]);
            return Object.assign({ok: true, moved: moved.moved, dir: moved.dir}, pmList(), {moved: moved.moved});
        } catch (e) {
            return {ok: false, error: String(e.message || e), dir: current};
        }
    });
    ipcMain.handle('fw:pm:list', () => Object.assign({ok: true}, pmList()));
    ipcMain.handle('fw:pm:save', (event, payload = {}) => {
        try {
            const target = payload.path ?
                path.resolve(payload.path) : pmUniquePath(pmLibraryDir(), payload.name);
            pmWriteBytes(target, payload.bytes);
            if (payload.path) pmTouchMeta(target, {path: target});
            const record = pmRecord(target, pmTouchMeta(target, payload.meta || {}));
            return {ok: true, project: record};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });
    ipcMain.handle('fw:pm:saveAs', async (event, payload = {}) => {
        try {
            const defaultDir = pmLibraryDir();
            fs.mkdirSync(defaultDir, {recursive: true});
            const defaultPath = path.join(defaultDir, `${safePmName(payload.name)}.sb3`);
            const result = await dialog.showSaveDialog(mainWindow, {
                title: '另存为 FloorWarp 项目',
                defaultPath,
                filters: [{name: 'FloorWarp 项目 (*.sb3)', extensions: ['sb3']}]
            });
            if (result.canceled || !result.filePath) return {ok: false, canceled: true};
            const target = /\.sb3$/i.test(result.filePath) ? result.filePath : `${result.filePath}.sb3`;
            pmWriteBytes(target, payload.bytes);
            const record = pmRecord(target, pmTouchMeta(target, {path: target, tags: payload.meta && payload.meta.tags}));
            return {ok: true, project: record};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });
    ipcMain.handle('fw:pm:import', async () => {
        try {
            const result = await dialog.showOpenDialog(mainWindow, {
                title: '导入项目到项目库',
                properties: ['openFile', 'multiSelections'],
                filters: [{name: 'FloorWarp / Scratch 项目', extensions: ['sb3']}]
            });
            if (result.canceled || !result.filePaths.length) return {ok: true, canceled: true, projects: pmList().projects};
            const dir = pmLibraryDir();
            fs.mkdirSync(dir, {recursive: true});
            result.filePaths.forEach(src => {
                const abs = path.resolve(src);
                const inside = path.dirname(abs).toLowerCase() === path.resolve(dir).toLowerCase();
                let target = abs;
                if (!inside) {
                    target = pmUniquePath(dir, path.basename(abs, path.extname(abs)));
                    fs.copyFileSync(abs, target);
                }
                pmTouchMeta(target, {path: target});
            });
            return {ok: true, projects: pmList().projects};
        } catch (e) {
            return {ok: false, error: String(e.message || e), projects: pmList().projects};
        }
    });
    ipcMain.handle('fw:pm:meta', (event, payload = {}) => {
        const file = path.resolve(String(payload.path || ''));
        if (!payload.path || !fs.existsSync(file)) return {ok: false, error: '项目文件不存在'};
        const patch = {path: file};
        if (Array.isArray(payload.tags)) patch.tags = payload.tags;
        if (payload.version !== undefined) patch.version = String(payload.version || '1.0');
        if (payload.name && path.resolve(file) !== path.resolve(path.dirname(file), `${safePmName(payload.name)}.sb3`)) {
            // 改名：仅在库目录内自动移动，其他路径只改索引里的显示名
        }
        const meta = pmTouchMeta(file, patch);
        return {ok: true, project: pmRecord(file, meta)};
    });
    ipcMain.handle('fw:pm:delete', async (event, payload = {}) => {
        const paths = Array.isArray(payload.paths) ? payload.paths : [payload.path];
        const index = readPmIndex();
        for (const item of paths) {
            if (!item) continue;
            const file = path.resolve(String(item));
            try {
                if (fs.existsSync(file)) await shell.trashItem(file);
            } catch (e) {
                try {
                    fs.unlinkSync(file);
                } catch (err) {
                    return {ok: false, error: String(err.message || err)};
                }
            }
            delete index.paths[pmKey(file)];
        }
        writePmIndex(index);
        return Object.assign({ok: true}, pmList());
    });
    ipcMain.handle('fw:pm:open', (event, payload = {}) => {
        const file = path.resolve(String(payload.path || ''));
        if (!payload.path || !fs.existsSync(file)) return {ok: false, error: '项目文件不存在'};
        openProjectInWindow(file);
        return {ok: true};
    });
    ipcMain.handle('fw:pm:reveal', (event, payload = {}) => {
        const file = path.resolve(String(payload.path || ''));
        if (payload.path && fs.existsSync(file)) shell.showItemInFolder(file);
        else shell.openPath(pmLibraryDir());
        return {ok: true};
    });
    ipcMain.handle('fw:pm:openDir', () => {
        const dir = pmLibraryDir();
        fs.mkdirSync(dir, {recursive: true});
        shell.openPath(dir);
        return {ok: true, dir};
    });
    ipcMain.handle('fw:pm:read', (event, payload = {}) => {
        try {
            const file = path.resolve(String(payload.path || ''));
            return {ok: true, name: path.basename(file), bytes: fs.readFileSync(file)};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });
};

// ---------------------------------------------------------------------------
// 项目树文件系统桥 / 系统信息 / 受控命令执行（给扩展与 Sonar 共用）
// ---------------------------------------------------------------------------

const FS_ROOT_DEFAULT_NAME = 'FloorWarp 项目树';

const defaultFsRoot = () => path.join(app.getPath('documents'), FS_ROOT_DEFAULT_NAME);

const getFsRoot = () => {
    const saved = readSettings().fsRoot;
    if (typeof saved === 'string' && saved.trim() && path.isAbsolute(saved)) return path.resolve(saved);
    return defaultFsRoot();
};

const ensureFsRoot = () => {
    const root = getFsRoot();
    fs.mkdirSync(root, {recursive: true});
    return root;
};

const setFsRoot = raw => {
    let text = String(raw == null ? '' : raw).trim().replace(/^["']|["']$/g, '');
    if (!text) text = defaultFsRoot();
    const abs = path.isAbsolute(text) ? path.resolve(text) : path.resolve(app.getPath('documents'), text);
    fs.mkdirSync(abs, {recursive: true});
    writeSettings({fsRoot: abs});
    return abs;
};

/** 把用户输入的路径限制在项目根目录内；允许绝对路径，但必须仍位于根目录下 */
const fsSafePath = (root, input) => {
    const raw = String(input == null ? '' : input).trim().replace(/^["']|["']$/g, '');
    if (!raw || raw === '.' || raw === './') return {ok: true, abs: root, rel: '.'};
    const abs = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(root, raw);
    const normRoot = path.resolve(root).replace(/[\\/]+$/, '').toLowerCase();
    const normAbs = abs.replace(/[\\/]+$/, '').toLowerCase();
    if (normAbs !== normRoot && !normAbs.startsWith(normRoot + path.sep)) {
        return {ok: false, error: `路径超出项目根目录范围：${raw}`};
    }
    return {ok: true, abs, rel: path.relative(root, abs) || '.'};
};

const fsDirEntries = (dir, showHidden) => fs.readdirSync(dir, {withFileTypes: true})
    .filter(d => showHidden || !d.name.startsWith('.'))
    .map(d => {
        const full = path.join(dir, d.name);
        let size = 0;
        let mtime = 0;
        try {
            const st = fs.statSync(full);
            size = st.size;
            mtime = st.mtimeMs;
        } catch (e) {
            // 忽略无法访问的条目
        }
        return {name: d.name, path: full, isDir: d.isDirectory(), isFile: d.isFile(), size, mtime};
    })
    .sort((a, b) => (Number(b.isDir) - Number(a.isDir)) || a.name.localeCompare(b.name, 'zh-CN'));

const fsBuildTree = (root, startAbs, maxDepth, maxEntries) => {
    const lines = [];
    let count = 0;
    let truncated = false;
    const label = startAbs === root ? `${path.basename(root)}/` : `${path.basename(startAbs)}/`;
    lines.push(label);
    const walk = (dir, prefix, depth) => {
        if (depth < 0) return;
        let entries;
        try {
            entries = fsDirEntries(dir, true);
        } catch (e) {
            lines.push(`${prefix}└── [无法读取] ${e.message}`);
            return;
        }
        for (let i = 0; i < entries.length; i += 1) {
            if (count >= maxEntries) {
                truncated = true;
                return;
            }
            const entry = entries[i];
            const last = i === entries.length - 1;
            lines.push(`${prefix}${last ? '└── ' : '├── '}${entry.name}${entry.isDir ? '/' : ''}`);
            count += 1;
            if (entry.isDir && depth > 0) walk(entry.path, `${prefix}${last ? '    ' : '│   '}`, depth - 1);
            if (truncated) return;
        }
    };
    walk(startAbs, '', maxDepth);
    if (truncated) lines.push('...（条目过多，已截断）');
    return {text: lines.join('\n'), count, truncated};
};

const fsCollectFiles = (root, startAbs, limit) => {
    const result = [];
    let truncated = false;
    const walk = dir => {
        if (result.length >= limit) {
            truncated = true;
            return;
        }
        let entries;
        try {
            entries = fsDirEntries(dir, false);
        } catch (e) {
            return;
        }
        for (const entry of entries) {
            if (entry.name === '.git' || entry.name === 'node_modules') continue;
            if (entry.isDir) {
                walk(entry.path);
                if (truncated) return;
            } else if (entry.isFile) {
                result.push(entry.path);
                if (result.length >= limit) {
                    truncated = true;
                    return;
                }
            }
        }
    };
    walk(startAbs);
    return {files: result, truncated};
};

const registerFsHandlers = () => {
    ipcMain.handle('fw:fs:op', async (event, payload = {}) => {
        const action = String(payload.action || 'info');
        try {
            const root = ensureFsRoot();
            const resolve = input => fsSafePath(root, input);
            switch (action) {
            case 'info':
                return {ok: true, root, defaultRoot: defaultFsRoot(), separator: path.sep, platform: process.platform};
            case 'setRoot':
                return {ok: true, root: setFsRoot(payload.root)};
            case 'resetRoot':
                return {ok: true, root: setFsRoot(defaultFsRoot())};
            case 'chooseRoot': {
                const picked = await dialog.showOpenDialog(mainWindow, {
                    title: '选择项目树根目录',
                    defaultPath: root,
                    properties: ['openDirectory', 'createDirectory']
                });
                if (picked.canceled || !picked.filePaths[0]) return {ok: false, canceled: true, error: '已取消选择'};
                return {ok: true, root: setFsRoot(picked.filePaths[0])};
            }
            case 'readDir': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `目录不存在：${target.rel}`};
                if (!fs.statSync(target.abs).isDirectory()) return {ok: false, error: `不是目录：${target.rel}`};
                const entries = fsDirEntries(target.abs, Boolean(payload.showHidden));
                return {ok: true, root, path: target.rel, entries};
            }
            case 'readFile': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `文件不存在：${target.rel}`};
                const st = fs.statSync(target.abs);
                if (st.isDirectory()) return {ok: false, error: `是目录不是文件：${target.rel}`};
                const max = Math.min(Math.max(Number(payload.maxBytes) || 2 * 1024 * 1024, 1024), 16 * 1024 * 1024);
                if (st.size > max) return {ok: false, error: `文件超过 ${Math.round(max / 1024)}KB 上限：${target.rel}`};
                const buffer = fs.readFileSync(target.abs);
                return {ok: true, path: target.rel, content: buffer.toString('utf8'), bytes: buffer.length};
            }
            case 'readBase64': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `文件不存在：${target.rel}`};
                const buffer = fs.readFileSync(target.abs);
                return {ok: true, path: target.rel, base64: buffer.toString('base64'), bytes: buffer.length};
            }
            case 'writeFile': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (target.abs === root) return {ok: false, error: '不能把根目录当文件写入'};
                fs.mkdirSync(path.dirname(target.abs), {recursive: true});
                const content = payload.content == null ? '' : String(payload.content);
                if (payload.encoding === 'base64') fs.writeFileSync(target.abs, Buffer.from(content, 'base64'));
                else fs.writeFileSync(target.abs, content, 'utf8');
                return {ok: true, path: target.rel, bytes: Buffer.byteLength(content)};
            }
            case 'appendFile': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                fs.mkdirSync(path.dirname(target.abs), {recursive: true});
                fs.appendFileSync(target.abs, payload.content == null ? '' : String(payload.content), 'utf8');
                return {ok: true, path: target.rel};
            }
            case 'exists': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                const exists = fs.existsSync(target.abs);
                let isDir = false;
                let isFile = false;
                if (exists) {
                    const st = fs.statSync(target.abs);
                    isDir = st.isDirectory();
                    isFile = st.isFile();
                }
                return {ok: true, exists, isDir, isFile, path: target.rel};
            }
            case 'stat': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: true, exists: false, path: target.rel};
                const st = fs.statSync(target.abs);
                return {
                    ok: true,
                    exists: true,
                    path: target.rel,
                    isDir: st.isDirectory(),
                    isFile: st.isFile(),
                    size: st.size,
                    mtime: st.mtimeMs,
                    created: st.birthtimeMs
                };
            }
            case 'mkdir': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (target.abs === root && payload.path !== '') return {ok: true, path: '.'};
                fs.mkdirSync(target.abs, {recursive: true});
                return {ok: true, path: target.rel};
            }
            case 'remove': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (target.abs === root) return {ok: false, error: '拒绝删除项目根目录'};
                if (!fs.existsSync(target.abs)) return {ok: false, error: `路径不存在：${target.rel}`};
                fs.rmSync(target.abs, {recursive: true, force: false});
                return {ok: true, path: target.rel};
            }
            case 'copy': {
                const from = resolve(payload.from);
                const to = resolve(payload.to);
                if (!from.ok) return from;
                if (!to.ok) return to;
                if (!fs.existsSync(from.abs)) return {ok: false, error: `源路径不存在：${from.rel}`};
                if (payload.overwrite === false && fs.existsSync(to.abs)) return {ok: false, error: `目标已存在：${to.rel}`};
                fs.mkdirSync(path.dirname(to.abs), {recursive: true});
                fs.cpSync(from.abs, to.abs, {recursive: true, force: true});
                return {ok: true, from: from.rel, to: to.rel};
            }
            case 'move': {
                const from = resolve(payload.from);
                const to = resolve(payload.to);
                if (!from.ok) return from;
                if (!to.ok) return to;
                if (from.abs === root) return {ok: false, error: '拒绝移动项目根目录'};
                if (!fs.existsSync(from.abs)) return {ok: false, error: `源路径不存在：${from.rel}`};
                if (payload.overwrite === false && fs.existsSync(to.abs)) return {ok: false, error: `目标已存在：${to.rel}`};
                fs.mkdirSync(path.dirname(to.abs), {recursive: true});
                if (fs.existsSync(to.abs)) fs.rmSync(to.abs, {recursive: true, force: true});
                try {
                    fs.renameSync(from.abs, to.abs);
                } catch (e) {
                    fs.cpSync(from.abs, to.abs, {recursive: true, force: true});
                    fs.rmSync(from.abs, {recursive: true, force: true});
                }
                return {ok: true, from: from.rel, to: to.rel};
            }
            case 'importFile': {
                const source = String(payload.from || '').trim().replace(/^["']|["']$/g, '');
                if (!source) return {ok: false, error: '缺少外部文件路径'};
                const absSource = path.resolve(source);
                if (!fs.existsSync(absSource) || !fs.statSync(absSource).isFile()) return {ok: false, error: `外部文件不存在：${source}`};
                const relTarget = payload.to ? payload.to : path.basename(absSource);
                const target = resolve(relTarget);
                if (!target.ok) return target;
                fs.mkdirSync(path.dirname(target.abs), {recursive: true});
                if (fs.existsSync(target.abs) && payload.overwrite === false) return {ok: false, error: `目标已存在：${target.rel}`};
                fs.copyFileSync(absSource, target.abs);
                return {ok: true, from: absSource, to: target.rel, bytes: fs.statSync(target.abs).size};
            }
            case 'pickFile': {
                const picked = await dialog.showOpenDialog(mainWindow, {
                    title: payload.title || '选择要导入的文件',
                    defaultPath: root,
                    properties: ['openFile']
                });
                if (picked.canceled || !picked.filePaths[0]) return {ok: false, canceled: true, error: '已取消选择'};
                return {ok: true, path: picked.filePaths[0], name: path.basename(picked.filePaths[0])};
            }
            case 'pickDirectory': {
                const picked = await dialog.showOpenDialog(mainWindow, {
                    title: payload.title || '选择目录',
                    defaultPath: root,
                    properties: ['openDirectory', 'createDirectory']
                });
                if (picked.canceled || !picked.filePaths[0]) return {ok: false, canceled: true, error: '已取消选择'};
                return {ok: true, path: picked.filePaths[0]};
            }
            case 'tree': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `目录不存在：${target.rel}`};
                if (!fs.statSync(target.abs).isDirectory()) return {ok: false, error: `不是目录：${target.rel}`};
                const maxDepth = Math.min(Math.max(Number(payload.maxDepth) || 4, 0), 12);
                const maxEntries = Math.min(Math.max(Number(payload.maxEntries) || 600, 10), 5000);
                const tree = fsBuildTree(root, target.abs, maxDepth, maxEntries);
                return {ok: true, root, path: target.rel, text: tree.text, count: tree.count, truncated: tree.truncated};
            }
            case 'files': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `目录不存在：${target.rel}`};
                const limit = Math.min(Math.max(Number(payload.limit) || 800, 10), 5000);
                const found = fsCollectFiles(root, target.abs, limit);
                return {
                    ok: true,
                    root,
                    files: found.files.map(f => path.relative(root, f).split(path.sep).join('/')),
                    truncated: found.truncated
                };
            }
            case 'search': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `目录不存在：${target.rel}`};
                const query = String(payload.query || '');
                const matchContent = Boolean(payload.content);
                const caseSensitive = Boolean(payload.caseSensitive);
                const limit = Math.min(Math.max(Number(payload.limit) || 60, 1), 500);
                const needle = caseSensitive ? query : query.toLowerCase();
                const found = fsCollectFiles(root, target.abs, 4000);
                const results = [];
                for (const file of found.files) {
                    if (results.length >= limit) break;
                    const rel = path.relative(root, file).split(path.sep).join('/');
                    if (!matchContent) {
                        const name = caseSensitive ? path.basename(file) : path.basename(file).toLowerCase();
                        if (!needle || name.includes(needle)) results.push({path: rel, line: 0, text: path.basename(file)});
                        continue;
                    }
                    let st;
                    try {
                        st = fs.statSync(file);
                    } catch (e) {
                        continue;
                    }
                    if (st.size > 1024 * 1024) continue;
                    let text;
                    try {
                        text = fs.readFileSync(file, 'utf8');
                    } catch (e) {
                        continue;
                    }
                    if (text.includes('\u0000')) continue;
                    const lines = text.split(/\r?\n/);
                    for (let i = 0; i < lines.length; i += 1) {
                        const hay = caseSensitive ? lines[i] : lines[i].toLowerCase();
                        if (!needle || hay.includes(needle)) {
                            results.push({path: rel, line: i + 1, text: lines[i].trim().slice(0, 240)});
                            if (results.length >= limit) break;
                        }
                    }
                }
                return {ok: true, results, truncated: results.length >= limit};
            }
            case 'openPath': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `路径不存在：${target.rel}`};
                const err = await shell.openPath(target.abs);
                return err ? {ok: false, error: err} : {ok: true, path: target.rel};
            }
            case 'revealPath': {
                const target = resolve(payload.path);
                if (!target.ok) return target;
                if (!fs.existsSync(target.abs)) return {ok: false, error: `路径不存在：${target.rel}`};
                shell.showItemInFolder(target.abs);
                return {ok: true, path: target.rel};
            }
            default:
                return {ok: false, error: `未知文件操作：${action}`};
            }
        } catch (e) {
            return {ok: false, error: String(e && e.message ? e.message : e)};
        }
    });

    ipcMain.handle('fw:sys:info', () => {
        let totalMem = 0;
        let freeMem = 0;
        try {
            totalMem = os.totalmem();
            freeMem = os.freemem();
        } catch (e) {
            // 忽略
        }
        const appVersion = (() => {
            try {
                return app.getVersion();
            } catch (e) {
                return '';
            }
        })();
        return {
            ok: true,
            platform: process.platform,
            arch: process.arch,
            hostname: os.hostname(),
            username: (() => {
                try {
                    return os.userInfo().username;
                } catch (e) {
                    return '';
                }
            })(),
            osVersion: os.version ? os.version() : os.release(),
            release: os.release(),
            cpuModel: (os.cpus()[0] || {}).model || '',
            cpuCount: os.cpus().length,
            totalMem,
            freeMem,
            uptime: os.uptime(),
            home: app.getPath('home'),
            documents: app.getPath('documents'),
            userData: app.getPath('userData'),
            appVersion,
            electron: process.versions.electron,
            chrome: process.versions.chrome,
            node: process.versions.node,
            root: ensureFsRoot()
        };
    });

    ipcMain.handle('fw:sys:env', (event, payload = {}) => {
        const key = String(payload.key || '');
        if (payload.all) {
            return {ok: true, env: Object.assign({}, process.env)};
        }
        if (!key) return {ok: false, error: '缺少环境变量名'};
        return {ok: true, key, value: process.env[key] == null ? '' : String(process.env[key])};
    });

    ipcMain.handle('fw:sys:clipboard', (event, payload = {}) => {
        try {
            if (payload.action === 'write') {
                clipboard.writeText(String(payload.text == null ? '' : payload.text));
                return {ok: true};
            }
            return {ok: true, text: clipboard.readText()};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });

    ipcMain.handle('fw:sys:notify', (event, payload = {}) => {
        try {
            if (!Notification.isSupported()) return {ok: false, error: '系统通知不可用'};
            new Notification({
                title: String(payload.title || 'FloorWarp'),
                body: String(payload.body || '')
            }).show();
            return {ok: true};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });

    ipcMain.handle('fw:sys:openExternal', async (event, payload = {}) => {
        const url = String(payload.url || '').trim();
        if (!/^(https?:|mailto:)/i.test(url)) return {ok: false, error: '只允许打开 http/https/mailto 链接'};
        try {
            await shell.openExternal(url);
            return {ok: true};
        } catch (e) {
            return {ok: false, error: String(e.message || e)};
        }
    });

    ipcMain.handle('fw:sys:exec', (event, payload = {}) => new Promise(resolve => {
        const command = String(payload.command || '').trim();
        if (!command) {
            resolve({ok: false, error: '命令为空'});
            return;
        }
        if (command.length > 4000) {
            resolve({ok: false, error: '命令过长'});
            return;
        }
        const root = ensureFsRoot();
        let cwd = root;
        if (payload.cwd) {
            const target = fsSafePath(root, payload.cwd);
            if (!target.ok) {
                resolve(target);
                return;
            }
            if (fs.existsSync(target.abs) && fs.statSync(target.abs).isDirectory()) cwd = target.abs;
        }
        const isWin = process.platform === 'win32';
        const shellBin = isWin ? (process.env.ComSpec || 'cmd.exe') : '/bin/sh';
        // Windows 下先切到 UTF-8 代码页，避免中文输出乱码；用 verbatim 参数保证命令里的引号不被破坏
        const shellArgs = isWin ?
            ['/d', '/s', '/c', `"chcp 65001>nul & ${command}"`] :
            ['-c', command];
        const timeoutMs = Math.min(Math.max(Number(payload.timeoutMs) || 15000, 500), 120000);
        let out = '';
        let err = '';
        let finished = false;
        let child;
        const finish = result => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            resolve(result);
        };
        const timer = setTimeout(() => {
            try {
                if (child && child.pid) {
                    if (isWin) execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], {windowsHide: true});
                    else child.kill('SIGKILL');
                }
            } catch (e) {
                // 忽略
            }
            finish({ok: false, error: '命令执行超时', code: -1, stdout: out, stderr: `${err}\n[超时]`});
        }, timeoutMs);
        try {
            child = spawn(shellBin, shellArgs, {
                cwd,
                windowsHide: true,
                env: process.env,
                windowsVerbatimArguments: isWin
            });
        } catch (e) {
            finish({ok: false, error: String(e.message || e), code: -1, stdout: '', stderr: ''});
            return;
        }
        const push = (chunk, isErr) => {
            const text = chunk.toString('utf8');
            if (isErr) err += text;
            else out += text;
            if (out.length > 200000) out = out.slice(-200000);
            if (err.length > 200000) err = err.slice(-200000);
        };
        child.stdout.on('data', chunk => push(chunk, false));
        child.stderr.on('data', chunk => push(chunk, true));
        child.on('error', e => finish({ok: false, error: String(e.message || e), code: -1, stdout: out, stderr: err}));
        child.on('close', code => finish({ok: code === 0, code: code == null ? -1 : code, stdout: out, stderr: err, cwd}));
    }));
};

// ---------------------------------------------------------------------------
// Git
// ---------------------------------------------------------------------------

const GIT_ENV = Object.assign({}, process.env, {
    GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_NAME: 'FloorWarp',
    GIT_AUTHOR_EMAIL: 'floorwarp@local',
    GIT_COMMITTER_NAME: 'FloorWarp',
    GIT_COMMITTER_EMAIL: 'floorwarp@local'
});

const execGit = (args, cwd, options = {}) => new Promise(resolve => {
    execFile('git', args, {
        cwd,
        windowsHide: true,
        encoding: options.buffer ? 'buffer' : 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        env: GIT_ENV
    }, (error, stdout, stderr) => {
        resolve({
            ok: !error,
            stdout: stdout || (options.buffer ? Buffer.alloc(0) : ''),
            stderr: stderr || '',
            message: error ? (String(stderr || '').trim() || error.message) : ''
        });
    });
});

let gitProbe = null;
const probeGit = () => {
    if (!gitProbe) {
        gitProbe = execGit(['--version'], app.getPath('home')).then(res => ({
            available: res.ok,
            version: res.ok ? res.stdout.trim() : ''
        }));
    }
    return gitProbe;
};

const isRepo = repo => {
    try {
        return fs.existsSync(path.join(repo, '.git'));
    } catch (e) {
        return false;
    }
};

const parseChanges = text => text.split('\n')
    .map(line => line.replace(/\s+$/, ''))
    .filter(Boolean)
    .map(line => {
        const code = line.slice(0, 2).trim() || '?';
        const rest = line.slice(3);
        const renamed = rest.split(' -> ');
        return {
            code,
            path: renamed[renamed.length - 1],
            from: renamed.length > 1 ? renamed[0] : ''
        };
    });

const parseCommits = text => text.split('\u001e')
    .map(item => item.trim())
    .filter(Boolean)
    .map(item => {
        const [hash, date, subject] = item.split('\u001f');
        return {hash, date, subject};
    });

const readGitState = async () => {
    const repo = getRepo();
    const probe = await probeGit();
    const state = {
        available: probe.available,
        gitVersion: probe.version,
        repo,
        isRepo: false,
        branch: '',
        branches: [],
        changes: [],
        commits: [],
        head: ''
    };
    if (!probe.available || !isRepo(repo)) return state;

    state.isRepo = true;
    const [branchRes, branchesRes, statusRes, logRes, headRes] = await Promise.all([
        execGit(['branch', '--show-current'], repo),
        execGit(['branch', '--format=%(refname:short)'], repo),
        execGit(['status', '--porcelain'], repo),
        execGit(['log', '-n', '80', '--date=format:%Y-%m-%d %H:%M', '--pretty=format:%h%x1f%ad%x1f%s%x1e'], repo),
        execGit(['rev-parse', '--short', 'HEAD'], repo)
    ]);
    state.branch = branchRes.stdout.trim();
    state.branches = branchesRes.stdout.split('\n').map(item => item.trim()).filter(Boolean);
    state.changes = parseChanges(statusRes.stdout);
    state.commits = logRes.ok ? parseCommits(logRes.stdout) : [];
    state.head = headRes.ok ? headRes.stdout.trim() : '';
    return state;
};

const ensureRepo = async repo => {
    if (isRepo(repo)) return {ok: true};
    fs.mkdirSync(repo, {recursive: true});
    const init = await execGit(['init', '-b', 'main'], repo);
    if (!init.ok) {
        const fallback = await execGit(['init'], repo);
        if (!fallback.ok) return {ok: false, message: fallback.message || init.message};
    }
    const readme = [
        '# FloorWarp 项目版本仓库',
        '',
        '这个文件夹由 FloorWarp 桌面版创建，用来保存项目的版本历史。',
        '',
        '- `project.sb3`：每次提交时的完整项目文件（可直接双击用编辑器打开）',
        '- `project.json`：同一时刻的可读项目数据（便于查看差异）',
        '',
        '可以直接用 `git log`、`git diff` 等命令查看历史。'
    ].join('\n');
    if (!fs.existsSync(path.join(repo, 'README.md'))) {
        fs.writeFileSync(path.join(repo, 'README.md'), readme);
    }
    if (!fs.existsSync(path.join(repo, '.gitattributes'))) {
        fs.writeFileSync(path.join(repo, '.gitattributes'), '*.sb3 binary\n');
    }
    await execGit(['add', '--', 'README.md', '.gitattributes'], repo);
    const status = await execGit(['status', '--porcelain'], repo);
    if (status.stdout.trim()) {
        await execGit(['commit', '-m', '初始化 FloorWarp 项目版本仓库'], repo);
    }
    return {ok: true};
};

const registerGitHandlers = () => {
    ipcMain.handle('fw:git:state', () => readGitState());

    ipcMain.handle('fw:git:choose', async () => {
        const result = await dialog.showOpenDialog(mainWindow, {
            title: '选择 FloorWarp 项目版本目录',
            defaultPath: getRepo(),
            properties: ['openDirectory', 'createDirectory']
        });
        if (result.canceled || !result.filePaths.length) return {ok: false, canceled: true};
        const repo = result.filePaths[0];
        writeSettings({repo});
        return {ok: true, state: await readGitState()};
    });

    ipcMain.handle('fw:git:init', async () => {
        const repo = getRepo();
        const probe = await probeGit();
        if (!probe.available) return {ok: false, message: '没有找到 git，请先安装 Git for Windows'};
        const res = await ensureRepo(repo);
        if (!res.ok) return res;
        return {ok: true, state: await readGitState()};
    });

    ipcMain.handle('fw:git:save', async (event, payload) => {
        const {message, sb3, json} = payload || {};
        const repo = getRepo();
        const probe = await probeGit();
        if (!probe.available) return {ok: false, message: '没有找到 git，请先安装 Git for Windows'};
        const init = await ensureRepo(repo);
        if (!init.ok) return init;
        try {
            if (sb3) {
                fs.writeFileSync(path.join(repo, 'project.sb3'), Buffer.from(new Uint8Array(sb3)));
            }
            if (json) {
                let text = String(json);
                try {
                    text = JSON.stringify(JSON.parse(text), null, 2);
                } catch (e) {
                    // 保持原样
                }
                fs.writeFileSync(path.join(repo, 'project.json'), text);
            }
        } catch (e) {
            return {ok: false, message: `写入项目文件失败：${e.message}`};
        }
        // 只提交 FloorWarp 自己的两个文件，避免把用户目录里的其他改动一起带上
        if (fs.existsSync(path.join(repo, 'project.sb3'))) {
            await execGit(['add', '--', 'project.sb3'], repo);
        }
        if (fs.existsSync(path.join(repo, 'project.json'))) {
            await execGit(['add', '--', 'project.json'], repo);
        }
        const status = await execGit(['status', '--porcelain'], repo);
        if (!status.stdout.trim()) {
            return {ok: true, skipped: true, message: '没有新的改动，不需要提交', state: await readGitState()};
        }
        const commit = await execGit(
            ['commit', '-m', message || `保存版本 ${new Date().toLocaleString('zh-CN')}`],
            repo
        );
        if (!commit.ok) return {ok: false, message: commit.message || '提交失败'};
        return {ok: true, message: '已提交新版本', state: await readGitState()};
    });

    ipcMain.handle('fw:git:restore', async (event, sha) => {
        const repo = getRepo();
        if (!isRepo(repo) || !sha) return {ok: false, message: '版本仓库不可用'};
        const id = String(sha).trim();
        if (!/^[0-9a-f]{4,40}$/i.test(id)) return {ok: false, message: '版本号不合法'};
        const sb3 = await execGit(['show', `${id}:project.sb3`], repo, {buffer: true});
        if (!sb3.ok) {
            return {ok: false, message: sb3.message || '这个版本里没有 project.sb3'};
        }
        const json = await execGit(['show', `${sha}:project.json`], repo);
        return {
            ok: true,
            sb3: sb3.stdout,
            json: json.ok ? json.stdout : '',
            message: `已读取版本 ${sha}`
        };
    });

    ipcMain.handle('fw:git:checkout', async (event, branch) => {
        const repo = getRepo();
        if (!isRepo(repo) || !branch) return {ok: false, message: '版本仓库不可用'};
        if (!/^[A-Za-z0-9_][A-Za-z0-9._/-]{0,80}$/.test(String(branch))) {
            return {ok: false, message: '分支名不合法'};
        }
        const res = await execGit(['checkout', branch], repo);
        if (!res.ok) return {ok: false, message: res.message};
        return {ok: true, state: await readGitState()};
    });

    ipcMain.handle('fw:git:createBranch', async (event, name) => {
        const repo = getRepo();
        const branch = String(name || '').trim();
        if (!isRepo(repo) || !branch) return {ok: false, message: '请先初始化仓库并填写分支名'};
        if (!/^[A-Za-z0-9_][A-Za-z0-9._/-]{0,80}$/.test(branch)) {
            return {ok: false, message: '分支名只能用字母、数字、下划线、点、横线、斜线'};
        }
        const exists = await execGit(['branch', '--list', branch], repo);
        if (exists.stdout.trim()) return {ok: false, message: `分支 ${branch} 已经存在`};
        const res = await execGit(['checkout', '-b', branch], repo);
        if (!res.ok) return {ok: false, message: res.message};
        return {ok: true, message: `已创建并切换到分支 ${branch}`, state: await readGitState()};
    });

    ipcMain.handle('fw:git:diff', async (event, file) => {
        const repo = getRepo();
        if (!isRepo(repo)) return {ok: false, message: '版本仓库不可用'};
        const args = ['diff', '--'];
        args.push(file || 'project.json');
        const res = await execGit(args, repo);
        if (!res.ok) return {ok: false, message: res.message};
        const text = res.stdout || '';
        return {
            ok: true,
            diff: text.length > 20000 ? `${text.slice(0, 20000)}\n…（差异过长，已截断）` : text
        };
    });

    ipcMain.handle('fw:git:openFolder', async () => {
        const repo = getRepo();
        fs.mkdirSync(repo, {recursive: true});
        await shell.openPath(repo);
        return {ok: true};
    });
};

// ---------------------------------------------------------------------------
// 终端（后端输入输出）
// ---------------------------------------------------------------------------

const termProcesses = new Map();
let termCounter = 0;

const defaultTermCwd = () => {
    try {
        const repo = getRepo();
        if (fs.existsSync(repo)) return repo;
    } catch (e) {
        // ignore
    }
    return app.getPath('home');
};

const registerTerminalHandlers = () => {
    ipcMain.handle('fw:term:info', () => ({
        cwd: defaultTermCwd(),
        home: app.getPath('home'),
        platform: process.platform,
        shell: process.platform === 'win32' ? 'cmd.exe' : (process.env.SHELL || '/bin/sh')
    }));

    ipcMain.handle('fw:term:run', (event, payload) => {
        const {command, cwd} = payload || {};
        const text = String(command || '').trim();
        if (!text) return {ok: false, message: '命令为空'};
        if (readSettings().terminalEnabled === false) {
            return {ok: false, message: '终端命令已在设置中关闭'};
        }
        if (text.length > 2000) return {ok: false, message: '命令过长（上限 2000 字符）'};
        if (termProcesses.size >= 4) return {ok: false, message: '同时运行的终端命令已达 4 条上限，请先结束'};
        const workdir = cwd && fs.existsSync(cwd) ? cwd : defaultTermCwd();
        const cdMatch = text.match(/^cd(?:\s+(.+))?$/i);
        if (cdMatch) {
            const target = (cdMatch[1] || '').trim().replace(/^["']|["']$/g, '');
            const next = target ? path.resolve(workdir, target) : app.getPath('home');
            if (!fs.existsSync(next)) return {ok: true, handled: true, error: `目录不存在：${next}`};
            return {ok: true, handled: true, cwd: next};
        }
        const id = `term_${Date.now().toString(36)}_${(termCounter++).toString(36)}`;
        const isWin = process.platform === 'win32';
        const child = spawn(
            isWin ? (process.env.COMSPEC || 'cmd.exe') : (process.env.SHELL || '/bin/sh'),
            isWin ? ['/d', '/s', '/c', `"chcp 65001>nul & ${text}"`] : ['-c', text],
            {
                cwd: workdir,
                windowsHide: true,
                windowsVerbatimArguments: isWin,
                env: Object.assign({}, process.env, {
                    FORCE_COLOR: '0',
                    TERM: 'dumb'
                })
            }
        );
        termProcesses.set(id, child);
        const sender = event.sender;
        const send = (channel, data) => {
            if (sender.isDestroyed()) return;
            sender.send(channel, Object.assign({id}, data));
        };
        send('fw:term:start', {cwd: workdir, command: text});
        child.stdout.on('data', chunk => send('fw:term:data', {stream: 'stdout', text: chunk.toString()}));
        child.stderr.on('data', chunk => send('fw:term:data', {stream: 'stderr', text: chunk.toString()}));
        child.on('error', error => {
            send('fw:term:exit', {code: -1, error: error.message});
            termProcesses.delete(id);
        });
        child.on('close', code => {
            send('fw:term:exit', {code});
            termProcesses.delete(id);
        });
        return {ok: true, id, cwd: workdir};
    });

    ipcMain.on('fw:term:kill', (event, id) => {
        const child = termProcesses.get(id);
        if (!child) return;
        try {
            if (process.platform === 'win32') {
                spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {windowsHide: true});
            } else {
                child.kill('SIGTERM');
            }
        } catch (e) {
            // ignore
        }
        termProcesses.delete(id);
    });
};

// ---------------------------------------------------------------------------
// 窗口
// ---------------------------------------------------------------------------

const createWindow = async () => {
    if (!fs.existsSync(path.join(webRoot, 'editor.html'))) {
        console.error(`[FloorWarp] 找不到编辑器的构建产物：${webRoot}`);
        console.error('[FloorWarp] 请先在项目目录执行 npm run webpack 生成 build/ 目录。');
    }
    console.log(`[FloorWarp] 静态文件目录：${webRoot}`);
    const server = await startStaticServer();
    const port = server.address().port;
    serverPort = port;
    console.log(`[FloorWarp] 编辑器地址：http://127.0.0.1:${port}/editor.html`);
    if (projectPath) console.log(`[FloorWarp] 启动即打开项目：${projectPath}`);

    const workArea = screen.getPrimaryDisplay().workAreaSize;
    const winWidth = Math.min(1460, Math.max(900, workArea.width - 80));
    const winHeight = Math.min(920, Math.max(620, workArea.height - 80));

    mainWindow = new BrowserWindow({
        width: winWidth,
        height: winHeight,
        minWidth: Math.min(1080, winWidth),
        minHeight: Math.min(700, winHeight),
        show: false,
        frame: false,
        backgroundColor: '#1b1a23',
        title: APP_NAME,
        icon: process.platform === 'win32' ? ICO_PATH : ICON_PATH,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            spellcheck: false
        }
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // 把窗口的放大/还原状态推给渲染层，右上角按钮才能画出「最大化 / 向下还原」的正确图标
    const pushWindowState = () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        mainWindow.webContents.send('fw:win:state', {
            maximized: mainWindow.isMaximized(),
            minimized: mainWindow.isMinimized()
        });
    };
    mainWindow.on('maximize', pushWindowState);
    mainWindow.on('unmaximize', pushWindowState);
    mainWindow.on('restore', pushWindowState);
    mainWindow.webContents.on('did-finish-load', pushWindowState);

    mainWindow.webContents.on('preload-error', (event, preloadPath, error) => {
        console.error(`[FloorWarp] preload 加载失败：${preloadPath}`, error);
    });

    // 窗口标题不跟随上游 TurboWarp 的宣传语，固定用品牌名
    mainWindow.on('page-title-updated', (event) => {
        event.preventDefault();
        const name = projectPath ? projectTitleOf(projectPath) : '';
        mainWindow.setTitle(name ? `${name} · ${APP_NAME}` : `${APP_NAME} · 3D 积木编辑器`);
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
        serverPort = 0;
        server.close();
    });

    // 关闭按钮「时灵时不灵」的根因：项目有未保存改动时页面挂了 beforeunload 拦截，
    // Electron 收到后会把 window.close() 悄悄取消，所以改过东西就关不掉。
    // 这里接住这次拦截，弹一个原生确认框，让用户自己决定要不要丢掉改动。
    mainWindow.webContents.on('will-prevent-unload', event => {
        let choice = 1;
        try {
            choice = dialog.showMessageBoxSync(mainWindow, {
                type: 'warning',
                buttons: ['取消', '不保存并关闭'],
                defaultId: 0,
                cancelId: 0,
                noLink: true,
                title: 'FloorWarp',
                message: '项目还有没保存的改动',
                detail: '直接关闭会丢掉这些改动。想保留就先点「取消」，再到「文件项目管理 → 项目管理」里点「保存」。'
            });
        } catch (e) {
            choice = 1;
        }
        // 选「不保存并关闭」时忽略 beforeunload，让窗口正常关掉
        if (choice === 1) event.preventDefault();
    });

    mainWindow.webContents.setWindowOpenHandler(({url}) => {
        if (/^https?:/i.test(url)) shell.openExternal(url);
        return {action: 'deny'};
    });

    mainWindow.webContents.on('will-navigate', (event, url) => {
        // 只允许本地静态服务器，前缀匹配会被 http://127.0.0.1:port@evil.com 绕过
        let origin = '';
        try {
            origin = new URL(url).origin;
        } catch (e) {
            // 无效 URL 的 origin 保持空串，按非本地来源处理
        }
        if (origin !== `http://127.0.0.1:${port}`) {
            event.preventDefault();
            if (/^https?:/i.test(url)) shell.openExternal(url);
        }
    });

    const params = [];
    if (projectPath) {
        params.push(`project_url=${encodeURIComponent(`http://127.0.0.1:${port}${PROJECT_ROUTE}`)}`);
        params.push(`project_title=${encodeURIComponent(projectTitleOf(projectPath))}`);
        params.push('mode=last');
    }
    await mainWindow.loadURL(
        `http://127.0.0.1:${port}/editor.html${params.length ? `?${params.join('&')}` : ''}`
    );
};

// ---------------------------------------------------------------------------
// 生命周期
// ---------------------------------------------------------------------------

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    projectPath = findProjectArg(process.argv);

    app.on('second-instance', (event, argv) => {
        const file = findProjectArg(argv);
        if (file) openProjectInWindow(file);
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        } else {
            createWindow();
        }
    });

    app.whenReady().then(async () => {
        app.setAppUserModelId('org.floorwarp.desktop');
        Menu.setApplicationMenu(null);

        // 内置服务器每次升级都会换掉分块文件名，旧的 HTTP 缓存会让页面拿旧块名去请求，
        // 服务器返回 404、脚本被 MIME 检查拒绝执行，最终整页白屏。启动时清一次即可根治。
        try {
            await session.defaultSession.clearCache();
        } catch (e) {
            console.error('[FloorWarp] 清缓存失败', e);
        }

        if (app.isPackaged) {
            const devRoot = path.join(__dirname, '..', 'build');
            const packedRoot = path.join(process.resourcesPath, 'web');
            webRoot = fs.existsSync(path.join(devRoot, 'editor.html')) ? devRoot : packedRoot;
        }

        ipcMain.on('fw:win:minimize', () => {
            if (mainWindow) mainWindow.minimize();
        });
        ipcMain.on('fw:win:maximize', () => {
            if (!mainWindow) return;
            if (mainWindow.isMaximized()) mainWindow.unmaximize();
            else mainWindow.maximize();
        });
        ipcMain.on('fw:win:close', () => {
            if (mainWindow) mainWindow.close();
        });
        ipcMain.handle('fw:win:state', () => ({
            maximized: Boolean(mainWindow && mainWindow.isMaximized()),
            minimized: Boolean(mainWindow && mainWindow.isMinimized())
        }));

        registerGitHandlers();
        registerTerminalHandlers();
        registerFsHandlers();
        registerProjectHandlers();
        registerUpdaterHandlers();
        autoRegisterAssociation().catch(() => {});
        await createWindow();
        startAutoUpdate().catch(() => {});

        app.on('activate', () => {
            if (BrowserWindow.getAllWindows().length === 0) createWindow();
        });
    });

    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') app.quit();
    });
}
