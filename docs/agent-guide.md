# Agent Guide · CLI & Error Contracts

本指南面向在工作台中协作的 Coding Agent，说明命令选择、上下文预算控制、结构化错误恢复与验证要求。领域规则与受控词表见 [docs/architecture.md](architecture.md)。

## 1. 按场景选命令

| 场景 | 推荐命令 | 说明 |
|---|---|---|
| 快速了解当前活跃机会、近期日程与待处理缺陷 | `node scripts/workbench.mjs brief --active --format agent` | 一条命令聚合活跃工作集、Offer、近期日程、阻断缺陷与必读路径 |
| 讨论单个公司/岗位前加载上下文 | `node scripts/workbench.mjs context --slug SLUG --format agent` | 紧凑 Markdown 必读清单；裸调不加 `--format` 仍返回向后兼容 JSON |
| 评估岗位是否值得 / 核对个人经历边界 | `node scripts/workbench.mjs context --scope career --format agent` / `--scope profile --format agent` | 按需加载，不相关域不读 |
| 只看活跃推进或指定招聘周期的机会 | `node scripts/workbench.mjs list --active` / `audit --active` / `list --cycle 2027-spring` | 避免已关闭历史机会刷屏；`audit` 的仓库索引检查仍基于全量目录，不误报 |
| 调整已有面试日期/时间/提醒 | 见 [.agents/skills/interview-workbench-ops/SKILL.md](../.agents/skills/interview-workbench-ops/SKILL.md) | 机械维护轻量路径，不重载尽调 |
| 面试刚结束快速留痕 / 收到明确反馈同步 | 见 [.agents/skills/interview-aftercare/SKILL.md](../.agents/skills/interview-aftercare/SKILL.md) | `new-debrief --quick` 与 `record-outcome --sync` |
| 收到真实邀约开展 G1 尽调 | 见 [.agents/skills/opportunity-dd/SKILL.md](../.agents/skills/opportunity-dd/SKILL.md) | 实体消歧 + 证据面并行调研合同 |
| 周期结束盘点未收尾事项 | `node scripts/workbench.mjs retro --cycle YYYY-autumn` | 只读聚合；处理完再跑 `new-retro` |

## 2. 输出格式与上下文预算

只读查询命令（`brief`、`context`、`list`、`audit`、`queue`）支持统一格式参数：

- `--format summary`：终端人读输出（`list`/`audit`/`queue`/`brief` 默认）；
- `--format agent`：面向 LLM 上下文窗口的紧凑 Markdown，省略冗余嵌套字段，直接给出必读路径与动作提示；
- `--format json`（兼容旧 `--json`）：完整机器结构化输出（`context` 无 `--format` 时保持默认 JSON 向后兼容）。不能同时传冲突的 `--json` 与 `--format summary|agent`。
- `--max-bytes N`：仅对 `--format agent` / `--format summary` 生效，按 UTF-8 字符边界安全截断（不会把中文多字节字符截成乱码），截断时保留必读路径与禁联网等硬约束并在尾部显式标注省略提示；**不截断 JSON**。

## 3. 错误契约与自愈恢复

- **显式 `--format json` 下的操作错误**：向 `stderr` 输出**单条 JSON 对象**，`stdout` 保持为空：
  ```json
  {
    "ok": false,
    "error_code": "opportunity_not_found",
    "error": "找不到机会主档: ...",
    "suggestions": ["example-infra"]
  }
  ```
- **退出码合同**：
  - `0`：成功；
  - `2`：`audit --strict` 正常执行且发现审计缺陷（`stdout` 输出完整审计报告，保留既有合同）；
  - `64`（`EX_USAGE`）：参数错误、未知选项、无效词表、目标机会不存在或匹配歧义（附 `suggestions` 近似 slug 供 Agent 直接自愈）；
  - `1`：文件系统、解析或外部执行等运行时错误。
- **既有调用向后兼容**：未使用 `--format json` 的旧命令与既有 `--json` 行为不破坏原有输出通道与测试断言。

## 4. 安全与修改后验证

- 会议链接、会议 ID、招聘方私人联系方式只放被忽略的 `private-notes/` 或 Calendar.app，绝不写入受版本控制的文档。
- Calendar 创建/更新默认 dry-run；必须显式 `--confirm` 才写入；删除须指定日历与 UID 且 `--confirm`。
- 任何机会或复盘文档修改后必须运行 `node scripts/workbench.mjs validate`；任何脚本或模板修改后必须运行 `bash scripts/verify.sh`。
- 需要打开 Dashboard HTML 或网页交互验证前，按 [.agents/skills/browser-verification/SKILL.md](../.agents/skills/browser-verification/SKILL.md) 先征求用户授权并使用隔离实例。
