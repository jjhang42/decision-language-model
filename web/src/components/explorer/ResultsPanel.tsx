import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Rectangle } from 'recharts';
import type { RectangleProps } from 'recharts';
import ablation from '../../data/ablation.json';
import { policy, pct, number, estimate } from '../../lib/research-data';
import type { ExplorerState, Metric } from '../../lib/research-types';
interface Props { state:ExplorerState;update:(p:Partial<ExplorerState>)=>void }
const metricLabel={mean:'평균',p50:'중앙값 p50',p95:'꼬리 지연 p95'};
export default function ResultsPanel({state,update}:Props){
  const [log,setLog]=useState(false);
  const p=policy[state.model];const a=ablation[state.model];
  const isPolicy=state.experiment==='policy';
  const latency=p.latency.summary[state.metric];
  const conditions={
    A:{label:'①',logits:'전체 어휘',response:'선택 라벨 입력 후 생성'},
    B:{label:'②',logits:'전체 어휘',response:'JSON 조립'},
    C:{label:'③',logits:'A/B 두 토큰',response:'JSON 조립'},
  };
  const rows=isPolicy?[
    {name:'일반 생성',value:latency.reference_ms,color:'var(--chart-muted)'},
    {name:'라벨별 임계값 정책',value:latency.policy_ms,color:'var(--accent)'},
  ]:(['A','B','C'] as const).map(condition=>({name:`${conditions[condition].label} · ${conditions[condition].logits} · ${conditions[condition].response}`,value:state.metric==='mean'?a.routes[condition].mean_ms:a.routes[condition].complete_p50_p95_ms[state.metric==='p50'?0:1],color:condition==='A'?'var(--chart-muted)':condition==='B'?'var(--chart-secondary)':'var(--accent)'}));
  return <div>
    <div className="panel-heading"><h3>지연·품질</h3></div>
    <div className="control-row"><div className="segmented" role="group" aria-label="실험 선택"><button aria-pressed={!isPolicy} onClick={()=>update({experiment:'ablation'})}>실험 1 · 비용 분리</button><button aria-pressed={isPolicy} onClick={()=>update({experiment:'policy'})}>실험 2 · 선택적 전환</button></div>
    <label className="select-label">지연 지표<select aria-label="지연 지표" value={state.metric} onChange={e=>update({metric:e.target.value as Metric})}>{Object.entries(metricLabel).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div>
    <div className="chart-caption"><label className="checkbox-label"><input type="checkbox" checked={log} onChange={e=>setLog(e.target.checked)}/> 로그 축</label></div>
    <div className="chart-frame" role="region" aria-label={`${p.name} ${isPolicy?'일반 생성과 정책':'실험 조건 ①·②·③'} ${metricLabel[state.metric]} 지연 그래프`}>
      <ResponsiveContainer width="100%" height={290}>
        <BarChart data={rows} margin={{top:15,right:15,left:8,bottom:12}} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="var(--line)"/>
          <XAxis dataKey="name" tick={{fontSize:12,fill:'var(--muted)'}} tickFormatter={(value:string)=>isPolicy?value.replace('라벨별 임계값 정책','임계값 정책'):value.split(' · ')[0]} interval={0} axisLine={false} tickLine={false}/>
          <YAxis scale={log?'log':'linear'} domain={log?[1,'auto']:[0,'auto']} tick={{fontSize:12,fill:'var(--muted)'}} axisLine={false} tickLine={false} width={66} tickFormatter={v=>number(Number(v),0)} label={{value:'ms',position:'insideTopLeft',offset:0}}/>
          <Tooltip cursor={{fill:'var(--surface-raised)'}} formatter={value=>[`${number(Number(value),2)} ms`,'지연']} contentStyle={{borderRadius:12,border:'1px solid var(--line)',background:'var(--surface)',color:'var(--ink)',fontSize:14}} itemStyle={{color:'var(--ink)'}}/>
          <Bar dataKey="value" name="지연" maxBarSize={110} radius={[8,8,0,0]} isAnimationActive={false} shape={(props:unknown)=>{const {payload,...shape}=props as RectangleProps & {payload:{color:string}};return <Rectangle {...shape} fill={payload?.color||'var(--accent)'}/>;}} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <details className="data-details"><summary>수치 표</summary><div className="table-scroll" tabIndex={0} role="region" aria-label="지연 그래프 수치 표"><table><caption>{metricLabel[state.metric]} · ms</caption><thead><tr><th scope="col">{isPolicy?'실험 방식':'실험 조건'}</th>{!isPolicy&&<><th scope="col">로짓 계산</th><th scope="col">응답 완성</th></>}<th scope="col">지연 (ms)</th></tr></thead><tbody>{isPolicy?rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th><td>{number(row.value,2)}</td></tr>):(['A','B','C'] as const).map((condition,index)=><tr key={condition}><th scope="row">{conditions[condition].label}</th><td>{conditions[condition].logits}</td><td>{conditions[condition].response}</td><td>{number(rows[index].value,2)}</td></tr>)}</tbody></table></div></details>
    {isPolicy?<>
      <div className="result-highlight"><strong>{pct(latency.reduction)} 감소</strong><span>{metricLabel[state.metric]} · 95% 구간 {pct(latency.reduction_ci95[0])}–{pct(latency.reduction_ci95[1])}</span></div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="정책 품질 표"><table><caption>정책 품질</caption><thead><tr><th scope="col">지표</th><th scope="col">관측값</th><th scope="col">비율</th></tr></thead><tbody>
        {([['즉시 반환',p.coverage],['즉시 반환 중 일반 생성 일치',p.acceptedAgreement],['즉시 반환 중 규칙 정답',p.acceptedAccuracy],['전체 일반 생성 일치',p.agreement],['전체 규칙 정답',p.accuracy],['유효 JSON 반환',p.json]] as const).map(([label,value])=><tr key={label}><th scope="row">{label}</th><td>{estimate(value)}</td><td>{pct(value.value)}</td></tr>)}
      </tbody></table></div>
      <details className="data-details"><summary>품질 목표: {p.qualityPassed?'충족':'미충족'}</summary><table><tbody><tr><th scope="row">일반 생성 일치율 95% CI</th><td>{pct(p.acceptedAgreement.ci95[0])}–{pct(p.acceptedAgreement.ci95[1])}</td></tr><tr><th scope="row">목표 하한</th><td>90%</td></tr></tbody></table></details>
      <details className="data-details"><summary>전체 시도 지연</summary><p className="small muted">미완료 포함 1,000시도 · {metricLabel[state.metric]}: O {number(p.allAttempts.summary[state.metric].reference_ms,2)} → D {number(p.allAttempts.summary[state.metric].policy_ms,2)} ms · {pct(p.allAttempts.summary[state.metric].reduction)} 감소.</p></details>
    </>:<>
      <div className="ablation-reading"><p><span>① → ②</span><strong>후속 생성 생략</strong>{state.metric!=='mean'?<b>{a.paired.AB.quantiles[state.metric==='p50'?0:1].reduction_pct.toFixed(2)}% 감소</b>:<b>생성·종료 처리 비용 분리</b>}</p><p><span>② → ③</span><strong>출력 행 축소</strong>{state.metric!=='mean'?<b>{a.paired.BC.quantiles[state.metric==='p50'?0:1].reduction_pct.toFixed(2)}% 감소</b>:<b>출력 투영 비용 분리</b>}</p></div>
    </>}
  </div>;
}
