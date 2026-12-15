import { labelText, policy } from '../../lib/research-data';
import type { Model, Sample } from '../../lib/research-types';
interface Props {model:Model;selectedId:string;samples:Sample[];loading:boolean;error:string;retry:()=>void;select:(id:string)=>void;inspect:(sample:Sample)=>void}
export default function CaseViewer({model,selectedId,samples,loading,error,retry,select,inspect}:Props){
  const sample=samples.find(x=>x.id===selectedId)||samples[0];
  if(error)return <div className="empty-state" role="alert"><h3>사례를 불러오지 못했습니다.</h3><p>{error}</p><button className="solid-button" onClick={retry}>다시 불러오기</button></div>;
  if(loading||!sample)return <p className="loading" role="status">저장 사례를 불러오는 중입니다…</p>;
  const f=sample.factors;const values=[['현재 / 이전 금액',`${f.current} / ${f.prior}`],['승인 한도',String(f.amount_limit)],['경과 / 허용 시간',`${f.wait} / ${f.wait_limit}`],['예외 승인',f.approved?'있음':'없음'],['차단',f.blocked?'있음':'없음']];
  return <div>
    <div className="panel-heading"><h3>판정 사례</h3></div>
    <div className="case-layout"><div className="case-list" role="group" aria-label="저장 사례 선택">{samples.map(row=><button key={row.id} aria-label={`${row.id} · ${row.category}`} aria-pressed={sample.id===row.id} onClick={()=>select(row.id)}><strong>{row.category}</strong></button>)}</div>
    <div className="case-detail"><div className="case-title"><span>{sample.route==='immediate'?'즉시 반환':'일반 생성 전환'}{!sample.complete?' · 미완료':''}</span></div>
      <dl className="case-facts">{values.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="score-line">선택 점수 <strong>{sample.score?.toFixed(4)??'없음'}</strong></p>
      <dl className="case-decisions">{([['빠른 판독',sample.fastLabel],['원래 일반 생성',sample.reference],['최종 정책',sample.decision],['규칙 정답',sample.gold]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd className={value===sample.gold?'correct':'different'}>{labelText(value)}</dd></div>)}</dl>
      <div className="json-output"><span>JSON</span><code>{sample.complete?JSON.stringify({decision:sample.decision}):'미완료 · JSON 미반환'}</code></div>
      <button className="solid-button" aria-label="처리 경로 보기" onClick={()=>inspect(sample)}>경로 보기 <span aria-hidden="true">→</span></button>
      <details className="data-details"><summary>입력·기준</summary><p className="original-state" lang="en">{sample.state}</p><p className="small muted">{sample.stratum[1]==='distributed'?'분산':'직접'} 표현 · 임계값 A {policy[model].threshold.A} / B {policy[model].threshold.B}</p></details>
    </div></div>
  </div>;
}
