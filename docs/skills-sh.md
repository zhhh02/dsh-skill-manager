# Skills.sh 同站搜索与安装验证

2026-12-13，按 [Skills CLI v1.10.1](https://github.com/vercel-labs/skills/releases/tag/v1.10.1) 源码核对，匿名请求 `https://www.skills.sh` 即可搜索、读取简介、下载多文件快照和按内容检查更新。可承诺的范围是 Skills.sh 当前托管的快照。插件无须连接 GitHub，直接运行 [CLI 安装流程](https://github.com/vercel-labs/skills/blob/v1.10.1/src/sources/blob.ts) 则会查询 GitHub 文件树和原文，还可能回退到克隆仓库。

## 实测接口

- [搜索](https://www.skills.sh/api/search?q=find-skills&limit=2) 返回 200。首条 `skills[]` 的 `id` 为 `vercel-labs/skills/find-skills`，`source` 为 `vercel-labs/skills`，`skillId` 和 `name` 均为 `find-skills`，`installs` 当时为 4,790,397，无简介。按 [CLI 搜索实现](https://github.com/vercel-labs/skills/blob/v1.10.1/src/sources/search.ts) 使用 `id` 构造[页面](https://www.skills.sh/vercel-labs/skills/find-skills)，将其三个路径段分别校验、编码。
- [下载](https://www.skills.sh/api/download/vercel-labs/skills/find-skills) 直接返回 200 JSON，含 `hash` 与 `files[]`。各文件有相对路径 `path`、文本 `contents`。从根目录 `SKILL.md` 开头的 YAML 读取 `description`。两次下载该技能的哈希相同。[不存在的技能](https://www.skills.sh/api/download/vercel-labs/skills/no-such-dsh-probe-skill) 返回 404 和 `{"error":"not_found"}`。
- 这两条路径由 CLI 使用，未列入 [v1 API 文档](https://www.skills.sh/docs/api)。匿名调用文档中的 [v1 搜索](https://www.skills.sh/api/v1/skills/search?q=find-skills&limit=1) 和 [v1 详情](https://www.skills.sh/api/v1/skills/vercel-labs/skills/find-skills) 均返回 401，要求 Vercel OIDC。未找到有文档支持的匿名单文件或独立哈希接口。

## 快照与更新边界

除单文件 find-skills 外，实测 [pdf](https://www.skills.sh/api/download/anthropics/skills/pdf) 12 个文件，含 Python 脚本，[vercel-react-best-practices](https://www.skills.sh/api/download/vercel-labs/agent-skills/vercel-react-best-practices) 76 个，[skill-creator](https://www.skills.sh/api/download/anthropics/skills/skill-creator) 18 个，[pptx](https://www.skills.sh/api/download/anthropics/skills/pptx) 58 个，[canvas-design](https://www.skills.sh/api/download/anthropics/skills/canvas-design) 29 个。最后一项的说明引用了 `canvas-fonts/`，但快照里该目录只有授权文本。快照没有可执行权限字段。不能保证包含上游所有二进制资源、文件权限或最新提交。

六个响应的 `hash` 都可由原顺序逐项拼接 `path + NUL + contents + NUL` 后做 SHA-256 重现。这是实测规律，服务端没有给出稳定性保证。[CLI 本地计算](https://github.com/vercel-labs/skills/blob/v1.10.1/src/skills/hash.ts) 会排序并计入文件字节长度，六例均与服务端值不同。建议保存安装时所有实际写入文件的确定性内容摘要，重新下载同一 `id` 并按同一算法比较，变化时请用户确认。单独检查本地修改。下载或校验失败时保留旧版，禁止跟随外站重定向，禁止回退到其他来源。

## 复核命令

PowerShell 下运行，需 curl 和 Node.js。只打印状态、字段、文件数与哈希校验结果。

```powershell
$site = 'https://www.skills.sh'
(curl.exe -fsS "$site/api/search?q=find-skills&limit=2" | ConvertFrom-Json).skills
foreach ($route in 'api/v1/skills/search?q=find-skills&limit=1','api/v1/skills/vercel-labs/skills/find-skills','api/download/vercel-labs/skills/no-such-dsh-probe-skill') {
  curl.exe -sS -o NUL -w "%{http_code} %{url_effective}\n" "$site/$route"
}
foreach ($id in 'vercel-labs/skills/find-skills','anthropics/skills/pdf','vercel-labs/agent-skills/vercel-react-best-practices','anthropics/skills/skill-creator','anthropics/skills/pptx','anthropics/skills/canvas-design') {
  node -e "const url=process.argv[1], h=require('node:crypto').createHash('sha256'); const r=JSON.parse(require('node:child_process').execFileSync('curl.exe',['-fsS',url],{maxBuffer:8*1024*1024})); for(const f of r.files) h.update(f.path+'\0'+f.contents+'\0'); console.log(url,r.files.length,h.digest('hex')===r.hash)" "$site/api/download/$id"
}
```
