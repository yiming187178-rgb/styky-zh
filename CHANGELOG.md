# Changelog

## 0.2.1-zh (毛玻璃与布局重塑)

在简体中文汉化与 Pro 默认解锁基础上，全面升级窗口物理毛玻璃质感与当代极简布局。

### 优化与新增

- **Windows 11 原生 DWM 圆角蒙版**：在 `src-tauri/src/window.rs` 中启用 `DWMWCP_ROUND`，使系统 Acrylic 模糊区域与窗口轮廓严丝合缝，消除边角溢色与锯齿。
- **五层光学物理毛玻璃**：升级主面板与快速添加浮窗的玻璃材质，叠加更通透的冷调/烟熏底色、顶光漫反射、斜向高光、微细酸蚀磨砂颗粒噪点层及四周折射高光描边；完整兼容浅/深色模式与 Pro 主题调色、透明度滑块和便签纸皮肤。
- **当代极简布局重构**：
  - 顶栏新增日期与星期印记、带微光状态点的悬浮玻璃胶囊与两端渐隐细线。
  - 列表项悬停与展开态采用浮雕玻璃微卡片，逾期状态使用柔和发光竖条标记，分组间加入克制的渐隐分隔线。
  - 统一 `14px` / `12px` / 胶囊圆角体系，优化空状态（「此刻清静」）与交互微光反馈。
- **全界面简体中文汉化与 Pro 解锁**：完成主面板、快速添加、设置页、托盘菜单与安装向导汉化；非测试构建默认解锁 Pro 能力；新增 GitHub Actions 自动构建 Windows 安装包与便携版工作流。

## 0.2.1

Fixes the reminders list staying empty for up to a minute after Windows starts.

### Fixed

- After a cold start the widget could appear before its data was ready, so the list stayed empty until the next refresh. The
  data is now ready before any window loads, and an early failed load retries within a fraction of a second.
- Launch at login no longer blocks the app while it is checked on the Store package.

## 0.2.0

Adds a command line and an MCP server so scripts and AI agents can add reminders that appear on your desktop.

### Added

- **`styky` command line.** `styky add`, `ls`, `get`, `done`, `snooze`, `edit` and `rm` talk to the running app. `add` uses the same
  grammar as `Ctrl+Alt+N` (`styky add "Deploy api fri 5pm #infra !!"`). The installer puts `styky` on your PATH. If Styky is not running
  the command says so and exits with code 2.
- **MCP server.** `styky mcp` is a stdio Model Context Protocol server with seven tools: `styky_add`, `styky_list`, `styky_get`,
  `styky_complete`, `styky_snooze`, `styky_update` and `styky_delete`. Settings → Connect AI shows copy-ready setup for Claude Code,
  Claude Desktop, Cursor and VS Code.
- **Local API.** The CLI and the MCP server reach the app over a Windows named pipe that only your Windows user can open. The app
  stays the only writer of the database. No port is opened.
- **Critical priority** (`!!!` in quick add, or Critical in the editor), alongside Low, Normal and Urgent.
- **About** in Settings now states what Styky sends over the network.

### Changed

- Notifications are shown off the scheduler loop with a timeout, so one stuck toast cannot delay the next reminder.
- The editor shows all four priorities.
- The release build now publishes `Styky_x64-setup.exe`, a fixed-name copy of the installer, next to the versioned one.

### Notes

- The Microsoft Store package does not include the command line or the MCP server yet. Use the GitHub installer for those.
- Styky still sends nothing except update checks. See [docs/PRIVACY.md](docs/PRIVACY.md).

## 0.1.0

First public release: the desktop reminder panel, `Ctrl+Alt+N` quick add with natural-language dates, native toasts with Done and
Snooze, tags, links, branch chips, Markdown notes, repeats, JSON export and import, and signed automatic updates.
