# GitHub Issues

使用 gh。首次写入前用 `gh repo view --json nameWithOwner` 确认目标是 zhhh02/dsh-skill-manager。

- 发布规格或任务用 `gh issue create --title "..." --body-file <UTF-8文件>`，需要时加 `--parent N` 和 `--blocked-by N,M`。使用原生子任务和依赖，若不可用就在正文写 Part of #N 和 Blocked by #M。
- 读取用 `gh issue view N --json number,title,body,labels,comments,blockedBy`，只计 OPEN 阻塞项。列表用 `gh issue list --state open`。
- 决策用 `gh issue comment N --body-file <文件>`。标签用 `gh issue edit N --add-label ...` 或 `--remove-label`。
- PR 正文用 Closes #N 关联已完成的任务。手动关闭时写明理由。

**PRs as a request surface: no.**
