# Styky 简体中文版（物理毛玻璃增强版）

常驻 Windows 11 桌面的极简毛玻璃待办提醒组件（基于 smallhingelabs/styky v0.2.1）。按 Win+D 显示桌面时依然稳稳浮于壁纸之上，支持自然语言快速录入、原生系统通知、五层光学毛玻璃质感与默认解锁的 Pro 主题定制，数据完全本地存储、无遥测。

## 本分支更新亮点

- **全界面简体中文汉化**：覆盖主面板、快速添加浮窗、设置页、系统托盘菜单、通知交互与安装向导。
- **真实物理毛玻璃质感**：
  - Windows 11 原生 DWM 圆角蒙版（DWMWCP_ROUND），使 Acrylic 模糊与窗口轮廓无缝贴合，消除边角锯齿与溢色。
  - 五层光学磨砂叠层：通透冷调/烟熏基底 + 顶光漫反射 + 斜向高光 + 微细酸蚀磨砂颗粒 + 四周折射高光描边。
  - 完整适配浅色/深色模式与 Pro 自定义底色、透明度滑块及便签纸皮肤。
- **当代极简艺术化布局**：
  - 杂志感顶栏：日期与星期印记、带微光状态点的悬浮玻璃胶囊与两端渐隐细线。
  - 悬浮玻璃微卡片：悬停与展开态呈现浮雕高光卡片，逾期事项采用柔和发光竖条标识。
- **非测试构建默认解锁 Pro**：支持持续闹钟提醒、提前预警、自定义高级重复规则及全套外观主题定制。

## 常用快捷键

- Ctrl+Alt+N（全局）：呼出 / 隐藏快速添加悬浮窗
- 上/下方向键：切换选中条目
- Enter：展开 / 收起详情（支持 Markdown 与任务清单勾选）
- E：编辑条目 | Space：完成 / 恢复 | S：稍后提醒 | Delete：删除（5 秒内可撤销）
- Ctrl+N：在主面板新建提醒 | Ctrl+Enter / Esc：保存 / 取消编辑

## 安装与数据

- 安装版（*-setup.exe）与便携版（Styky-zh-CN-Windows-x64-portable.zip）均可在 GitHub Releases 下载。
- 数据仅存储于本地 %APPDATA%\com.styky.app\styky.db（SQLite），支持 JSON 导出与导入。

## 开源协议

基于 smallhingelabs/styky，遵循 MIT 开源协议。

- No telemetry. Styky only goes online to check for updates and to activate or remove a Pro key when you click the button.
