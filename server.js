// FloorWarp 本地服务器（仅用 Node.js 内置模块，无需安装依赖）
// 用法：node server.js [端口] [--terminal] [--no-open] [--dir=<目录>]
// - 静态托管 webpack 产物，默认 build/（npm run webpack 的输出目录）
// - POST /api/terminal：本机执行命令，默认关闭，加 --terminal 才启用
// - 只监听 127.0.0.1，并校验 Host / Origin / Content-Type，挡住网页跨站调用
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {exec} = require('child_process');

const argv = process.argv.slice(2);
const PORT = Number(argv.find(arg => /^\d+$/.test(arg)) || process.env.PORT || 8123);
const HOST = '127.0.0.1';
const TERM_ON = argv.includes('--terminal') || process.env.FW_TERMINAL === '1';
const NO_OPEN = argv.includes('--no-open');
const dirArg = argv.find(arg => arg.startsWith('--dir='));
const ROOT = dirArg ? path.resolve(__dirname, dirArg.slice('--dir='.length)) : path.resolve(__dirname, 'build');
const TERM_TIMEOUT = 30000;
const TERM_MAX_BUF = 8 * 1024 * 1024;
const TERM_MAX_CMD = 4096;
const HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ORIGINS = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);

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

const sendJson = (res, status, data) => {
    const body = JSON.stringify(data);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
    });
    res.end(body);
};

const sendText = (res, status, text) => {
    res.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
    });
    res.end(text);
};

// Host 校验：防 DNS rebinding，只认本机地址
const hostOk = req => HOSTS.has(String(req.headers.host || '').toLowerCase());

// Origin 校验：带 Origin 时必须是本机页面；不带 Origin 的本地客户端（curl）放行
const originOk = req => {
    const origin = req.headers.origin;
    if (!origin) return true;
    return ORIGINS.has(origin);
};

const isJson = req => String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json');

const handleTerminal = (req, res) => {
    // 只收 JSON，挡掉 text/plain 这类跨站“简单请求”
    if (!isJson(req)) {
        sendJson(res, 415, {ok: false, code: -1, message: '需要 Content-Type: application/json'});
        return;
    }
    if (!originOk(req)) {
        sendJson(res, 403, {ok: false, code: -1, message: '拒绝跨站调用'});
        return;
    }
    let body = '';
    req.on('data', chunk => {
        body += chunk;
        if (body.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
        let payload = {};
        try {
            payload = JSON.parse(body || '{}');
        } catch (e) {
            payload = {};
        }
        const command = String(payload.command || '').trim();
        if (!command) {
            sendJson(res, 400, {ok: false, code: -1, message: '命令为空'});
            return;
        }
        if (command.length > TERM_MAX_CMD) {
            sendJson(res, 400, {ok: false, code: -1, message: '命令过长'});
            return;
        }
        const cwd = payload.cwd && fs.existsSync(payload.cwd) ? payload.cwd : os.homedir();
        const cdMatch = command.match(/^cd(?:\s+(.+))?$/i);
        if (cdMatch) {
            const target = (cdMatch[1] || '').trim().replace(/^["']|["']$/g, '');
            const next = target ? path.resolve(cwd, target) : os.homedir();
            if (!fs.existsSync(next)) {
                sendJson(res, 200, {ok: true, handled: true, error: `目录不存在：${next}`, cwd});
                return;
            }
            sendJson(res, 200, {ok: true, handled: true, cwd: next});
            return;
        }
        exec(command, {
            cwd,
            timeout: TERM_TIMEOUT,
            windowsHide: true,
            maxBuffer: TERM_MAX_BUF,
            env: Object.assign({}, process.env, {FORCE_COLOR: '0', TERM: 'dumb'})
        }, (error, stdout, stderr) => {
            sendJson(res, 200, {
                ok: !error,
                code: error && typeof error.code === 'number' ? error.code : (error ? -1 : 0),
                stdout: stdout || '',
                stderr: stderr || '',
                cwd,
                message: error ? error.message : ''
            });
        });
    });
};

const serveFile = (req, res, urlPath) => {
    const filePath = path.resolve(ROOT, '.' + urlPath);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
        sendText(res, 403, 'Forbidden');
        return;
    }
    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            sendText(res, 404, '404 Not Found');
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer'
        });
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        fs.createReadStream(filePath).pipe(res);
    });
};

const server = http.createServer((req, res) => {
    if (!hostOk(req)) {
        sendText(res, 403, 'Forbidden host');
        return;
    }
    let urlPath;
    try {
        urlPath = decodeURIComponent(new URL(req.url, `http://${HOST}:${PORT}`).pathname);
    } catch (e) {
        sendText(res, 400, 'Bad Request');
        return;
    }
    if (urlPath === '/api/terminal') {
        if (!TERM_ON) {
            sendJson(res, 404, {ok: false, code: -1, message: '终端接口未启用，启动时加 --terminal'});
            return;
        }
        if (req.method !== 'POST') {
            sendJson(res, 405, {ok: false, code: -1, message: '只支持 POST'});
            return;
        }
        handleTerminal(req, res);
        return;
    }
    if (urlPath === '/api/health') {
        sendJson(res, 200, {ok: true, cwd: process.cwd(), platform: process.platform, terminal: TERM_ON});
        return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendText(res, 405, 'Method Not Allowed');
        return;
    }
    if (!fs.existsSync(ROOT)) {
        sendText(res, 503, `找不到 ${ROOT}，先跑 npm run webpack 生成 build/，或用 --dir 指定目录`);
        return;
    }
    if (urlPath === '/') urlPath = '/editor.html';
    serveFile(req, res, urlPath);
});

server.on('error', err => {
    if (err.code === 'EADDRINUSE') {
        console.error(`端口 ${PORT} 已被占用，请换一个端口重试：node server.js 8124`);
    } else {
        console.error(err);
    }
    process.exit(1);
});

server.listen(PORT, HOST, () => {
    const url = `http://${HOST}:${PORT}/editor.html`;
    console.log(`FloorWarp 已启动： ${url}`);
    console.log(`静态目录： ${ROOT}`);
    if (TERM_ON) {
        console.log(`终端接口： POST http://${HOST}:${PORT}/api/terminal（仅本机页面可用）`);
    } else {
        console.log('终端接口未启用（需要时加 --terminal）');
    }
    console.log('按 Ctrl+C 可停止服务器。');
    if (!NO_OPEN && process.platform === 'win32') {
        require('child_process').exec(`start "" "${url}"`, {shell: 'cmd.exe'}, () => {});
    }
});
