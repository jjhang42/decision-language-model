import type { ExplorerState } from '../../lib/research-types';
interface Props { state:ExplorerState;update:(p:Partial<ExplorerState>)=>void;playing:boolean;setPlaying:(v:boolean)=>void }
export default function FlowPlayer({state,update,playing,setPlaying}:Props){
  const fallback=state.route==='fallback';
  const steps=[
    '상황·질문',
    '본문 층 처리',
    'A/B 로짓 판독',
    '라벨별 임계값',
    fallback?'일반 생성 전환':'JSON 조립',
    '판정 반환',
  ];
  return <div>
    <div className="panel-heading"><h3>처리 경로</h3></div>
    <div className="control-row"><div className="segmented" role="group" aria-label="설명할 반환 경로">
      <button aria-pressed={!fallback} onClick={()=>update({route:'immediate',step:0,caseId:''})}>즉시 반환</button>
      <button aria-pressed={fallback} onClick={()=>update({route:'fallback',step:0,caseId:''})}>일반 생성 전환</button>
    </div></div>
    <ol className="flow-track" aria-label="판정 처리 단계">
      {steps.map((label,index)=><li key={index}>
        <button className={state.step===index?'flow-node active':'flow-node'} aria-current={state.step===index?'step':undefined} onClick={()=>update({step:index})}>
          <strong>{label}</strong>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5" /></svg>
        </button>
      </li>)}
    </ol>
    <p className="sr-only" aria-live="polite">{steps[state.step]}</p>
    <div className="playback"><div className="playback-buttons"><button className="quiet-button" aria-label="이전 단계" disabled={state.step===0} onClick={()=>update({step:state.step-1})}>이전</button><button className="solid-button" aria-label={playing?'재생 일시정지':'처리 경로 재생'} onClick={()=>{if(state.step===5)update({step:0});setPlaying(!playing);}}>{playing?'일시정지':'재생'} <span aria-hidden="true">{playing?'Ⅱ':'▷'}</span></button><button className="quiet-button" aria-label="다음 단계" disabled={state.step===5} onClick={()=>update({step:state.step+1})}>다음</button></div></div>
  </div>;
}
