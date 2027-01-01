# FloorWarp 新春版 · TheSpring-Festival

基于 **FloorWarp V1.1.4** 改编的春节特别版本，整体换成 TurboWarp 原生红色强调色，并把编辑器里的界面文案都改成了有年味的春节措辞。

## 这一版多了什么

- **红色年味主题**：沿用 TurboWarp 自带的红色强调色，启动页与开场动画改为红金配色，界面小字也整体换成春节吉语。
- **全界面年味文案**：菜单、页签、检查器、编辑器、状态栏、弹出提示与常见按钮都换成春节叫法，例如「新春设置」「年味编辑」「福气检查器」「花灯树」「2D 花灯 / 3D 庙会 / 代码春联 / 年戏贺岁」。
- **简化功能，轻装上阵**：移除文件项目管理、Sonar AI 助手、Ztodo 多语言转码、积木右上角 F/Z 按钮、终端入口与相关右键菜单项，只保留编辑器核心与积木、3D 工坊。
- **三套外壳统一换装**：Godot 风格、TurboWarp 风格与 VS Code 风格外壳都换成新春页签与红色主题，仍然共用同一套菜单栏与工程。

## 运行与下载

- 便携版：`FloorWarp-SpringFestival-1.1.4-spring.exe`
- 安装版：`FloorWarp-SpringFestival-Setup-1.1.4-spring.exe`
- 官网与下载页：<https://linys-eternalmoment.github.io/floorwarp/>
- GitHub Release：<https://github.com/LinYS-EternalMoment/floorwarp/releases/tag/v1.1.4-spring>

安装版会创建「FloorWarp 新春版」桌面与开始菜单快捷方式。与常规版可以并存安装，互不影响。

## 从源码构建

```bash
npm install
npm run webpack
npx electron-builder --win
```

Linux/macOS 只跑 `npm run webpack` 与开发服务器即可；Windows 安装包与便携版使用 electron-builder 生成在 `dist/` 下。
