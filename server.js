// FloorWarp 本地服务器（仅使用 Node.js 内置模块，无需安装依赖）
// 用法：node server.js [端口] [--no-open]
// - 静态托管 app/ 下的编辑器
// - POST /api/terminal：后端命令输入输出（仅监听 127.0.0.1）
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {exec} = require('child_process');

const ROOT = path.join(__dirname, 'app');
const PORT = Number(process.argv[2] || process.env.PORT || 8123);
const HOST = '127.0.0.1';
const TERM_TIMEOUT = 30000;
const TERM_MAX_BUFFER = 8 * 1024 * 1024;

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

const sendJson = (res, status, payload) => {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-cache'
    });
    res.end(body);
};

const handleTerminal = (req, res) => {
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
            maxBuffer: TERM_MAX_BUFFER,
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

const server = http.createServer((req, res) => {
    let urlPath;
    try {
        urlPath = decodeURIComponent(new URL(req.url, `http://${HOST}`).pathname);
    } catch (e) {
        res.writeHead(400);
        res.end('Bad Request');
        return;
    }
    if (req.method === 'POST' && urlPath === '/api/terminal') {
        handleTerminal(req, res);
        return;
    }
    if (req.method === 'GET' && urlPath === '/api/health') {
        sendJson(res, 200, {ok: true, cwd: process.cwd(), platform: process.platform});
        return;
    }
    if (urlPath === '/') urlPath = '/editor.html';
    const filePath = path.normalize(path.join(ROOT, urlPath));
    if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }
    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
            res.end('404 Not Found');
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache'
        });
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        fs.createReadStream(filePath).pipe(res);
    });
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
    console.log(`终端后端：POST http://${HOST}:${PORT}/api/terminal`);
    console.log('按 Ctrl+C 可停止服务器。');
    if (!process.argv.includes('--no-open') && process.platform === 'win32') {
        require('child_process').exec(`start "" "${url}"`, {shell: 'cmd.exe'}, () => {});
    }
});
