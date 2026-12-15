import type { ExplorerState, CurvePoint, Model, Label } from './research-types';
export const thresholds = [0.55,0.60,0.65,0.70,0.75,0.80,0.85,0.90,0.95,0.975,0.99,0.995,0.999];
export const presets = { qwen: { A: 0.8, B: 0.65 }, gpt: { A: 0.55, B: 0.975 } };
export const common = { qwen: 0.8, gpt: 0.975 };
export const initialState: ExplorerState = { model:'qwen', view:'flow', experiment:'ablation', metric:'p50', family:'D', thresholdA:0.8, thresholdB:0.65, caseId:'', step:0, route:'immediate', risk:'O_risk' };
export function parseState(search: string): ExplorerState {
  const q = new URLSearchParams(search);
  const model = q.get('model') === 'gpt' ? 'gpt' : 'qwen';
  const s: ExplorerState = { ...initialState, model, thresholdA:presets[model].A, thresholdB:presets[model].B };
  const view=q.get('view'); if (['flow','results','thresholds','cases'].includes(view||'')) s.view=view as ExplorerState['view'];
  const metric=q.get('metric'); if (['mean','p50','p95'].includes(metric||'')) s.metric=metric as ExplorerState['metric'];
  if(q.get('experiment')==='policy')s.experiment='policy';
  if(q.get('family')==='M') { s.family='M';s.thresholdA=common[model];s.thresholdB=common[model]; }
  for(const [query,key] of [['a','thresholdA'],['b','thresholdB']] as const) {
    const raw=q.get(query);const value=raw===null?NaN:Number(raw);
    if(thresholds.includes(value))s[key]=value;
  }
  if(s.family==='M')s.thresholdB=s.thresholdA;
  const id=q.get('case')||'';if(/^sp-\d{4}$/.test(id))s.caseId=id;
  const step=Number(q.get('step'));if(Number.isInteger(step)&&step>=0&&step<=5)s.step=step;
  if(q.get('route')==='fallback')s.route='fallback';
  if(q.get('risk')==='gold_risk')s.risk='gold_risk';
  return s;
}
export function serializeState(s: ExplorerState): string {
  return new URLSearchParams({model:s.model,view:s.view,experiment:s.experiment,metric:s.metric,family:s.family,a:String(s.thresholdA),b:String(s.thresholdB),...(s.caseId?{case:s.caseId}:{}),step:String(s.step),route:s.route,risk:s.risk}).toString();
}
export function switchModel(s: ExplorerState, model: Model): ExplorerState {
  const p= s.family==='M'?{A:common[model],B:common[model]}:presets[model];
  return {...s,model,thresholdA:p.A,thresholdB:p.B,caseId:'',step:0};
}
export function fixedPolicy(s: ExplorerState): boolean {
  return s.family==='D'&&s.thresholdA===presets[s.model].A&&s.thresholdB===presets[s.model].B;
}
export function selectPoint(points: CurvePoint[], s: ExplorerState): CurvePoint | undefined {
  return points.find(p=>p.family===s.family&&p.threshold.A===s.thresholdA&&p.threshold.B===s.thresholdB);
}
export function routeFor(score: number | null, label: Label | null, threshold: Record<Label, number>) {
  return label&&typeof score==='number'&&Number.isFinite(score)&&score>0.5&&score>=threshold[label]?'immediate':'fallback';
}
