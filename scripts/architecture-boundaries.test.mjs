import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS_DIR = join(ROOT, 'scripts');

const PURE_MODULES = [
  'interview-process.mjs',
  'dashboard.mjs',
  'retro.mjs',
  'errors.mjs',
  'formatters.mjs'
];

// 去掉 JS 注释与字符串字面量，降低纯模块副作用扫描的误报率。
function stripCommentsAndStrings(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') {
      const quote = ch;
      out += quote;
      i += 1;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\') { i += 2; continue; }
        i += 1;
      }
      out += quote;
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function scanPureModuleSource(filename, source) {
  const violations = [];
  const importRegex = /\b(?:import|export)\b[\s\S]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of source.matchAll(importRegex)) {
    const spec = match[1] ?? match[2];
    if (/^(?:node:)?(?:fs|fs\/promises|child_process)$/.test(spec)) {
      violations.push(`${filename}: forbidden side-effect import ${spec}`);
    }
    if (spec.includes('calendar.mjs') || spec.includes('debrief-workflow.mjs')) {
      violations.push(`${filename}: forbidden adapter import ${spec}`);
    }
  }
  const code = stripCommentsAndStrings(source);
  if (/\bconsole\s*\./.test(code)) violations.push(`${filename}: forbidden console.* side effect`);
  if (/\bprocess\s*\.\s*(?:stdout|stderr)\b/.test(code)) violations.push(`${filename}: forbidden process.stdout/stderr write`);
  return violations;
}

test('纯逻辑与纯展示模块不包含文件 I/O、子进程或控制台副作用', async () => {
  assert.ok(PURE_MODULES.length > 0);
  const violations = [];
  for (const name of PURE_MODULES) {
    const source = await readFile(join(SCRIPTS_DIR, name), 'utf8');
    assert.ok(source.trim().length > 0, `${name} 不应为空`);
    violations.push(...scanPureModuleSource(name, source));
  }
  assert.deepEqual(violations, []);
});

test('纯模块边界扫描器能拦住真实违规并放行注释说明（防假绿）', () => {
  const cleanWithComment = '// no console.log or node:fs here\nexport const ok = "console.log";\n';
  assert.deepEqual(scanPureModuleSource('clean.mjs', cleanWithComment), []);

  const badImport = 'import fs from "node:fs/promises";\nexport const x = fs;\n';
  assert.ok(scanPureModuleSource('bad.mjs', badImport).length > 0);

  const badConsole = 'export function f() { console.log("leak"); }\n';
  assert.ok(scanPureModuleSource('bad2.mjs', badConsole).length > 0);

  const badStdout = 'export function g() { process.stdout.write("hi"); }\n';
  assert.ok(scanPureModuleSource('bad3.mjs', badStdout).length > 0);
});

test('受管脚本与文档不含本机绝对路径或原始私钥/令牌字面量', async () => {
  // 动态拼接检测模式，避免本测试文件自身含敏感字面量而阻断公开导出扫描。
  const macUsers = new RegExp(`/${'Users'}/|[A-Z]:\\\\${'Users'}\\\\`);
  const privateKey = new RegExp(`-----${'BEGIN'} (?:[A-Z ]+ )?${'PRIVATE KEY'}-----`);
  const token = new RegExp(`\\b(?:${'gh'}[pousr]_[A-Za-z0-9]{20,}|${'sk'}-[A-Za-z0-9_-]{20,})\\b`);
  const managedScripts = [
    'workbench.mjs', 'workbench-data.mjs', 'interview-process.mjs', 'dashboard.mjs',
    'retro.mjs', 'debrief-workflow.mjs', 'calendar.mjs', 'jd-intake.mjs',
    'errors.mjs', 'formatters.mjs', 'verify.sh', 'workbench.test.mjs',
    'architecture-boundaries.test.mjs'
  ];
  const violations = [];
  for (const name of managedScripts) {
    const full = join(SCRIPTS_DIR, name);
    const text = await readFile(full, 'utf8');
    if (macUsers.test(text)) violations.push(`${full}: local user path`);
    if (privateKey.test(text)) violations.push(`${full}: private key literal`);
    if (token.test(text)) violations.push(`${full}: token literal`);
  }
  const roots = [join(ROOT, 'docs'), join(ROOT, '.agents', 'skills')];
  async function walk(dir) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(?:mjs|sh|md|json)$/.test(entry.name)) {
        const text = await readFile(full, 'utf8');
        if (macUsers.test(text)) violations.push(`${full}: local user path`);
        if (privateKey.test(text)) violations.push(`${full}: private key literal`);
        if (token.test(text)) violations.push(`${full}: token literal`);
      }
    }
  }
  for (const dir of roots) await walk(dir);
  assert.deepEqual(violations, []);
});
