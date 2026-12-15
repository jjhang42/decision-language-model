import { describe,it,expect } from 'vitest';
import { initialState,parseState,serializeState,switchModel,selectPoint,fixedPolicy,routeFor } from '../src/lib/explorer-state';
import curves from '../src/data/curves.json';
import policies from '../src/data/policy.json';
import examples from '../public/data/examples.json';
import type {CurvePoint} from '../src/lib/research-types';

describe('research contracts',()=>{
  it('keeps entire-panel agreement distinct from accepted-subset agreement',()=>{
    expect(policies.qwen.agreement).toMatchObject({n:1000,k:958});
    expect(policies.qwen.acceptedAgreement).toMatchObject({n:452,k:411});
    expect(policies.gpt.agreement).toMatchObject({n:1000,k:954});
    expect(policies.gpt.acceptedAgreement).toMatchObject({n:805,k:759});
  });
  it('preserves the incomplete Qwen request in the JSON denominator',()=>{
    expect(policies.qwen.json).toMatchObject({n:1000,k:999});
    expect(policies.qwen.latency.n).toBe(999);
    expect(policies.qwen.allAttempts.n).toBe(1000);
  });
  it('does not turn a zero-coverage risk into zero error',()=>{
    const state={...initialState,thresholdA:0.999,thresholdB:0.999};
    expect(selectPoint(curves.qwen as CurvePoint[],state)).toMatchObject({coverage:0,O_risk:null,gold_risk:null});
  });
  it('allows measured latency only for the original fixed policy',()=>{
    expect(fixedPolicy(initialState)).toBe(true);
    expect(fixedPolicy({...initialState,thresholdA:0.85})).toBe(false);
    expect(fixedPolicy({...initialState,family:'M',thresholdA:0.8,thresholdB:0.8})).toBe(false);
  });
  it('accepts the threshold boundary and routes ties or nonfinite scores',()=>{
    expect(routeFor(0.8,'A',{A:0.8,B:0.65})).toBe('immediate');
    for(const score of [null,NaN,Infinity,0.5,0.799]) expect(routeFor(score,'A',{A:0.8,B:0.65})).toBe('fallback');
    expect(routeFor(0.99,null,{A:0.8,B:0.65})).toBe('fallback');
  });
  it('restores a share link and rejects out-of-grid or injected state',()=>{
    const state={...initialState,model:'gpt' as const,view:'thresholds' as const,thresholdA:0.55,thresholdB:0.975,caseId:'sp-0050',step:3};
    expect(parseState(serializeState(state))).toEqual(state);
    const invalid=parseState('?model=other&view=script&metric=NaN&a=0.123&b=Infinity&step=999&case=<script>');
    expect(invalid).toEqual(initialState);
  });
  it('clears the previous model case and uses the new model thresholds',()=>{
    expect(switchModel({...initialState,caseId:'sp-0799',step:5},'gpt')).toMatchObject({model:'gpt',caseId:'',step:0,thresholdA:0.55,thresholdB:0.975});
  });
  it('exports real cases without raw generation or hidden reasoning',()=>{
    expect(examples.qwen.some(x=>!x.complete)).toBe(true);
    expect(examples.gpt.some(x=>x.score>0.97&&x.fastLabel!==x.gold)).toBe(true);
    for(const row of [...examples.qwen,...examples.gpt]){expect(row).not.toHaveProperty('raw_O');expect(row).not.toHaveProperty('raw_policy');}
  });
});
