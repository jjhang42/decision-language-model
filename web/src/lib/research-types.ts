export type Model = 'qwen' | 'gpt';
export type View = 'flow' | 'results' | 'thresholds' | 'cases';
export type Metric = 'mean' | 'p50' | 'p95';
export type Family = 'M' | 'D';
export type Label = 'A' | 'B';
export type Route = 'immediate' | 'fallback';
export interface Estimate { n: number; k: number; value: number; ci95: number[] }
export interface CurvePoint { family: Family; threshold: { A: number; B: number }; coverage: number; O_risk: number | null; gold_risk: number | null }
export interface Policy {
  name: string; n: number; threshold: Record<Label, number>; coverage: Estimate;
  acceptedAgreement: Estimate; acceptedAccuracy: Estimate; agreement: Estimate;
  accuracy: Estimate; json: Estimate; qualityPassed: boolean; baselineAccuracy: Estimate;
  latency: { n: number; summary: Record<Metric, { reference_ms: number; policy_ms: number; reduction: number; reduction_ci95: number[] }> };
  allAttempts: { n: number; summary: Policy['latency']['summary'] };
  branches: Record<Route, { n: number; mean: number; p50: number; p95: number }>;
}
export interface Sample {
  id: string; category: string; state: string;
  factors: { current: number; prior: number; amount_limit: number; wait: number; wait_limit: number; approved: boolean; blocked: boolean };
  stratum: string[]; gold: Label; fastLabel: Label | null; score: number | null;
  reference: Label | null; decision: Label | null; route: Route; complete: boolean;
}
export interface ExplorerState {
  model: Model; view: View; experiment: 'ablation' | 'policy'; metric: Metric;
  family: Family; thresholdA: number; thresholdB: number; caseId: string; step: number; route: Route; risk:'O_risk'|'gold_risk';
}
export type Cases = Record<Model, Sample[]>;
