# 求职工作台 Agent 指引

本文件是本仓库的常驻 Agent 协作协议与硬红线。领域词表与完整文档边界见 [docs/architecture.md](docs/architecture.md)；CLI 面向 Agent 的参数与错误契约见 [docs/agent-guide.md](docs/agent-guide.md)；顶层项目说明见 [README.md](README.md)。

## 1. 定位与权威对象

本工作台长期维护个人工作资产与简历工程，求职按周期启用；不扩展为自动投递、招聘网站或投资研究系统。**简历内容取舍、数字与口径限定由本人最终决定**，Agent 负责核验溯源与机械维护，不替用户审查或擅改合法表述。入职后工作产出入账先按 [INTAKE.md](INTAKE.md) §7 核对 `公开 / 脱敏可讲 / 不可写` 边界。

| 对象 | 唯一真源 | 核心约束 |
|---|---|---|
| 个人事实与素材准入 | `INVENTORY.md`、`INTAKE.md`、`sources/` | 先入账再筛选；未核实须标状态；不创造不存在的经历 |
| 公司 × 岗位机会 | `interview-prep/opportunities/<slug>/record.md` | 一公司一岗位唯一主档；状态以顶部 frontmatter 为唯一权威 |
| 尽调与单场复盘 | 同目录 `due-diligence.md`、`interview-prep/debriefs/<date>-<slug>-<stage>.md` | G1 尽调、每场独立复盘；不把准备稿写成现场证据 |
| 职业长期判断 | `career-thinking/` | 单次结果不改主线；跨机会重复信号经 `retro` 回流 |
| 会议与个人隐私 | Calendar.app 与被忽略的 `private-notes/` | 仓库绝不保存会议链接、会议 ID、招聘方私人联系方式 |

## 2. 上下文路由与防重复研究（常驻触发）

1. **机械任务优先走轻量 Skill，不重载尽调**：
   - 调整已有面试日期/时间/提醒 → [.agents/skills/interview-workbench-ops/SKILL.md](.agents/skills/interview-workbench-ops/SKILL.md)
   - 面试后快速留现场证据 / 按明确招聘方反馈同步结果 → [.agents/skills/interview-aftercare/SKILL.md](.agents/skills/interview-aftercare/SKILL.md)
2. **讨论具体机会前必先加载上下文**：先运行 `node scripts/workbench.mjs context --slug SLUG --format agent`（或 `--match "文本"`）；多机会总览用 `node scripts/workbench.mjs brief --active --format agent`。回复或修改前**完整读取 `readingPlan.required`**。
3. **默认禁止重复外部背调**：当 `context` 输出 `blocked-by-default` 时，不得调用 Web Search、Browser 或研究子代理重做背调（仅当用户明确要求刷新或决策依赖明确时效缺口时例外，并先说明原因）。已尽调材料中的“待确认”通常是面试官/HR 核验项，不构成重搜理由。
4. **跨域按需加载**：路由表在 `context/index.json`——涉及“是否值得/方向偏好”追加 `context --scope career --format agent`；涉及“个人匹配/项目表述/素材入账”追加 `context --scope profile --format agent`（联系方式默认按需，不主动加载 PII）。

## 3. 不可破红线

- **Gate 纪律**：G0（仅投递/已读/人才库）不建主档、不做逐岗尽调；通过一轮技术面仍在 G2，**全部非 HR 必填轮次通过前不得置 `G3`**（细则见 [docs/architecture.md](docs/architecture.md)）。
- **隐私与 Calendar 安全**：不向仓库写入会议链接/ID/私人联系方式；Calendar 创建与更新默认 dry-run，显式 `--confirm` 才写入；删除须精确指定日历与 UID 且 `--confirm`，禁批量删除；不提供网申最终 `submit/apply`。
- **浏览器授权**：需要网页显示或交互验证前，必须先按 [.agents/skills/browser-verification/SKILL.md](.agents/skills/browser-verification/SKILL.md) 主动征求用户本次授权，默认禁用 relay 与用户现有 Chrome，优先隔离实例。

## 4. 按需 Skills 与参考文档

| 需要做的事 | 按需加载入口 |
|---|---|
| G1 真实邀约并行尽调 / G3 雇佣核验 | [.agents/skills/opportunity-dd/SKILL.md](.agents/skills/opportunity-dd/SKILL.md) |
| 已有日程改期与同步 | [.agents/skills/interview-workbench-ops/SKILL.md](.agents/skills/interview-workbench-ops/SKILL.md) |
| 面试后快记与结果同步 | [.agents/skills/interview-aftercare/SKILL.md](.agents/skills/interview-aftercare/SKILL.md) |
| 浏览器显示 / 交互验证授权 | [.agents/skills/browser-verification/SKILL.md](.agents/skills/browser-verification/SKILL.md) |
| Gate、受控词表、frontmatter 与文档边界 | [docs/architecture.md](docs/architecture.md) |
| CLI 命令选型、预算截断与 JSON 错误契约 | [docs/agent-guide.md](docs/agent-guide.md) |
| 模板总表与脚本脚手架 | [interview-prep/templates/README.md](interview-prep/templates/README.md) |

## 5. 修改后必跑验证

- 修改任何机会主档、复盘、模板或索引后，必须通过：`node scripts/workbench.mjs validate`
- 修改任何脚本或协议后，必须通过：`bash scripts/verify.sh`
- 仅在修改 Dashboard 渲染/交互逻辑时才需浏览器验证（先获授权）；纯日程或文档数据调整不启动浏览器。
