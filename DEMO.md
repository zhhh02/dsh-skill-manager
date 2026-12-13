# DSH Skill Manager 录屏演示指南

目标时长：3–6 分钟。演示使用仓库内 `.local` 隔离环境，不读写个人 `~/.dsh`，也不会展示 GitHub Token、DSH Web Token 或任何 API Key。

演示顺序：安装插件 → 打开设置入口 → 搜索 Skills.sh → 安装技能并确认 DSH 可发现 → 检查更新 → 卸载 → 运行自动化测试。

## 0. 录屏前准备（不录）

### 0.1 打开 PowerShell 并进入仓库

```powershell
cd D:\Codex\dsh-skill-manager
```

### 0.2 设置隔离环境和本地工具链

```powershell
$env:Path="$PWD\.local\runtime\node_modules\node-win-x64\bin;$PWD\.local\tools\node_modules\.bin;$PWD\.local\host\node_modules\.bin;$env:Path"
$env:DSH_AGENTS_HOME="$PWD\.local\demo-agents"
$env:PNPM_HOME="$PWD\.local\pnpm"
$env:npm_config_store_dir="$PWD\.local\store"
$env:npm_config_cache="$PWD\.local\npm"
$env:HTTP_PROXY="http://127.0.0.1:7891"
$env:HTTPS_PROXY="http://127.0.0.1:7891"
```

代理只用于本机演示会话，不会写入全局配置；如果 Clash Verge 没开，先启动 7891 端口。

### 0.3 预热 GitHub 安装包（不录）

这一步只是把依赖放进本地 pnpm store，让正式录制时的安装命令 1–2 秒完成。预热目录和正式演示目录分开。

```powershell
$env:DSH_HOME="$PWD\.local\demo-warm"
if (Test-Path $env:DSH_HOME) { Remove-Item -LiteralPath $env:DSH_HOME -Recurse -Force }
dsh.cmd plugin --profile web add github:zhhh02/dsh-skill-manager
```

### 0.4 准备干净的演示目录

```powershell
$env:DSH_HOME="$PWD\.local\demo-home"
if (Test-Path $env:DSH_HOME) { Remove-Item -LiteralPath $env:DSH_HOME -Recurse -Force }
if (Test-Path $env:DSH_AGENTS_HOME) { Remove-Item -LiteralPath $env:DSH_AGENTS_HOME -Recurse -Force }
```

### 0.5 录屏窗口建议

- 浏览器窗口约 1400×900，缩放 100%。
- 终端和浏览器并排，终端字号调大到观众能看清命令。
- 提前关闭聊天、邮箱、密码管理器和包含个人信息的标签页。
- 只使用 `.local\demo-home`，不要打开 `~/.dsh`、`.env`、`.local\*.log` 或凭据文件。

## 1. 录制开始：安装插件（约 0:00–0:30）

在终端执行：

```powershell
dsh.cmd plugin --profile web add github:zhhh02/dsh-skill-manager
```

预期结果：

```text
+ dsh-skill-manager github:zhhh02/dsh-skill-manager
Done in ...
```

再执行：

```powershell
dsh.cmd plugin --profile web list
```

预期看到 `dsh-skill-manager` 已安装。

讲解词：

> 这是 DSH Skill Manager。它按 README 的一条命令从 GitHub 安装，安装的是预构建产物，不会在安装时执行构建脚本。插件没有修改 DSH 源码，只在设置页增加一个独立入口。

## 2. 启动演示环境（约 0:30–1:00）

在终端执行。输出会写入日志，终端不会打印带 Token 的 URL：

```powershell
$node = Join-Path $PWD '.local\runtime\node_modules\node-win-x64\bin\node.exe'
$p = Start-Process -FilePath $node `
  -ArgumentList @('.local/host/node_modules/@deepseek-ai/dsh/lib/bin.js','web','--port','58215','--no-open') `
  -WorkingDirectory $PWD `
  -RedirectStandardOutput (Join-Path $PWD '.local\demo-web.out.log') `
  -RedirectStandardError (Join-Path $PWD '.local\demo-web.err.log') `
  -WindowStyle Hidden -PassThru
$p.Id | Set-Content (Join-Path $PWD '.local\demo-web.pid')
Start-Sleep -Seconds 5
$url = (Select-String -Path (Join-Path $PWD '.local\demo-web.out.log') -Pattern 'http://\S+').Matches.Value
Start-Process $url
```

浏览器打开后，立刻按 `Ctrl+L`，输入下面的无 Token 地址并回车：

```text
http://127.0.0.1:58215/
```

确认页面仍正常后再开始录屏。若页面要求重新认证，使用刚打开的带 Token 地址，但录制时把地址栏裁掉或模糊处理。

讲解词：

> 演示环境使用隔离的 DSH_HOME 和独立端口，不会影响我个人的 DSH 配置。Web Token 只用于首次打开页面，录制时地址栏只保留无 Token 的本地地址。

## 3. 打开技能管理入口（约 1:00–1:20）

操作顺序：

1. 点击左下角账户菜单。
2. 点击 **设置**。
3. 在左侧点击 **技能管理**。

预期结果：

- 设置中出现独立的“技能管理”入口。
- 页面顶部有“搜索 Skills.sh / 本机技能”两个标签。
- 本机技能列表显示“尚未安装受管技能”。

讲解词：

> 插件在 DSH 设置里提供独立入口。搜索和本机技能分成两个标签，切换时不会把搜索结果和本机列表混在一起。本机列表来自 Host 的离线记录，不需要网络。

## 4. 搜索 Skills.sh（约 1:20–2:00）

操作顺序：

1. 停留在 **搜索 Skills.sh** 标签。
2. 在搜索框输入 `find-skills`。
3. 点击 **搜索**。

预期结果：

- 显示“找到 9 个技能”或相近数量。
- `find-skills` 卡片显示名称、简介、来源 `vercel-labs/skills`、安装量约 4,790,397，以及“打开 Skills.sh 页面”链接。
- 长简介默认折叠为 3 行，卡片底部有“展开”；点击“展开”可看全文，再点“收起”恢复。
- 操作按钮在卡片右上角，不会把整张卡片撑高。

讲解词：

> 搜索固定走 Skills.sh，只展示 Skills.sh 托管的结果。长简介默认折叠三行，避免一条结果占满整个页面；需要时展开即可。安装按钮放在右上角，浏览密度更高。

## 5. 安装技能并确认 DSH 可发现（约 2:00–2:50）

操作顺序：

1. 在 `find-skills` 卡片右上角点击 **安装**。
2. 等待成功提示，页面会自动切到 **本机技能**。

预期结果：

- 出现“已安装 find-skills”。
- 本机技能卡片显示来源、安装量、安装时间，以及 **检查更新 / 卸载** 按钮。

在终端执行，展示技能落在 DSH 的 user skill 根目录：

```powershell
Get-ChildItem "$env:DSH_HOME\skills\find-skills" | Select-Object Name
Get-Content "$env:DSH_HOME\skills\find-skills\SKILL.md" -TotalCount 6
```

预期看到目录文件和 `SKILL.md` 开头的 `name: find-skills`、`description: ...`。

可选：展示插件记录：

```powershell
Get-Content "$env:DSH_HOME\skills\find-skills\.dsh-skill-manager.json" -TotalCount 20
```

预期看到 `sourceId`、`contentHash` 和逐文件记录。

讲解词：

> 安装只写 DSH 的 user skill 根目录。插件会记录来源、内容摘要和逐文件 SHA-256，DSH 的 FileSystemSkillProvider 会从这个目录发现技能。这里能看到安装后的 SKILL.md，说明技能已经进入 DSH 的发现范围。

## 6. 检查更新（约 2:50–3:30）

操作顺序：

1. 在本机技能卡片点击 **检查更新**。
2. 如果显示“发现新版本”，点击 **更新**，再点 **确认**。
3. 如果显示“已是最新”，直接进入下一步。

预期结果：

- 无更新时显示“find-skills 已是最新”。
- 有更新时先出现确认框，确认后显示“已更新 find-skills”。

讲解词：

> 检查更新是只读操作，不会先写文件。如果有新快照，确认请求会绑定当前内容摘要和新快照摘要，避免确认期间内容变化。当前上游没有新版本时显示已是最新；更新成功和失败回滚路径由自动化测试覆盖。

## 7. 卸载技能（约 3:30–4:10）

操作顺序：

1. 在本机技能卡片点击 **卸载**。
2. 确认框出现后点击 **确认**。

预期结果：

- 出现“已卸载 find-skills”。
- 本机列表回到“尚未安装受管技能”。

讲解词：

> 卸载前同样需要确认。插件只删除带本插件记录、且没有被本地修改的技能；手工安装的同名技能不会被接管。删除时先把目录移出发现位置，失败会尝试恢复。

## 8. 展示自动化测试（约 4:10–5:20）

在终端执行：

```powershell
npm.cmd run check
```

预期结果：

- 类型检查通过。
- 构建输出 `lib/index.js`、`lib/client.js` 和类型声明。
- 测试最后显示 `43/43` 通过。

如果时间紧张，可只运行：

```powershell
npm.cmd test
```

讲解词：

> 测试覆盖搜索和快照解析、安装、更新、卸载、重复安装、本地修改保护、路径穿越、链接、取消零写入、切换失败回滚和 npm 打包内容。构建和类型检查也包含在 `npm run check` 里。

## 9. 收尾（约 5:20–5:50）

回到浏览器，展示 README 首页的安装命令和 `DEMO.md`。

讲解词：

> README 首页提供可直接复制的安装命令，以及构建、类型检查和测试命令。完整的录屏步骤和中文讲解在 DEMO.md。这个插件只写 DSH 技能目录，在线数据只来自 skills.sh，所有覆盖、更新和卸载都需要确认。

## 10. 敏感信息检查

录制前和上传前逐项确认：

- 终端没有打印 `http://127.0.0.1:58215/?token=...`；启动输出已重定向到 `.local\demo-web.out.log`。
- 浏览器地址栏只显示 `http://127.0.0.1:58215/`，或已裁掉/模糊 Token。
- 没有打开 `.env`、`.local` 下的凭据、日志、Chrome profile 或 `gh auth` 输出。
- 没有登录个人 DeepSeek 账号；使用匿名/本地状态即可。
- 没有展示 GitHub Token、API Key、Cookie、个人路径或聊天内容。
- 只展示公开的 Skills.sh 搜索结果和隔离的 `demo-home`。

## 11. 停止演示环境

录屏结束后：

```powershell
$pidFile = Join-Path $PWD '.local\demo-web.pid'
if (Test-Path $pidFile) { Stop-Process -Id (Get-Content $pidFile) -Force -ErrorAction SilentlyContinue }
```

如需清理演示数据：

```powershell
Remove-Item -LiteralPath "$PWD\.local\demo-home" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath "$PWD\.local\demo-agents" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath "$PWD\.local\demo-warm" -Recurse -Force -ErrorAction SilentlyContinue
```

## 12. 时间不够时的删减顺序

优先保留：安装插件 → 搜索 → 安装并展示 SKILL.md → 检查更新 → 卸载 → `npm test`。

可以删减：展开/收起简介、插件记录文件、`npm run check` 的完整构建输出（改为只展示最后 43/43）。
