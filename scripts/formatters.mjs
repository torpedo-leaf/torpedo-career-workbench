// 纯展示层：只负责把 core 载荷渲染为 summary / agent 文本并执行 UTF-8 安全字节截断。
// 严禁磁盘写入、子进程或 console 副作用（由 architecture-boundaries.test.mjs 守卫）。

const DEFAULT_TRUNCATION_TRAILER = '\n...[truncated: raise --max-bytes or narrow filter]\n';

export function truncateUtf8(text, maxBytes, { trailer = DEFAULT_TRUNCATION_TRAILER } = {}) {
  const raw = String(text ?? '');
  if (!maxBytes || maxBytes <= 0) return raw;
  if (Buffer.byteLength(raw, 'utf8') <= maxBytes) return raw;
  const trailerBytes = Buffer.byteLength(trailer, 'utf8');
  if (maxBytes <= trailerBytes) {
    let out = '';
    let used = 0;
    for (const ch of trailer) {
      const size = Buffer.byteLength(ch, 'utf8');
      if (used + size > maxBytes) break;
      out += ch;
      used += size;
    }
    return out;
  }
  const budget = maxBytes - trailerBytes;
  let out = '';
  let used = 0;
  for (const ch of raw) {
    const size = Buffer.byteLength(ch, 'utf8');
    if (used + size > budget) break;
    out += ch;
    used += size;
  }
  const lastNewline = out.lastIndexOf('\n');
  if (lastNewline > 0 && lastNewline >= out.length - 120) out = out.slice(0, lastNewline);
  return `${out}${trailer}`;
}

function localDateTime(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(value)).replaceAll('/', '-');
}

function docMarkers(flags) {
  return ['quick-brief.md', 'question-script.md', 'due-diligence.md', 'offer-decision.md']
    .map(name => `${name.replace('.md', '')}${flags[name] ? '✓' : '–'}`)
    .join(' ');
}

function formatScopeAgent(payload) {
  const lines = [`# Context (${payload.scope}) · ${payload.label}`];
  const instructions = payload.agentInstructions ?? [];
  if (instructions.length) {
    lines.push('', '## Constraints');
    for (const item of instructions) lines.push(`- ${item}`);
  }
  lines.push('', '## Required Reading');
  const required = payload.readingPlan?.required ?? [];
  if (required.length === 0) lines.push('- (none)');
  for (const item of required) {
    const section = item.section ? ` (${item.section})` : '';
    lines.push(`- \`${item.path}\`${section} — ${item.reason}`);
  }
  const onDemand = payload.readingPlan?.onDemand ?? [];
  if (onDemand.length) {
    lines.push('', '## On-Demand Reading');
    for (const item of onDemand) {
      const section = item.section ? ` (${item.section})` : '';
      lines.push(`- \`${item.path}\`${section} — ${item.reason}`);
    }
  }
  return lines.join('\n');
}

export function renderAgentContext(payload, { maxBytes } = {}) {
  let body;
  if (payload.scope === 'all') {
    body = [
      renderAgentContext(payload.scopes.opportunity),
      renderAgentContext(payload.scopes.career),
      renderAgentContext(payload.scopes.profile)
    ].join('\n\n---\n\n');
  } else if (payload.scope === 'career' || payload.scope === 'profile') {
    body = `${formatScopeAgent(payload)}\n`;
  } else {
    const opp = payload.opportunity;
    const lines = [
      `# Context · ${opp.slug} (${opp.gate} | ${opp.status} | ${opp.runtime.timeState})`,
      `${opp.company} · ${opp.role}`,
      '',
      '## Constraints & External Research',
      `- external_research: \`${payload.externalResearch.mode}\` — ${payload.externalResearch.reason}`
    ];
    for (const instruction of payload.agentInstructions ?? []) lines.push(`- ${instruction}`);
    // 必读清单置顶于细粒度流程之前，确保紧预算下绝不裁掉必读路径或禁联网约束。
    lines.push('', '## Required Reading');
    for (const item of payload.readingPlan.required) lines.push(`- \`${item.path}\` — ${item.reason}`);
    lines.push('', '## Runtime & Pipeline');
    lines.push(`- next_action: ${opp.runtime.nextAction}`);
    if (opp.pipeline?.configured) {
      const chain = opp.pipeline.steps.map(step => `${step.id}:${step.status}`).join(' -> ');
      lines.push(`- pipeline (${opp.pipeline.opportunityType ?? 'unset'}${opp.pipeline.recruitingCycle ? `/${opp.pipeline.recruitingCycle}` : ''}): ${chain}`);
    } else {
      lines.push('- pipeline: unconfigured');
    }
    if (payload.readingPlan.onDemand.length) {
      lines.push('', '## On-Demand Reading');
      for (const item of payload.readingPlan.onDemand) lines.push(`- \`${item.path}\` — ${item.reason}`);
    }
    body = `${lines.join('\n')}\n`;
  }
  return truncateUtf8(body, maxBytes);
}

export function renderSummaryContext(payload, { maxBytes } = {}) {
  return renderAgentContext(payload, { maxBytes });
}

export function renderSummaryList(rows, { formatRuntime, calendarFiles = {} } = {}) {
  const lines = [`=== 机会总览 · ${rows.length} 个 ===`];
  for (const { slug, data, flags, runtime } of rows) {
    lines.push(`${data.gate} | ${data.status} | ${slug}`);
    lines.push(`    ${data.company} · ${data.role}`);
    if (data['next-action']) lines.push(`    next: ${data['next-action']}`);
    lines.push(`    时间状态: ${formatRuntime(runtime)}`);
    if (runtime.schedule) lines.push(`    日程: ${runtime.schedule.file} | ${runtime.schedule.start.toISOString()} → ${runtime.schedule.end.toISOString()}`);
    lines.push(`    动态待办: ${runtime.nextAction}`);
    if (runtime.debriefCount > 0) lines.push(`    复盘: ${runtime.debriefCount} 份`);
    lines.push(`    文档: ${docMarkers(flags)}`);
    const calendarFile = calendarFiles[slug] ?? null;
    lines.push(`    日历: ${calendarFile ? `${calendarFile} ✓` : '–'}`);
  }
  return `${lines.join('\n')}\n`;
}

export function renderAgentList(rows, { filterLabel = 'all', maxBytes } = {}) {
  const lines = [`# Opportunities (${filterLabel}) · ${rows.length}`];
  if (rows.length === 0) lines.push('- (none)');
  for (const { slug, data, runtime } of rows) {
    const next = data['next-action'] || runtime.nextAction;
    const cycle = data['recruiting-cycle'] ? ` | ${data['recruiting-cycle']}` : '';
    lines.push(`- \`${slug}\` | ${data.gate} | ${data.status} | ${runtime.timeState}${cycle} — ${data.company} · ${data.role} | next: ${next}`);
  }
  return truncateUtf8(`${lines.join('\n')}\n`, maxBytes);
}

export function renderSummaryAudit(payload, { severityLabel } = {}) {
  const lines = [
    `=== 机会审计 · ${payload.total} 个 ===`,
    `统计：缺陷 ${payload.errors} · 注意 ${payload.warnings} · 提示 ${payload.infos}`
  ];
  for (const opportunity of payload.opportunities) {
    const prefix = opportunity.issues.length ? opportunity.issues.map(issue => severityLabel(issue.severity)).join('、') : 'OK';
    lines.push(`[${prefix}] ${opportunity.slug} · ${opportunity.gate} · ${opportunity.status} · ${opportunity.timeState}`);
    for (const issue of opportunity.issues) lines.push(`    - ${issue.message}`);
  }
  if (payload.repositoryIssues.length) {
    lines.push('=== 仓库一致性 ===');
    for (const issue of payload.repositoryIssues) lines.push(`[${severityLabel(issue.severity)}] ${issue.code} · ${issue.message}`);
  }
  return `${lines.join('\n')}\n`;
}

export function renderAgentAudit(payload, { maxBytes } = {}) {
  const lines = [
    `# Audit · total=${payload.total} errors=${payload.errors} warnings=${payload.warnings} infos=${payload.infos}`
  ];
  const flagged = payload.opportunities.filter(item => item.issues.length > 0);
  if (flagged.length === 0 && payload.repositoryIssues.length === 0) {
    lines.push('- All checked opportunities and repository consistency checks passed.');
  } else {
    if (flagged.length) {
      lines.push('', '## Opportunity Issues');
      for (const item of flagged) {
        const joined = item.issues.map(issue => `[${issue.severity}:${issue.code}] ${issue.message}`).join('; ');
        lines.push(`- \`${item.slug}\` (${item.gate}/${item.status}/${item.timeState}): ${joined}`);
      }
    }
    if (payload.repositoryIssues.length) {
      lines.push('', '## Repository Consistency');
      for (const issue of payload.repositoryIssues) lines.push(`- [${issue.severity}:${issue.code}] ${issue.message}`);
    }
  }
  return truncateUtf8(`${lines.join('\n')}\n`, maxBytes);
}

export function renderSummaryQueue(rows, { formatRuntime, auditOpportunity } = {}) {
  const lines = [`=== 下一步队列 · ${rows.length} 个 ===`];
  rows.forEach((row, index) => {
    lines.push(`${index + 1}. ${row.slug} · ${formatRuntime(row.runtime)}`);
    lines.push(`   ${row.data.company} · ${row.data.role}`);
    lines.push(`   动态待办: ${row.runtime.nextAction}`);
    const issues = auditOpportunity(row);
    if (issues.length) lines.push(`   审计提示: ${issues.map(issue => issue.message).join('；')}`);
  });
  return `${lines.join('\n')}\n`;
}

export function renderAgentQueue(items, { maxBytes } = {}) {
  const lines = [`# Queue · ${items.length}`];
  if (items.length === 0) lines.push('- (empty)');
  for (const item of items) {
    const sched = item.schedule ? ` | ${localDateTime(item.schedule.start)}` : '';
    const issueTag = item.issues.length ? ` | issues=${item.issues.map(i => i.code).join(',')}` : '';
    lines.push(`- \`${item.slug}\` (${item.gate}/${item.timeState}${sched}) — ${item.nextAction}${issueTag}`);
  }
  return truncateUtf8(`${lines.join('\n')}\n`, maxBytes);
}

export function renderAgentBrief(payload, { maxBytes } = {}) {
  const s = payload.summary;
  const filterBits = [payload.filter.active ? 'active' : 'all', payload.filter.cycle, payload.filter.gate].filter(Boolean).join(',');
  const lines = [
    `# Workbench Brief (${filterBits}) | ${localDateTime(payload.generatedAt)}`,
    `active=${s.active} | offers=${s.offers} | upcoming=${s.upcoming} | audit_errors=${s.auditErrors} | audit_warnings=${s.auditWarnings}`
  ];
  if (payload.attention.length) {
    lines.push('', '## Needs Attention');
    for (const item of payload.attention) {
      const reasons = item.reasons.join('; ');
      lines.push(`- \`${item.slug}\` (${item.gate}/${item.timeState}): ${reasons} → read \`${item.recordPath}\``);
    }
  }
  if (payload.upcoming.length) {
    lines.push('', '## Upcoming Schedule');
    for (const item of payload.upcoming) {
      lines.push(`- ${localDateTime(item.start)} | \`${item.slug}\` (${item.stage ?? 'interview'}) — ${item.company} · ${item.role}`);
    }
  }
  lines.push('', '## Active Opportunities');
  if (payload.active.length === 0) lines.push('- (none)');
  for (const item of payload.active) {
    lines.push(`- \`${item.slug}\` | ${item.gate} | ${item.status} | ${item.timeState} — ${item.company} · ${item.role} | next: ${item.nextAction} | \`${item.recordPath}\``);
  }
  if (payload.offers.length) {
    lines.push('', '## Offers');
    for (const item of payload.offers) {
      const decision = item.offerDecisionPath ? `\`${item.offerDecisionPath}\`` : 'missing offer-decision.md';
      lines.push(`- \`${item.slug}\` | ${item.gate} | ${item.company} · ${item.role} | decision: ${decision} | \`${item.recordPath}\``);
    }
  }
  if (payload.repositoryIssues.length) {
    lines.push('', '## Repository Consistency');
    for (const issue of payload.repositoryIssues) lines.push(`- [${issue.severity}:${issue.code}] ${issue.message}`);
  }
  return truncateUtf8(`${lines.join('\n')}\n`, maxBytes);
}

export function renderSummaryBrief(payload, { maxBytes } = {}) {
  return renderAgentBrief(payload, { maxBytes });
}
