// FloorWarp 桌面版主进程
// - 内置静态服务器加载编辑器（与网页版行为一致，支持 SharedArrayBuffer 等特性）
// - 无边框窗口 + 自绘标题栏，呈现为真正的桌面软件而不是浏览器页面
// - 通过 IPC 调用本机 git，实现项目版本控制
const {app, BrowserWindow, dialog, ipcMain, Menu, screen, shell, session} = require('electron');
const {execFile, spawn} = require('child_process');
const fs = require('fs');
const http = require('http');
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
            isWin ? ['/d', '/s', '/c', text] : ['-c', text],
            {
                cwd: workdir,
                windowsHide: true,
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
                detail: '直接关闭会丢掉这些改动。想保留就先点「取消」，再用「文件 → 保存到电脑」保存。'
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
