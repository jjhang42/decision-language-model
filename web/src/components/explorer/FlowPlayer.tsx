import * as m from 'motion/react-m';
import { labelText, policy } from '../../lib/research-data';
import type { ExplorerState, Sample } from '../../lib/research-types';
interface Props { state:ExplorerState;update:(p:Partial<ExplorerState>)=>void;playing:boolean;setPlaying:(v:boolean)=>void;sample?:Sample }
export default function FlowPlayer({state,update,playing,setPlaying,sample}:Props){
  const fallback=state.route==='fallback';
  const steps=[
    ['상황·질문','한 요청의 사실과 은행 규칙을 입력합니다.'],
    ['본문 층 처리','가중치를 고정한 모델의 모든 본문 층을 처리합니다. 중간 층에서 종료하지 않습니다.'],
    ['A/B 후보 판독','최종 은닉 상태에 기존 출력층의 A/B 행을 적용합니다. A는 Yes, B는 No입니다.'],
    ['라벨별 문턱','A/B로 정규화한 선택 점수를 개발 자료에서 고정한 해당 라벨의 문턱과 비교합니다. 이 점수는 보정된 정답 확률이 아닙니다.'],
    fallback?['일반 생성 전환','빠른 판독의 캐시를 버리고 원래 프롬프트를 처음부터 처리합니다. 초기 판독과 일반 생성 비용을 모두 요청 지연에 포함합니다.']:['JSON 조립','문턱을 통과한 판정을 프로그램으로 조립합니다. 모델이 추가로 생성하는 토큰은 0개입니다.'],
    ['판정 반환',fallback?'완성된 응답의 A/B를 읽고 JSON으로 반환합니다. 판독할 수 없으면 미완료로 남깁니다.':'조립한 JSON 판정을 반환합니다. 형식 유효성과 규칙 정답은 별개의 지표입니다.'],
  ];
  const p=policy[state.model];
  return <div>
    <div className="panel-heading"><div><p className="eyebrow">HOW IT WORKS</p><h3>판정은 먼저 읽고,<br className="mobile-break"/> 생성은 필요한 요청에서.</h3></div><span className="badge">{sample?`${sample.id} · 저장 사례`:'설명용 경로'}</span></div>
    <div className="control-row"><div className="segmented" role="group" aria-label="설명할 반환 경로">
      <button aria-pressed={!fallback} onClick={()=>update({route:'immediate',step:0,caseId:''})}>즉시 반환</button>
      <button aria-pressed={fallback} onClick={()=>update({route:'fallback',step:0,caseId:''})}>일반 생성 전환</button>
    </div><p className="small muted">고정 문턱 A {p.threshold.A} / B {p.threshold.B}</p></div>
    <ol className="flow-track" aria-label="판정 처리 단계">
      {steps.map(([label],index)=><li key={index}>
        <m.button className={state.step===index?'flow-node active':'flow-node'} aria-current={state.step===index?'step':undefined} onClick={()=>update({step:index})} animate={{backgroundColor:state.step===index?'#183e36':'#fff'}} transition={{duration:0.15}}>
          <span className="node-number">0{index+1}</span><strong>{label}</strong>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5" /></svg>
        </m.button>
      </li>)}
    </ol>
    <div className="flow-description" aria-live="polite"><span className="step-index">0{state.step+1} / 06</span><div><h4>{steps[state.step][0]}</h4><p>{steps[state.step][1]}</p></div></div>
    {sample&&<p className="sample-note">{sample.id} · 후보 {labelText(sample.fastLabel)}, 정규화 점수 {sample.score?.toFixed(4)??'없음'} → 기록된 결과 {labelText(sample.decision)}{!sample.complete?' (미완료)':''}</p>}
    <div className="playback"><div className="playback-buttons"><button className="quiet-button" disabled={state.step===0} onClick={()=>update({step:state.step-1})}>이전 단계</button><button className="solid-button" aria-label={playing?'재생 일시정지':'처리 경로 재생'} onClick={()=>{if(state.step===5)update({step:0});setPlaying(!playing);}}>{playing?'일시정지':'경로 재생'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><button className="quiet-button" disabled={state.step===5} onClick={()=>update({step:state.step+1})}>다음 단계</button></div><span className="small muted">재생 속도는 설명용입니다.<br/>실제 GPU 측정 시간이 아닙니다.</span></div>
  </div>;
}
