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
