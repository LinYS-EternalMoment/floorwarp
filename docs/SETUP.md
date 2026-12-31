# FloorWarp 构建与运行

这份文档只说怎么把仓库变成能跑的东西，功能说明见 README 与 Release 说明。

## 环境

- Node.js：见 `.nvmrc`（当前 `v26`）
- Windows 10 / 11 64 位（桌面版打包目标）

## 安装

```bash
node scripts/check-setup.js   # 先自检，装不上时给出原因
npm ci                        # 依赖与 lock 已对齐，可直接用
```

`check-setup` 会查三件事：git 依赖是否都钉到了具体 commit、`package-lock.json` 根部的 spec 是否与 `package.json` 逐字一致、lock 里还有没有 CI 克隆不下来的 `git+ssh` 地址。

### scratch-vm 的依赖形式

`package.json` 里是 `"scratch-vm": "github:TurboWarp/scratch-vm#80d86f92d00ef59106954cc1af068a83594acd7c"`，钉的是上游 `2.1.46` 那个提交。这样全新克隆、CI 都能装出来，不依赖本机任何私有文件。

`vendor/scratch-vm` 只是本地调试用的副本（`.gitignore` 已忽略），装好后 `node_modules/scratch-vm` 是指向它的 junction。想换成上游版本，删掉 `vendor` 后跑 `npm install` 即可。

如果你要给 VM 打补丁：把改动提交进仓库、改成 `file:vendor/scratch-vm`，并同步更新 `package-lock.json`，否则 `npm ci` 会因两边不一致直接报错。

## 构建

```bash
npm run webpack     # 产物进 build/（CI 也走这条）
npm start           # 开发态，webpack-dev-server，默认 8601
```

## 运行网页版

```bash
npm run webpack
node server.js              # 静态托管 build/，默认 http://127.0.0.1:8123/editor.html
node server.js 8124         # 换端口
node server.js --dir=dist   # 换静态目录
```

终端接口默认**关闭**。编辑器里的网页版终端需要显式开启：

```bash
node server.js --terminal   # 或 FW_TERMINAL=1 node server.js
```

开启后按下面的边界工作，不再是无门槛的本机命令执行：

- 只监听 `127.0.0.1`，并校验 `Host`，挡住 DNS rebinding
- 校验 `Origin`，只认 `http://127.0.0.1:<端口>` 与 `http://localhost:<端口>`
- 只收 `Content-Type: application/json`，挡住跨站 `text/plain` 简单请求
- 命令长度上限 4096，执行超时 30 秒，输出缓冲上限 8 MB

桌面版不用这个接口，走 Electron IPC，见 `src/floorwarp/shell/terminal.jsx`。

## 打包桌面版

```bash
npm run electron:dist   # electron-builder --win，产物进 dist/
```

- 安装版 `FloorWarp-Setup-<version>.exe`：`electron/installer.nsh` 负责 `.sb3` 关联与卸载清理
- 免安装版 `FloorWarp-<version>.exe`：portable 单文件
- 打包前必须先 `npm run webpack` 生成 `build/`，`extraResources` 会把它塞进应用

当前 `build.win` 没有配置代码签名，用户首次运行会被 SmartScreen 拦，发布说明里应给出 SHA256 与手动放行步骤。

## 已知限制

- 依赖里 `scratch-audio / scratch-blocks / scratch-paint / scratch-render` 仍指向 `github:...#develop`，`package.json` 层面会随时间漂移；`npm ci` 走 lock 里的固定 commit，但 `npm install` 会拉到新版本
- CI（`.github/workflows/node.js.yml`）跑 `check-setup` → `npm ci` → lint → webpack → 单测；git 依赖浮动或 lock 不同步时会在第一步明确失败
- 仓库未开启分支保护，`main` 与 `develop` 目前指向同一提交，改动建议走 PR
