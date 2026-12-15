import { useEffect, useState } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';
import { fixedPolicy, selectPoint, thresholds, presets, common } from '../../lib/explorer-state';
import { base, policy, pct } from '../../lib/research-data';
import type { ExplorerState, CurvePoint, Family, Model } from '../../lib/research-types';
interface Props { state:ExplorerState;update:(p:Partial<ExplorerState>)=>void }
let curveCache:Record<Model,CurvePoint[]>|null=null;
export default function ThresholdExplorer({state,update}:Props){
  const [curves,setCurves]=useState(curveCache);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(curveCache){setCurves(curveCache);return;}
    const controller=new AbortController();setError('');
    fetch(`${base}data/curves.json`,{signal:controller.signal}).then(response=>{if(!response.ok)throw new Error('관측 곡선을 불러오지 못했습니다.');return response.json();}).then(data=>{
      if(!Array.isArray(data.qwen)||data.qwen.length!==182||!Array.isArray(data.gpt)||data.gpt.length!==182)throw new Error('관측 곡선 형식을 확인할 수 없습니다.');
      curveCache=data;setCurves(data);
    }).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'곡선 로딩 실패');});
    return()=>controller.abort();
  },[attempt]);
  if(error)return <div className="empty-state" role="alert"><h3>곡선을 불러오지 못했습니다.</h3><p>{error}</p><button className="solid-button" onClick={()=>setAttempt(x=>x+1)}>곡선 다시 불러오기</button></div>;
  if(!curves)return <p className="loading" role="status">문턱별 관측값을 불러오는 중입니다…</p>;
  const risk=state.risk;
  const p=policy[state.model];const point=selectPoint(curves[state.model],state);
  const fixed=fixedPolicy(state);
  const points=curves[state.model].filter(row=>row.family===state.family&&row[risk]!==null).map(row=>({...row,coveragePct:row.coverage*100,riskPct:(row[risk] as number)*100}));
  const select=(row:CurvePoint)=>update({thresholdA:row.threshold.A,thresholdB:row.threshold.B});
  const family=(value:Family)=>{const q=value==='M'?{A:common[state.model],B:common[state.model]}:presets[state.model];update({family:value,thresholdA:q.A,thresholdB:q.B});};
  const setThreshold=(label:'A'|'B',index:number)=>{const value=thresholds[index];update(state.family==='M'?{thresholdA:value,thresholdB:value}:label==='A'?{thresholdA:value}:{thresholdB:value});};
  return <div>
    <div className="panel-heading"><div><p className="eyebrow">THRESHOLD EXPLORER</p><h3>더 많이 반환하면,<br className="mobile-break"/> 무엇을 놓칠까?</h3></div><span className={`badge ${fixed?'':'exploratory'}`}>{fixed?'고정 정책 D · 실측':'저장 데이터 탐색'}</span></div>
    <p className="panel-lead">문턱을 바꾸어 즉시 반환율과 오류율의 관계를 살펴보세요. 실제 기록된 조합만 선택하며, 새 모델 추론은 수행하지 않습니다.</p>
    <div className="control-row"><div className="segmented" role="group" aria-label="문턱 정책 유형"><button aria-pressed={state.family==='M'} onClick={()=>family('M')}>M · 공통 문턱</button><button aria-pressed={state.family==='D'} onClick={()=>family('D')}>D · 라벨별 문턱</button></div><button className="quiet-button" onClick={()=>{update({family:'D',thresholdA:presets[state.model].A,thresholdB:presets[state.model].B});}}>실험 정책으로 복원</button></div>
    <div className="threshold-controls">{(state.family==='M'?['A']:['A','B']).map(raw=>{
      const label=raw as 'A'|'B';const value=label==='A'?state.thresholdA:state.thresholdB;const name=state.family==='M'?'A/B 공통':label==='A'?'Yes (A)':'No (B)';
      return <div className="threshold-control" key={label}><div><label htmlFor={`range-${label}`}>{name} 문턱</label><output htmlFor={`range-${label}`}>{value}</output></div><input id={`range-${label}`} aria-label={`${name} 문턱`} type="range" min="0" max="12" step="1" value={thresholds.indexOf(value)} aria-valuetext={String(value)} onChange={e=>setThreshold(label,Number(e.target.value))}/><select aria-label={`${name} 문턱 값 선택`} value={thresholds.indexOf(value)} onChange={e=>setThreshold(label,Number(e.target.value))}>{thresholds.map((v,index)=><option key={v} value={index}>{v}</option>)}</select></div>;
    })}</div>
    <div className="curve-summary" aria-live="polite"><div><span>즉시 반환율</span><strong>{point?pct(point.coverage):'기록 없음'}</strong><small>{point?`${Math.round(point.coverage*1000)} / 1,000문항`:''}</small></div><div><span>일반 생성 불일치율</span><strong className={point?.O_risk===null?'empty-value':''}>{point?pct(point.O_risk):'기록 없음'}</strong><small>즉시 반환한 문항 중</small></div><div><span>규칙 오류율</span><strong className={point?.gold_risk===null?'empty-value':''}>{point?pct(point.gold_risk):'기록 없음'}</strong><small>즉시 반환한 문항 중</small></div></div>
    <div className="chart-caption"><strong>{state.family==='M'?'13개 공통 문턱의 관측 곡선':'169개 라벨별 문턱 조합의 관측점'}</strong><label className="select-label">세로축<select aria-label="곡선 오류 지표" value={risk} onChange={e=>update({risk:e.target.value as typeof risk})}><option value="O_risk">일반 생성 불일치율</option><option value="gold_risk">규칙 오류율</option></select></label></div>
    <div className="chart-frame curve-chart" role="region" aria-label="문턱별 즉시 반환율과 오류율 그래프">
      <ResponsiveContainer width="100%" height={290}><ScatterChart margin={{top:20,right:24,left:10,bottom:25}} accessibilityLayer>
        <CartesianGrid stroke="var(--line)"/>
        <XAxis type="number" dataKey="coveragePct" domain={[0,100]} ticks={[0,25,50,75,100]} name="즉시 반환율" unit="%" tick={{fontSize:12,fill:'var(--muted)'}} axisLine={false} tickLine={false} label={{value:'즉시 반환율 (%)',position:'bottom',offset:5}}/>
        <YAxis type="number" dataKey="riskPct" domain={[0,100]} ticks={[0,25,50,75,100]} name={risk==='O_risk'?'일반 생성 불일치율':'규칙 오류율'} unit="%" tick={{fontSize:12,fill:'var(--muted)'}} axisLine={false} tickLine={false} width={56}/>
        <Tooltip formatter={value=>`${Number(value).toFixed(2)}%`} contentStyle={{borderRadius:12,border:'1px solid var(--line)',background:'var(--surface)',color:'var(--ink)',fontSize:14}} itemStyle={{color:'var(--ink)'}}/>
        <Scatter name="저장된 관측점" data={points} fill="var(--accent)" line={state.family==='M'?{stroke:'var(--accent)',strokeWidth:1.5}:false} lineType="joint" isAnimationActive={false} onClick={row=>{const selected=(row as unknown as {payload:CurvePoint}).payload;if(selected?.threshold)select(selected);}}/>
        {point&&point[risk]!==null&&<ReferenceDot x={point.coverage*100} y={(point[risk] as number)*100} r={7} fill="var(--warning)" stroke="var(--surface)" strokeWidth={2} />}
      </ScatterChart></ResponsiveContainer>
    </div>
    <p className="small muted">가로·세로축 단위 % · 점을 누르거나 위 문턱 컨트롤로 선택할 수 있습니다. 0건 반환 조합의 오류율은 정의되지 않아 점을 그리지 않습니다.</p>
    <p className="interpretation" data-testid="threshold-latency">{fixed?<><strong>고정 정책의 실제 지연:</strong> p50 {p.latency.summary.p50.policy_ms.toFixed(1)} ms · p95 {p.latency.summary.p95.policy_ms.toFixed(1)} ms. 완료 쌍 {p.latency.n}건 기준입니다.</>:<><strong>해당 문턱 실측 없음.</strong> 선택한 조합의 전체 요청 지연·새 신뢰구간을 추정하지 않습니다.</>}</p>
    <details className="data-details"><summary>선택한 조합을 표로 보기</summary><table><caption>저장된 관측값 · {p.name}</caption><tbody><tr><th scope="row">정책 / 문턱 A / B</th><td>{state.family} / {state.thresholdA} / {state.thresholdB}</td></tr><tr><th scope="row">즉시 반환율</th><td>{point?pct(point.coverage):'기록 없음'}</td></tr><tr><th scope="row">일반 생성 불일치율</th><td>{point?pct(point.O_risk):'기록 없음'}</td></tr><tr><th scope="row">규칙 오류율</th><td>{point?pct(point.gold_risk):'기록 없음'}</td></tr></tbody></table></details>
    <p className="small muted">점수는 A/B 안에서 정규화한 값이며 보정된 정답 확률이 아닙니다. 이 탐색으로 선택한 문턱은 새 표본에서 검증된 정책을 뜻하지 않습니다.</p>
  </div>;
}
