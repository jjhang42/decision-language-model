import { describe,it,expect } from 'vitest';
import curves from '../src/data/curves.json';
import policies from '../src/data/policy.json';
import examples from '../public/data/examples.json';
describe('research contracts',()=>{
 it('keeps entire-panel agreement distinct from accepted-subset agreement',()=>{
  expect(policies.qwen.agreement).toMatchObject({n:1000,k:958});expect(policies.qwen.acceptedAgreement).toMatchObject({n:452,k:411});
  expect(policies.gpt.agreement).toMatchObject({n:1000,k:954});expect(policies.gpt.acceptedAgreement).toMatchObject({n:805,k:759});
 });
 it('preserves the incomplete Qwen request in the JSON denominator',()=>{
  expect(policies.qwen.json).toMatchObject({n:1000,k:999});expect(policies.qwen.latency.n).toBe(999);expect(policies.qwen.allAttempts.n).toBe(1000);
 });
 it('preserves undefined risks at zero coverage in the downloadable data',()=>{
  const points=[...curves.qwen,...curves.gpt].filter(x=>x.coverage===0);expect(points.length).toBeGreaterThan(0);
  for(const point of points)expect(point).toMatchObject({O_risk:null,gold_risk:null});
 });
 it('exports real cases without raw generation or hidden reasoning',()=>{
  expect(examples.qwen.some(x=>!x.complete)).toBe(true);expect(examples.gpt.some(x=>x.score>0.97&&x.fastLabel!==x.gold)).toBe(true);
  for(const row of [...examples.qwen,...examples.gpt]){expect(row).not.toHaveProperty('raw_O');expect(row).not.toHaveProperty('raw_policy');}
 });
});
