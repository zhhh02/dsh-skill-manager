# DSH Skill Manager

先读 EXAM.md。已在本仓库执行 setup-matt-pocock-skills，后续从 ask-matt 开始。
技能按提示词运行，若客户端未列出技能，直接读 `.agents/skills/<name>/SKILL.md` 和引用文件并执行。
本地安装来自 [mattpocock/skills](https://github.com/mattpocock/skills/tree/8497ce434abe59d36dc159ef47d46b4f84912c4f/skills)，不提交第三方副本。
新克隆可从该版本将 skills/engineering 下的子目录和 skills/productivity 下的 grilling、grill-me、handoff、writing-for-agents、to-questionnaire 复制至 .agents/skills/。

每项功能先有 Issue，基于最新 main 开分支，走关联 PR。写清实际测试结果、AI 工具和模型、真实人工判断。区分 AI 建议与用户决定，无新增人工判断就直说。不要上传凭据、个人配置和实验数据。

## Agent skills

### Issue tracker

用 gh 管理 GitHub Issues，见 docs/agents/issue-tracker.md。

### Triage labels

使用五类分流标签，见 docs/agents/triage-labels.md。

### Domain docs

插件采用单一上下文，见 docs/agents/domain.md。
