// FloorWarp 桌面版预加载脚本：把安全可控的桌面能力暴露给页面
const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('floorwarpDesktop', {
    isDesktop: true,
    platform: process.platform,
    versions: {
        electron: process.versions.electron,
        chrome: process.versions.chrome
    },
    git: {
        state: () => ipcRenderer.invoke('fw:git:state'),
        chooseRepo: () => ipcRenderer.invoke('fw:git:choose'),
        init: () => ipcRenderer.invoke('fw:git:init'),
        save: payload => ipcRenderer.invoke('fw:git:save', payload),
        restore: sha => ipcRenderer.invoke('fw:git:restore', sha),
        checkout: branch => ipcRenderer.invoke('fw:git:checkout', branch),
        createBranch: name => ipcRenderer.invoke('fw:git:createBranch', name),
        diff: file => ipcRenderer.invoke('fw:git:diff', file),
        openFolder: () => ipcRenderer.invoke('fw:git:openFolder')
    },
    window: {
        minimize: () => ipcRenderer.send('fw:win:minimize'),
        maximize: () => ipcRenderer.send('fw:win:maximize'),
        close: () => ipcRenderer.send('fw:win:close'),
        state: () => ipcRenderer.invoke('fw:win:state'),
        onState: callback => {
            const handler = (event, payload) => callback(payload);
            ipcRenderer.on('fw:win:state', handler);
            return () => ipcRenderer.removeListener('fw:win:state', handler);
        }
    },
    terminal: {
        info: () => ipcRenderer.invoke('fw:term:info'),
        run: payload => ipcRenderer.invoke('fw:term:run', payload),
        kill: id => ipcRenderer.send('fw:term:kill', id),
        onEvent: callback => {
            const start = (event, payload) => callback(Object.assign({type: 'start'}, payload));
            const data = (event, payload) => callback(Object.assign({type: 'data'}, payload));
            const exit = (event, payload) => callback(Object.assign({type: 'exit'}, payload));
            ipcRenderer.on('fw:term:start', start);
            ipcRenderer.on('fw:term:data', data);
            ipcRenderer.on('fw:term:exit', exit);
            return () => {
                ipcRenderer.removeListener('fw:term:start', start);
                ipcRenderer.removeListener('fw:term:data', data);
                ipcRenderer.removeListener('fw:term:exit', exit);
            };
        }
    },
    projects: {
        // 双击 .sb3（或把项目文件拖到 EXE 上）时，主进程会推来 {url, name}
        onOpen: callback => {
            const handler = (event, payload) => callback(payload);
            ipcRenderer.on('fw:project:open', handler);
            return () => ipcRenderer.removeListener('fw:project:open', handler);
        },
        assocState: () => ipcRenderer.invoke('fw:project:assocState'),
        registerAssoc: () => ipcRenderer.invoke('fw:project:registerAssoc')
    },
    updater: {
        state: () => ipcRenderer.invoke('fw:update:state'),
        set: enabled => ipcRenderer.invoke('fw:update:set', enabled),
        check: () => ipcRenderer.invoke('fw:update:check', 'silent'),
        checkInteractive: () => ipcRenderer.invoke('fw:update:check', 'interactive'),
        apply: () => ipcRenderer.invoke('fw:update:apply'),
        ask: () => ipcRenderer.invoke('fw:update:ask')
    }
});

// Sonar AI 助手：在渲染进程里直接发 HTTP(S) 请求，绕开页面 CORS 限制
const sonarHttp = require('http');
const sonarHttps = require('https');
const {URL: SonarURL} = require('url');

const sonarFetch = options => new Promise(resolve => {
    let settled = false;
    const done = payload => {
        if (settled) return;
        settled = true;
        resolve(payload);
    };
    try {
        const opts = options || {};
        const target = new SonarURL(String(opts.url || ''));
        const lib = target.protocol === 'http:' ? sonarHttp : sonarHttps;
        const body = opts.body === undefined || opts.body === null ? null : Buffer.from(String(opts.body), 'utf8');
        const headers = Object.assign({'Content-Type': 'application/json'}, opts.headers || {});
        if (body) headers['Content-Length'] = body.length;
        const req = lib.request({
            protocol: target.protocol,
            hostname: target.hostname,
            port: target.port || undefined,
            path: `${target.pathname}${target.search}`,
            method: opts.method || 'POST',
            headers
        }, res => {
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString('utf8');
                done({ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text});
            });
        });
        const timeout = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 180000;
        req.setTimeout(timeout, () => {
            req.destroy(new Error('请求超时'));
        });
        req.on('error', err => done({ok: false, status: 0, error: String((err && err.message) || err)}));
        if (body) req.write(body);
        req.end();
    } catch (err) {
        done({ok: false, status: 0, error: String((err && err.message) || err)});
    }
});

contextBridge.exposeInMainWorld('sonarBridge', {
    fetch: sonarFetch
});
