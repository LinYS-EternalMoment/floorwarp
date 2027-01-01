# FloorWarp 使用指南

FloorWarp 是基于 Scratch 3.0 的桌面积木编辑器：保留 Scratch 积木与作品格式（`.sb3`），把界面和工作流按 Godot / TurboWarp / VS Code 三种习惯重做，并加入 3D 视口、3D 积木、代码转换器和 AI 编程助手 Sonar。

## 目录

- [快速上手与三种界面模式](interface-modes.md)
- [Sonar AI 编程助手](sonar.md)
- [Ztodo 代码转换器](ztodo.md)
- [dofloor 与 GFL 文本语言](dofloor-gfl.md)
- [扩展库](extensions.md)
- [安装、热更新与快捷方式](hot-update.md)
- [常见问题与排错](faq.md)

## 版本 1.1.0 重点

- **Sonar 更稳更快**：单次请求最多等 45 秒自动停止、可随时点「停止」、显示思考计时；上次没回复完的消息会提示「重新发送」；附带项目代码默认只取前 5000 字，回复更快。
- **三套界面模式**：Godot / TurboWarp / VS Code 外壳都带 Sonar 页签，打开页签自动隐藏悬浮球，切回其他页签恢复。
- **首次使用 Sonar 强制引导**：未填 API 密钥时只显示配置表单，不会带着空配置发请求。
- **关闭确认**：项目有未保存改动时点关闭会弹「取消 / 不保存并关闭」，不再出现关不掉或直接丢失改动。
- **检查器增强**：2D 角色外观、图层、特效；舞台背景与停止控制；3D 角色材质与变换重置。

## 系统要求

- Windows 10 / 11（64 位）
- 一个 OpenAI 兼容的 AI 接口（仅 Sonar 需要，密钥只保存在本机）
