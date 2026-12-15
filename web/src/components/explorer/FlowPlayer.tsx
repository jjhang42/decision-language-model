import { labelText } from '../../lib/research-data';
import type { ExplorerState, Sample } from '../../lib/research-types';
interface Props { state:ExplorerState;update:(p:Partial<ExplorerState>)=>void;playing:boolean;setPlaying:(v:boolean)=>void;sample?:Sample }
export default function FlowPlayer({state,update,playing,setPlaying,sample}:Props){
  const fallback=state.route==='fallback';
  const steps=[
    ['상황·질문','입력 처리.'],
    ['본문 층 처리','동결 모델의 전체 본문 층 처리.'],
    ['A/B 후보 판독','최종 상태에서 A/B 점수 판독. A=Yes, B=No.'],
    ['라벨별 임계값','선택 점수와 라벨별 임계값 비교. 정답 확률과 구분.'],
    fallback?['일반 생성 전환','원래 입력 재처리·생성. 초기 판독 비용 포함.']:['JSON 조립','추가 토큰 없이 JSON 조립.'],
    ['판정 반환',fallback?'생성 결과를 JSON으로 반환. 판독 실패 시 미완료.':'조립한 JSON 반환. 형식·정답은 별도 평가.'],
  ];
  return <div>
    <div className="panel-heading"><h3>처리 경로</h3></div>
    <div className="control-row"><div className="segmented" role="group" aria-label="설명할 반환 경로">
      <button aria-pressed={!fallback} onClick={()=>update({route:'immediate',step:0,caseId:''})}>즉시 반환</button>
      <button aria-pressed={fallback} onClick={()=>update({route:'fallback',step:0,caseId:''})}>일반 생성 전환</button>
    </div></div>
    <ol className="flow-track" aria-label="판정 처리 단계">
      {steps.map(([label],index)=><li key={index}>
        <button className={state.step===index?'flow-node active':'flow-node'} aria-current={state.step===index?'step':undefined} onClick={()=>update({step:index})}>
          <strong>{label}</strong>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5" /></svg>
        </button>
      </li>)}
    </ol>
    <div className="flow-description" aria-live="polite"><span className="step-index">0{state.step+1} / 06</span><div><h4>{steps[state.step][0]}</h4><p>{steps[state.step][1]}</p></div></div>
    {sample&&<p className="sample-note">{sample.id} · 점수 {sample.score?.toFixed(4)??'없음'} · {labelText(sample.fastLabel)} → {labelText(sample.decision)}{!sample.complete?' · 미완료':''}</p>}
    <div className="playback"><div className="playback-buttons"><button className="quiet-button" aria-label="이전 단계" disabled={state.step===0} onClick={()=>update({step:state.step-1})}>이전</button><button className="solid-button" aria-label={playing?'재생 일시정지':'처리 경로 재생'} onClick={()=>{if(state.step===5)update({step:0});setPlaying(!playing);}}>{playing?'일시정지':'재생'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><button className="quiet-button" aria-label="다음 단계" disabled={state.step===5} onClick={()=>update({step:state.step+1})}>다음</button></div></div>
  </div>;
}
