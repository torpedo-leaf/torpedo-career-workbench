# Architecture & Data Contracts

本文件承载求职工作台的静态领域契约：Gate 时序、受控词表、frontmatter 合同、文档边界与脚本模块职责。日常路由与不可破红线见 [AGENTS.md](../AGENTS.md)；CLI 面向 Agent 的用法见 [docs/agent-guide.md](agent-guide.md)。

## 1. 机会 Gate 与正确时序

```text
G0 投递（仓库外跟踪）
  → G1 真实人工邀约：建立 record.md，立即启动公司 / JD 尽调与岗位建模
  → G2 日期、时间、形式确认：Calendar + quick-brief / question-script（覆盖全部技术面与后续轮）
  → 单场 debrief（每一轮独立一份）
  → G3 全部非 HR 必填轮次通过：HR 谈薪 / Offer 雇佣核验
  → G4 关闭
```

- **G0**：自动回执、简历被查看和进入人才库不算人工邀约；无真实邀约不建主档、不做逐岗尽调。
- **G1**：收到真实人工邀约立即开始，不等待定档；判断“是否值得投入面试、岗位可能是什么”，不是 Offer 决定。详细并行调研与子代理合同见 [.agents/skills/opportunity-dd/SKILL.md](../.agents/skills/opportunity-dd/SKILL.md)。
- **G2**：覆盖整段面试执行期（技术面各轮与后续轮到 HR 之前）。**通过一轮不等于进入 G3**。
- **G3**：进入条件为 `interview-process` 中所有非 `hr` 必填轮次已有明确「通过」结果。`audit` 对提前置位报 `gate-g3-premature`，不得改写措辞绕过。G3 在 G1 模型上追加合同主体、薪资结构、发薪、社保公积金、headcount、转正/试用、导师、权限、强度与稳定性核验。
- **G4**：记录结果、已知/未知原因与可复用反馈。单次结果不直接改写职业方向；至少两个机会出现的重复信号才经周期复盘回流 `career-thinking/`。
- **周期收尾**：先运行 `node scripts/workbench.mjs retro --cycle YYYY-autumn` 清理收尾清单，再用 `new-retro --cycle` 生成 `career-thinking/retros/<cycle>.md`。

## 2. 受控词表与元数据合同

状态与标识字段以 `record.md` / `debrief.md` 顶部 frontmatter 为唯一权威；正文仅作人读叙事。状态流转统一通过 CLI 命令，不手改 frontmatter。

| 对象 | 必填 / 受控字段 | 合法值 / 约束 |
|---|---|---|
| `record.md` | `slug`, `company`, `role`, `opportunity-type`, `recruiting-cycle`, `interview-process-source`, `interview-process-as-of`, `interview-process`, `gate`, `status`, `next-action`, `updated-at` | `updated-at` 必须为有效 `YYYY-MM-DD`，命令自动刷新 |
| `opportunity-type` | 机会类型 | `campus`（校招正式岗）\| `internship`（实习）\| `experienced`（其他正式岗） |
| `recruiting-cycle` | 招聘批次 | `YYYY-spring` \| `YYYY-autumn` |
| `interview-process` | 预计面试轮次 JSON 数组 | 每项含 `id`（小写 slug）、`label`、`kind`（`business`\|`technical`\|`hiring-manager`\|`hr`\|`assessment`\|`other`）、可选 `optional: true`；配置时须同时给出 `interview-process-source` 与 `interview-process-as-of` |
| `gate` | 阶段 Gate | `G0` \| `G1` \| `G2` \| `G3` \| `G4`；`schedule`/`reschedule` 仅自动执行 `G1→G2`，其余流转一律显式 |
| `status` | 人工主档状态 | `已投` \| `自动测评` \| `笔试待进行` \| `面试邀约` \| `面试中` \| `Offer` \| `感谢信` \| `未通过` \| `流程终止` \| `无回复关闭` \| `搁置` \| `放弃` \| `主动终止` \| `HC 取消` |
| `debrief.md` | `session-id`, `opportunity`, `stage`, `date`, `result` | `opportunity` 须对应已建档目录；`result` 仅允许 `通过` \| `未通过` \| `进入下一轮` \| `待反馈` \| `流程终止` \| `未知` |

### 关键语义区分（不强行合并）

- **预计轮次 vs 实际轮次**：`interview-process` 记录 HR 口径预计流程；实际轮次状态由结构化日程（`private-notes/calendar/*.json`）与单场复盘推导。
- **`audit` 的面试材料门禁**：`missing-quick-brief`、`missing-question-script`、`missing-debrief`、`missing-closed-debrief` 仅在机会存在**非笔试（`kind: assessment`）轮次**活动时触发；`interview-process` 未配置时按保守策略要求。
- **`--active` 活跃工作集口径**：
  - `queue`：仅包含待动作机会（排除 `G4` 及 `TERMINAL_STATUSES`，含 `Offer`）；
  - `brief --active` / `list --active` / `audit --active`：排除已关闭机会（`G4` 或负面终态），**保留活跃推进中的机会并把已拿 `Offer` 机会单列呈现**，兼顾推进与 Offer 决策追踪。

## 3. 文档边界

| 文档 | 权威职责 | 禁止越界 |
|---|---|---|
| `record.md` | 当前机会压缩主档（身份、Gate、状态、岗位模型、事实边界） | 不复制为每一轮面试文件；不存会议链接/ID/私人联系方式 |
| `due-diligence.md` | 较完整的 G1 证据工作区（G3 追加雇佣核验） | 不是只有 G3 才能创建的文件；不把公司自述写成事实 |
| `debrief.md` | 单场面试的现场事实、回答表现、诊断、补答与影响边界 | 不覆盖原记录；不把准备稿写成现场证据 |
| `quick-brief.md` | 压缩已整合主档的面试前速览 | 不创造新事实；不是主档事实源 |
| `question-script.md` | 现场反向提问与追问交互稿 | 不是答案事实源 |
| `offer-decision.md` | 书面或明确口头 Offer 后的条款核验与决策 | 未获 Offer 不提前建档 |
| `career-thinking/` | 跨机会重复信号与长期职业判断 | 单次结果不直接改写主线；假设不得写成已完成经历 |

## 4. 脚本模块分层与边界

工作台保持**零第三方依赖的 Node.js ESM** 运行时，平铺存放在 `scripts/` 以保持所有文档、测试与外部调用路径稳定：

| 类别 | 模块 | 边界约束 |
|---|---|---|
| 纯逻辑 / 纯投影模块 | `interview-process.mjs`, `dashboard.mjs`, `retro.mjs`, `errors.mjs`, `formatters.mjs` | **无磁盘写入、无子进程、无 `console.*` / `process.stdout` 副作用**（由边界测试守卫） |
| 数据访问与校验模块 | `workbench-data.mjs`, `jd-intake.mjs` | 读取 frontmatter、日历输入、复盘分组、链接校验与 `context` 载荷组装 |
| 事务与工作流模块 | `debrief-workflow.mjs` | 原子多文件写与失败回滚（`quickDebrief` / `synchronizedOutcome`） |
| CLI 与系统适配器 | `workbench.mjs`, `calendar.mjs` | 参数解析、命令分发、错误序列化与 macOS Calendar.app JXA/AppleScript 桥接 |
| 验证与测试 | `verify.sh`, `workbench.test.mjs`, `architecture-boundaries.test.mjs` | 离线语法检查、行为测试、纯模块边界守卫与仓库链接校验 |
