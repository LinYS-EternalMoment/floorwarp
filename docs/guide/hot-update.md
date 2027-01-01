# 安装、热更新与快捷方式

## 下载哪个

官网下载页（<https://linys-eternalmoment.github.io/floorwarp/download.html>）提供两种包：

- **安装版 `FloorWarp-Setup-<版本>.exe`**：带安装向导，可勾选热更新、桌面快捷方式和开始菜单快捷方式。
- **免解压版 `FloorWarp-<版本>.exe`**：单文件直接运行，适合放 U 盘或临时使用。

## 安装向导里的三个选项

1. **启用热更新**：安装后程序会自动检测 GitHub 上的最新版本；发现版本号不同就下载最新版本体并替换旧文件，不需要重新运行安装程序。
2. **添加桌面快捷方式**：在桌面创建 FloorWarp 快捷方式。
3. **添加开始菜单快捷方式**：在开始菜单创建 FloorWarp 快捷方式。

安装完成后会在固定的本地目录（`%LOCALAPPDATA%\FloorWarp`）运行，热更新下载的也是程序本体 `FloorWarp.exe`，不会再走一遍安装流程。

## 热更新怎么工作

1. 打开应用后检查 GitHub 最新 Release 的版本号。
2. 若与当前版本号不同，就下载新版 `FloorWarp.exe`。
3. 退出应用后由更新脚本替换旧程序并重建快捷方式。
4. 下次启动就是新版本。

你可以在顶部「热更新」页签里手动检查更新，也可以开关是否启用自动更新。

> 热更新只更新程序本体，不会动你的项目文件和 Sonar API 配置。

## 旧版本提示

1.0.0 是早期测试版本，有很多问题和英文残留，**非常不推荐使用 1.0.0**；请使用下载页上的最新版本。

## 源码与反馈

- 源码仓库：<https://github.com/LinYS-EternalMoment/floorwarp>
- 问题反馈：仓库 Issues
- 官网首页：<https://linys-eternalmoment.github.io/floorwarp/>
