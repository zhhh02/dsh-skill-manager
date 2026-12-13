# 开发交接 · 2026-12-13

本阶段到调研和验收设计为止。先读 [题目](../EXAM.md)、[流程](../AGENTS.md) 和 [术语](../GLOSSARY.md)。初始化见 [#1](https://github.com/zhhh02/dsh-skill-manager/issues/1) 和 [PR #2](https://github.com/zhhh02/dsh-skill-manager/pull/2)。按 setup → ask-matt → grill-with-docs（grilling、domain-modeling），并行 research → to-spec → to-tickets 推进。用户确认默认标签、AGENTS.md、保护已有技能、测试边界和六项拆分。下列技术方案由 AI 根据实测提出。

## 接手顺序

先读 [规格 #4](https://github.com/zhhh02/dsh-skill-manager/issues/4)，从未阻塞的 [#5](https://github.com/zhhh02/dsh-skill-manager/issues/5) 开始。每项用新上下文执行 ask-matt → implement（tdd、code-review）→ pr。先读相应 SKILL.md，按公开行为逐个红绿测试。每项从最新 main 开分支，PR 写 Closes #任务号，记录真实测试、AI 工具与实际模型、人工判断。有跨任务变更先记 Issue。每次合并前核对干净安装产物，勿提交 .local、凭据、日志、用户 profile。

1. #5 先打通 GitHub 安装 → Web 设置独立页 → Host 空列表。这步优先消除打包和版本风险。（已完成并合并）
2. #6 搜索与简介。（实现与验证完成，待 PR 合并）
3. #7 安装、重复确认、离线受管列表与发现。（实现完成，待 PR 合并）
4. #8 更新与回滚，依赖 #7。（实现完成，待 PR 合并）
5. #9 卸载，依赖 #7。（实现完成，待 PR 合并）
6. #10 干净环境复验与演示。预留录制时间，视频建议 3–6 分钟，覆盖 EXAM.md 全流程。用户在收题后 24 小时内提交仓库及视频链接，收题时刻未核实。（待最终验收）

## 当前状态（2026-12-13）

- #5 已合并（PR #12）。
- #6 搜索与简介已实现并完成真实站点验证。
- #7–#9 共用事务引擎已实现：快照校验、安装/更新/卸载、本地修改保护、路径安全、取消零写入与切换失败回滚；43 项测试通过。真实安装 `find-skills` 后 DSH 0.2.2-rc.5 可发现并加载，卸载后不再发现。 UI 已按预览反馈压缩卡片、折叠长简介，并增加“搜索 / 本机技能”切换。
- 待办：创建并合并 #6–#9 PR，完成 #10 干净环境验收、README 与演示。

## 本机立即可用

Windows PowerShell 在仓库根执行。默认 Node 22.22.2 不满足 DSH 要求。以下仅影响当前进程，隔离 profile 不用于个人会话。

```powershell
$env:Path="$PWD\.local\runtime\node_modules\node-win-x64\bin;$PWD\.local\tools\node_modules\.bin;$PWD\.local\host\node_modules\.bin;$env:Path"
$env:DSH_HOME="$PWD\.local\lab-home"
$env:DSH_AGENTS_HOME="$PWD\.local\lab-agents"
$env:PNPM_HOME="$PWD\.local\pnpm"
$env:npm_config_store_dir="$PWD\.local\store"
$env:npm_config_cache="$PWD\.local\npm"
node -v
pnpm.cmd -v
dsh.cmd --version
dsh.cmd plugin --profile web list
```

实测 Node 24.24.0、pnpm 10.34.10、DSH 0.2.2-rc.5。首次 list 初始化 web 后因缺 pnpm 失败，加入项目内 pnpm 后成功。新机器可分别用 npm install --prefix 指向 .local/runtime、.local/tools、.local/host 安装 node-win-x64@24、pnpm@10、@deepseek-ai/dsh@latest。本机 Host 安装用了 --ignore-scripts，尚未启动完整 WebUI。如遇原生模块问题，先检查对应依赖。GitHub 偶有超时，可用 git -c http.lowSpeedLimit=1 -c http.lowSpeedTime=12 fetch 重试。

[官方入口](https://github.com/deepseek-ai/deepseek-harness) 默认 npm latest（要求 Node ≥24.9）。npm next 另有更新的公开 [0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.3.0-rc.1)，已核对 CLI 包，未实跑。开工复查 `npm.cmd view @deepseek-ai/dsh dist-tags` 与 `npm.cmd view skills version`。以默认安装版为必测，同时在独立 profile 验证最新公开预发布版，别无依据承诺兼容。

## DSH 接入要点

本机可直接查 `.local/host/node_modules/@deepseek-ai/` 里的 src、README.zh.md 和构建产物，避免重复克隆。以下参考 [发布指南](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/user/develop/basic/publish.zh.md)、[客户端构建说明](https://github.com/deepseek-ai/deepseek-harness/blob/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87/docs/cookbook/adding-a-settings-card.zh.md) 和 [Models 注册示例](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/client/ui-settings-models/src/client/index.ts#L136)。

- 建议单包 TypeScript + esbuild + React（复用宿主 React）+ node:test。根 package.json 声明 dsh.bundle.patch、dsh.client.platform 为 web，exports 包含 .、./client、./package.json。patch 用 insert 在 Host 层挂裸包名。建议包名带作者前缀防重名。若声明 engines.dsh，范围需明确覆盖实测 RC。
- 浏览器入口是 `window.__ModuleLoader__.load({id:包名,factory:require=>{…return module.exports}})` 包裹的 CJS。对照 dsh-client-ui-settings-web-search/lib/client.js 检查外部模块。用 ctx.slots.inject 等待 settings.section，再 register 唯一 id、label 和页面组件。参考 dsh-client-ui-settings-models/src/client/index.ts。先实测 Host 路由、鉴权和客户端请求方式，复用宿主通道，禁止另开无鉴权端口。
- 预构建并提交运行产物，明确 files，检查 npm pack --dry-run 和重建无差异。不要依赖消费者执行 prepare。首页命令为 `dsh plugin --profile web add github:zhhh02/dsh-skill-manager`；已在全新 DSH_HOME 验证 GitHub 安装、设置入口、空列表读请求与页面空状态（版本见 README「已验证」）。合并后仍需从 main 复验。
- [社区清单](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 中的模式可比较。[zhangzheng25](https://github.com/zhangzheng25/dsh-skills-manager) 的 manifest 和 Host patch 可借鉴，读取全局注册表无法证明所有权。[MichengAI](https://github.com/MichengAI/dsh-skills-manager) 的更新预览和回退思路有用，其 GitHub 下载与多目录管理超出题目。未复制这些项目的实现。

## 从快照到文件

见 [Skills.sh 实测与复核命令](skills-sh.md)。只用 https://www.skills.sh，禁止跟随重定向，禁止通过 CLI、git 或其他站点兜底。Host 校验完整来源标识并构造 URL，搜索返回后按可见项限并发读取快照，用 YAML 库取简介。限制响应体、超时、文件数和总大小。以纯文本展示，避免执行下载内容。检查更新绕开缓存。

[官方提供方](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/skill/skill-filesystem/src/index.ts) 的 user-dsh 根为 resolveDshHome() 下的 skills，默认 ~/.dsh/skills。只在该根内写。项目和自定义来源可遮蔽用户技能。支持顶层目录和扁平 .md，校验根 SKILL.md 中非空 description、合法调用标志和 name（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）。目标名来自校验后的 name，注意与线上 slug 的区别。检查同名平铺文件和其他目录声明的同名技能。

实测将在线 find-skills 的 SKILL.md 放入隔离根，直接调用 0.2.2-rc.5 的 FileSystemSkillProvider.list/get（关闭 watch，模拟最小 ctx、走 Node 文件读取）。普通目录和顶层 .tmp 都作为 user-dsh 被发现并加载，.manager/stage 下的副本未被发现。因此暂存和备份放在 skills/.manager/<随机事务目录>/ 内，.manager 自身不能有 SKILL.md。真实监听、会话刷新仍需验收。

- UI 只传标识和动作，Host 不接受任意路径或 URL。校验每段，拒绝绝对路径、点段、反斜线、盘符、设备名、尾点空格、大小写碰撞、文件与目录冲突。用 lstat 和真实路径边界检查根、父级和目标，拒绝符号链接、junction 和异常文件，变更前复核。不要仅用字符串前缀判断。
- 建议每个技能目录带保留名的插件清单，与内容一起切换，远端不得提供该文件。记录版本、来源、名称、按路径排序的文件长度与 SHA-256 摘要。清单也按不可信输入验证，不按其路径删除。文件增删改或清单异常时停止破坏性操作。
- 写操作串行。先在根内完成校验和暂存，确认绑定动作、来源与新旧摘要，提交前复核。旧目录改名到备份，再将新目录移入，失败恢复备份。两次 rename 中间有窗口，恢复失败保留备份并告知用户。卸载也先移离发现位置。不要宣称跨进程原子性。
- 自动化从公开操作验证真实临时文件树、取消零写入、目录外哨兵、链接、重复安装、只改附件、失效来源、更新失败回滚与卸载。在线冒烟单独跑。现场没有上游更新时用受控双快照测试展示更新成功，明确标注模拟，真实站点展示检查结果。
