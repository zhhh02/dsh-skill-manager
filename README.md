# DSH Skill Manager

在 DSH WebUI 设置中浏览、安装、更新和卸载 [Skills.sh](https://www.skills.sh/) 技能。

## 安装

```powershell
dsh plugin --profile web add github:zhhh02/dsh-skill-manager
```

安装后重启 `dsh web`，打开 **设置 → 技能管理**。插件从 GitHub 安装预构建产物，不会在安装时执行构建脚本。

> 当前版本提供独立设置入口、Skills.sh 搜索与简介、受管技能安装/更新/卸载、离线列表，以及安装、更新和卸载前确认。

打开 **设置 → 技能管理** 后，输入关键词即可搜索；结果展示名称、简介、来源、安装量和 Skills.sh 详情链接。 搜索结果默认折叠长简介，并可在“搜索 / 本机技能”之间切换。

## 已验证

2026-12-13 在 Windows PowerShell 下，以全新 `DSH_HOME` 从 GitHub 安装并重启 `dsh web` 验证：

- Node.js 24.24.0、pnpm 10.34.10、DSH 0.2.2-rc.5、Chrome 158.0.8127.108。
- 设置中出现独立的“技能管理”入口；`POST /api/skill-manager/rpc` 返回 `{"ok":true,"data":{"skills":[],"warnings":[]}}`。
- 页面显示“尚未安装受管技能”，客户端 bundle 正常加载，未观察到运行时异常。
- 搜索 `find-skills` 返回名称、简介、来源、安装量与详情链接；加载、空结果、无效关键词和快速连续搜索均按预期处理。非 Skills.sh 托管的两段式来源会被过滤并给出警告。
- 真实安装 `vercel-labs/skills/find-skills` 后，DSH 0.2.2-rc.5 的 `FileSystemSkillProvider` 从 `user-dsh` 发现并加载该技能；卸载后不再发现。
- 受管记录包含来源、安装时间、内容摘要和逐文件 SHA-256；列表离线可用，并标记本地修改。
- 安装/更新使用 `.manager/<事务>/stage` 暂存，旧目录先备份再切换；取消、下载失败和模拟切换失败均未改变旧文件。
- 路径安全测试覆盖绝对路径、盘符、反斜杠、父目录、保留设备名、大小写冲突、链接和目录外哨兵。
- UI 实测搜索卡片约 158px 高，长简介默认 3 行折叠，操作按钮位于卡片右上；“搜索 Skills.sh / 本机技能”两个标签可直接切换。

## 演示

3–6 分钟录屏脚本、启动命令和中文讲解见 [DEMO.md](DEMO.md)。演示使用隔离的 `DSH_HOME`，覆盖插件安装、搜索、安装技能、更新检查、卸载和自动化测试。

## 开发

需要 Node.js >= 24.9（DSH 的运行时要求）。

```powershell
npm install
npm run typecheck
npm run build
npm test
npm run check
```

`npm run check` 依次执行类型检查、构建和测试；`npm test` 只运行 Node 测试。测试覆盖搜索与快照解析、RPC 输入校验、安装/更新/卸载、重复与本地修改保护、路径穿越、链接、取消零写入、切换失败回滚和 npm 打包内容。

## 安全与边界

- 只读写 `$DSH_HOME/skills`（默认 `~/.dsh/skills`）。
- 只把带有本插件记录的技能视为受管技能；手工安装的同名技能不会被接管。
- 浏览器只发送动作名，Host 不接受任意路径或 URL。
- 受管记录中的来源标识和 Skills.sh 页面链接由 Host 校验；无效记录只产生警告。
- 所有写入、覆盖、更新和卸载都需要用户确认；确认请求绑定当前内容摘要与待写入快照摘要。
- 在线数据只来自 `https://www.skills.sh`，不跟随外站重定向；只展示 Skills.sh 托管的快照结果。

## 目录

```text
src/host/      Host 侧 RPC 路由、受管技能发现
src/client/    DSH Web 设置页 React 组件
src/shared/    双端共享的线协议
test/          Node 测试
scripts/       构建脚本
```

## 许可

未附加许可证文件；第三方 Matt Pocock Skills 副本不进入仓库。
