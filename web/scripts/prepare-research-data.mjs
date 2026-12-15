import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.RESEARCH_PROJECT_ROOT || resolve(web, '../../..');
const ablationPath = 'runs/output_projection_ablation_20261215_v1';
const policyPath = 'runs/selective_decision_policy_20261215_v1';
const sources = {};
async function read(path, json = true) {
  const bytes = await readFile(resolve(root, path));
  sources[path] = createHash('sha256').update(bytes).digest('hex');
  return json ? JSON.parse(bytes.toString('utf8')) : bytes.toString('utf8');
}
async function save(path, data) {
  const target = resolve(web, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
}

const manuscript = await read('final_submission/paper/MLSYS_OUTLINE.md', false);
const abstract = manuscript.split('## Abstract')[1]?.split('## 1. Introduction')[0]?.trim();
const rawIntro = manuscript.split('## 1. Introduction')[1]?.split('## 2. Background')[0]?.trim();
if (!abstract || !rawIntro) throw new Error('Expected Abstract and Introduction sections');
const editorialNote = '(근거 필요, 출처가 없으면 그냥 유지할 것).';
const intro = rawIntro.replace(editorialNote, '').replace(/(\?\*\*)(?=\S)/g, '$1 ').replace(/\]\(\.\.\/\.\.\/runs\/[^)]+\)/g, '](#explore)');
await save('src/content/abstract.mdx', abstract + '\n');
await save('src/content/introduction.mdx', intro + '\n');

const rawAblation = await read(`${ablationPath}/SUMMARY.json`);
const rawPolicy = await read(`${policyPath}/SUMMARY.json`);
const curves = await read(`${policyPath}/CURVES.json`);
const rawExamples = await read(`${policyPath}/EXAMPLES.json`);
const cases = await read(`${policyPath}/CASES.json`);
const casesById = new Map(cases.main.map(row => [row.id, row]));
const names = { qwen: 'Qwen3.5-2B', gpt: 'GPT-OSS 20B' };
const ablation = {};
const policy = {};
const examples = {};
const categoryLabels = {
  accepted_but_gold_wrong: '높은 점수의 오답',
  accepted_but_different_from_O: '일반 생성과 다른 판정',
  routed_even_though_fast_gold_correct: '일반 생성으로 전환',
  routed_and_became_wrong_gold: '전환 후에도 남은 오답',
  unreadable: '미완료',
};
for (const model of ['qwen', 'gpt']) {
  const a = rawAblation[model];
  ablation[model] = { name: names[model], n: 1000, routes: a.routes, paired: a.paired };
  const p = rawPolicy[model];
  policy[model] = {
    name: names[model], n: p.live.n, threshold: p.live.threshold,
    coverage: p.live.coverage, acceptedAgreement: p.live.accepted_O,
    acceptedAccuracy: p.live.accepted_gold, agreement: p.live.whole_O,
    accuracy: p.live.whole_gold, json: p.live.outputs_complete,
    qualityPassed: p.live.passes_early_quality,
    latency: p.stages.live_latency_complete,
    allAttempts: p.stages.live_latency_all_attempts,
    baselineAccuracy: p.stages.original_gold,
    branches: p.stages.live_policy_latency_by_branch,
  };
  const selected = [];
  const seen = new Set();
  for (const [category, group] of Object.entries(rawExamples[model])) {
    const candidate = group.examples.find(row => !seen.has(row.id));
    if (candidate) { selected.push({ ...candidate, category }); seen.add(candidate.id); }
  }
  for (const [category,group] of Object.entries(rawExamples[model])) {
    for (const row of group.examples) {
      if (selected.length >= 6) break;
      if (!seen.has(row.id)) {
        selected.push({ ...row, category }); seen.add(row.id);
      }
    }
    if (selected.length >= 6) break;
  }
  examples[model] = selected.map(row => {
    const c = casesById.get(row.id);
    if (!c) throw new Error(`Missing case ${row.id}`);
    const immediate = row.fast_label && Number.isFinite(row.fast_q) && row.fast_q >= p.live.threshold[row.fast_label];
    return {
      id: row.id, category: categoryLabels[row.category], state: c.state, factors: c.factors,
      stratum: row.stratum, gold: row.gold === 'yes' ? 'A' : 'B',
      fastLabel: row.fast_label, score: row.fast_q, reference: row.reference, decision: row.policy,
      route: immediate ? 'immediate' : 'fallback', complete: row.policy !== null,
    };
  });
}
await save('src/data/ablation.json', ablation);
await save('src/data/policy.json', policy);
await save('src/data/curves.json', curves);
await save('public/data/examples.json', examples);
await save('public/data/summary.json', { ablation, policy });
await save('public/data/curves.json', curves);
await save('public/data/abstract.md', abstract + '\n');
await save('public/data/introduction.md', intro + '\n');
const provenance = {
  title: manuscript.split('\n')[0].replace(/^# /, '').trim(),
  edition: '1차 보고서 · 2026-12-15', sources,
  content: { abstract, introduction: intro },
  editorialNotes: rawIntro.includes(editorialNote) ? ['RQ4의 작성자 편집 메모를 웹 본문에서 제외. 원고 파일은 변경하지 않음.'] : [],
  environment: 'NVIDIA GeForce RTX 5080 · 배치 1 · 합성 은행 규칙 Yes/No',
};
await save('src/data/provenance.json', provenance);
await save('public/data/provenance.json', { ...provenance, content: undefined });
console.log(`Synced abstract, introduction, ${curves.qwen.length + curves.gpt.length} curve points, ${examples.qwen.length + examples.gpt.length} cases.`);
