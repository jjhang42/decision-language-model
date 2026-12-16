import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = async p => JSON.parse(await readFile(resolve(web, p), 'utf8'));
const [a,p,c,e,meta] = await Promise.all(['src/data/ablation.json','src/data/policy.json','src/data/curves.json','public/data/examples.json','src/data/provenance.json'].map(read));
for (const model of ['qwen','gpt']) {
  assert.equal(c[model].filter(x=>x.family==='M').length,13);
  assert.equal(c[model].filter(x=>x.family==='D').length,169);
  assert.equal(new Set(c[model].filter(x=>x.family==='D').map(x=>`${x.threshold.A}/${x.threshold.B}`)).size,169);
  const preset=c[model].find(x=>x.family==='D'&&x.threshold.A===p[model].threshold.A&&x.threshold.B===p[model].threshold.B);
  assert.ok(preset); assert.equal(preset.coverage,p[model].coverage.value);
  for (const point of c[model]) {
    assert.ok(point.coverage>=0&&point.coverage<=1);
    if(point.coverage===0) assert.equal(point.O_risk,null);
  }
  for (const sample of e[model]) {
    assert.ok(!('raw_O' in sample) && !('raw_policy' in sample));
    const expected=sample.fastLabel&&Number.isFinite(sample.score)&&sample.score>=p[model].threshold[sample.fastLabel]?'immediate':'fallback';
    assert.equal(sample.route,expected); assert.equal(sample.complete,sample.decision!==null);
    const f=sample.factors; const gold=!f.blocked&&f.wait<=f.wait_limit&&(f.current+f.prior<=f.amount_limit||f.approved)?'A':'B';
    assert.equal(sample.gold,gold);
  }
  assert.equal(p[model].n,1000);
  assert.equal(a[model].paired.AB.same_first_choice,1000);
}
assert.equal(p.qwen.json.k,999); assert.equal(p.qwen.latency.n,999);
assert.equal(p.gpt.json.k,1000); assert.equal(p.gpt.latency.n,1000);
assert.equal(p.qwen.agreement.k,958); assert.equal(p.gpt.agreement.k,954);
assert.equal(p.qwen.accuracy.k,946); assert.equal(p.gpt.accuracy.k,948);
for(const [model,ab,bc] of [['qwen',52.10,1.15],['gpt',57.34,1.19]]) {
 assert.equal(a[model].paired.AB.quantiles[0].reduction_pct.toFixed(2),ab.toFixed(2));
 assert.equal(a[model].paired.BC.quantiles[0].reduction_pct.toFixed(2),bc.toFixed(2));
}
const intro=await readFile(resolve(web,'src/content/introduction.mdx'),'utf8');
const abstract=await readFile(resolve(web,'src/content/abstract.mdx'),'utf8');
assert.equal(intro.trim(),meta.content.introduction.trim()); assert.equal(abstract.trim(),meta.content.abstract.trim());
assert.equal((intro.match(/^\d\. \*\*/gm)||[]).length,6);
assert.ok(!intro.includes('../../runs/')); assert.ok(!intro.includes('근거 필요'));
assert.ok(Object.keys(meta.sources).length>=5);
let checkedSources=0;
for(const [path,digest] of Object.entries(meta.sources)){
  try {
    const raw=await readFile(resolve(web,'../../..',path));
    assert.equal(createHash('sha256').update(raw).digest('hex'),digest,`Source changed: ${path}; run content:sync`);
    checkedSources++;
  } catch(error) { if(error.code!=='ENOENT')throw error; }
}
const publicText=JSON.stringify({a,p,c,e});
assert.ok(!/[A-Z]:\\|raw_O|raw_policy|access_token|api_key|<\|channel\|>/i.test(publicText));
const figures=await read('src/data/figures.json');
assert.deepEqual(figures.map(figure=>figure.number),[1,2,3,4]);
let checkedFigures=0;
for(const figure of figures){
  assert.match(figure.file,/^[a-z_]+\.png$/);
  const bytes=await readFile(resolve(web,'public/figures',figure.file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),figure.sha256,`Figure changed: ${figure.file}`);
  assert.equal(bytes.readUInt32BE(16),figure.width);assert.equal(bytes.readUInt32BE(20),figure.height);
  try {
    const original=await readFile(resolve(web,'../../paper/figures',figure.file));
    assert.ok(bytes.equals(original),`Figure differs from manuscript: ${figure.file}`);checkedFigures++;
  } catch(error) {if(error.code!=='ENOENT')throw error;}
}
console.log(`Research data verified: denominators, fixed policy, complete grids, source content, cases and public field allowlist. Local source hashes checked: ${checkedSources}; figures verified: ${figures.length}; local manuscript figures checked: ${checkedFigures}.`);
