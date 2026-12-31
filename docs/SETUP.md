# FloorWarp 构建与运行

这份文档只说怎么把仓库变成能跑的东西，功能说明见 README 与 Release 说明。

## 环境

- Node.js：见 `.nvmrc`（当前 `v26`）
- Windows 10 / 11 64 位（桌面版打包目标）

## 安装

```bash
npm install     # 本地首次安装用 install，会顺手修正 lock
node scripts/check-setup.js   # 先自检，装不上时给出原因
npm ci          # 依赖与 lock 对齐后才能用
```

`check-setup` 会查三件事：`vendor/scratch-vm` 在不在、`package-lock.json` 与 `package.json` 里 `scratch-vm` 的来源是否一致、lock 里的 `resolved` 是不是不能用的 `git+ssh`。

### vendor/scratch-vm 是什么

`package.json` 里 `"scratch-vm": "file:vendor/scratch-vm"`，说明这个仓库用的是本机 vendor 目录里的 scratch-vm，而不是 registry 上那份。**它必须随仓库一起存在**，否则全新克隆装不上，CI 也过不了。`.gitignore` 已放开 `/vendor`（只忽略 `vendor/scratch-vm/node_modules` 与嵌套 `.git`），直接提交即可。

如果不想维护 vendor，替代方案是把依赖改成锁定 commit 的 git 地址，并同步重新生成 lock —— 前提是 3D 相关能力不依赖 VM 的本地改动。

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

- 依赖里 `scratch-audio / scratch-blocks / scratch-paint / scratch-render` 指向 `github:...#develop` 分支，安装结果会随时间漂移，长期应锁到 commit
- CI（`.github/workflows/node.js.yml`）跑 `check-setup` → `npm ci` → lint → webpack → 单测；`vendor` 缺失或 lock 不同步时会在第一步明确失败
- 仓库未开启分支保护，`main` 与 `develop` 目前指向同一提交，改动建议走 PR
