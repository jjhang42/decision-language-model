import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { MotionConfig, LazyMotion, domAnimation, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import FlowPlayer from './explorer/FlowPlayer';
import { base, policy } from '../lib/research-data';
import { initialState, parseState, serializeState, switchModel } from '../lib/explorer-state';
import type { Cases, ExplorerState, Sample, View } from '../lib/research-types';

const ResultsPanel = lazy(() => import('./explorer/ResultsPanel'));
const ThresholdExplorer = lazy(() => import('./explorer/ThresholdExplorer'));
const CaseViewer = lazy(() => import('./explorer/CaseViewer'));
const views: [View,string,string][] = [['flow','작동 방식','01'],['results','지연·품질 비교','02'],['thresholds','문턱 탐색','03'],['cases','저장 사례','04']];

export default function ResearchExplorer() {
  const [state,setState]=useState<ExplorerState>(initialState);
  const [ready,setReady]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [cases,setCases]=useState<Cases|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [shareStatus,setShareStatus]=useState('');
  const [shareLink,setShareLink]=useState('');
  const request=useRef<AbortController|null>(null);
  const reduceMotion=useReducedMotion();

  useEffect(()=>{
    setState(parseState(window.location.search));setReady(true);
    const restore=()=>{setState(parseState(window.location.search));setPlaying(false);};
    window.addEventListener('popstate',restore);
    return()=>window.removeEventListener('popstate',restore);
  },[]);
  useEffect(()=>{
    if(ready) window.history.replaceState(null,'',`${window.location.pathname}?${serializeState(state)}${window.location.hash}`);
  },[state,ready]);
  useEffect(()=>{if(reduceMotion)setPlaying(false);},[reduceMotion]);
  useEffect(()=>{
    if(!playing||state.view!=='flow')return;
    const timer=window.setInterval(()=>setState(old=>{
      if(old.step>=5){setPlaying(false);return old;}
      return {...old,step:old.step+1};
    }),1200);
    return()=>window.clearInterval(timer);
  },[playing,state.view]);
  const update=useCallback((patch:Partial<ExplorerState>)=>{
    setPlaying(false);setShareStatus('');setState(old=>({...old,...patch}));
  },[]);
  const loadCases=useCallback(async()=>{
    if(request.current)return;
    const controller=new AbortController();request.current=controller;
    setLoading(true);setError('');
    try{
      const response=await fetch(`${base}data/examples.json`,{signal:controller.signal});
      if(!response.ok)throw new Error('사례 데이터를 불러오지 못했습니다.');
      const payload=await response.json();
      if(!Array.isArray(payload.qwen)||!Array.isArray(payload.gpt))throw new Error('사례 데이터 형식을 확인할 수 없습니다.');
      setCases(payload);
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'데이터를 불러오지 못했습니다.');}
    finally{request.current=null;setLoading(false);}
  },[]);
  useEffect(()=>{
    if(ready&&(state.view==='cases'||state.caseId)&&!cases&&!error)void loadCases();
  },[state.view,state.caseId,ready,cases,error,loadCases]);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{
    if(cases&&state.view==='cases'&&!cases[state.model].some(x=>x.id===state.caseId)){
      setState(old=>({...old,caseId:cases[old.model][0]?.id||''}));
    }else if(cases&&state.caseId&&!cases[state.model].some(x=>x.id===state.caseId)){
      setState(old=>({...old,caseId:''}));
    }
  },[cases,state.caseId,state.model,state.view]);
  const activeCase=state.caseId?cases?.[state.model].find(x=>x.id===state.caseId):undefined;
  const inspect=(sample:Sample)=>update({view:'flow',caseId:sample.id,route:sample.route,step:sample.route==='fallback'?4:2});
  const share=async()=>{
    const url=`${window.location.origin}${window.location.pathname}?${serializeState(state)}#explore`;
    setShareLink(url);
    try{await navigator.clipboard.writeText(url);setShareStatus('현재 보기 링크를 복사했습니다.');}
    catch{setShareStatus('아래 링크를 복사해 주세요.');}
  };
  return <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation} strict>
    <div className="explorer" data-ready={ready?'true':'false'}>
      <div className="explorer-top">
        <div className="model-switch" role="group" aria-label="모델 선택">
          {(['qwen','gpt'] as const).map(model=><button key={model} aria-pressed={state.model===model} onClick={()=>{setState(old=>switchModel(old,model));setPlaying(false);setShareStatus('');}}>{policy[model].name}</button>)}
        </div>
        <button className="share-button" onClick={share}>현재 보기 공유 <span aria-hidden="true">↗</span></button>
      </div>
      <Tabs.Root value={state.view} onValueChange={value=>update({view:value as View})}>
        <Tabs.List className="explorer-tabs" aria-label="연구 탐색 탭">
          {views.map(([value,label,index])=><Tabs.Trigger key={value} value={value}><span>{index}</span>{label}</Tabs.Trigger>)}
        </Tabs.List>
        <div className="explorer-body">
          {views.map(([view])=><Tabs.Content key={view} value={view} className="tab-panel">
            <m.div key={`${view}-${state.model}`} initial={reduceMotion?false:{opacity:0}} animate={{opacity:1}} transition={{duration:0.15}}>
              <Suspense fallback={<p className="loading" role="status">탐색기를 불러오는 중입니다…</p>}>
                {view==='flow'&&<FlowPlayer state={state} update={update} playing={playing} setPlaying={setPlaying} sample={activeCase} />}
                {view==='results'&&<ResultsPanel state={state} update={update} />}
                {view==='thresholds'&&<ThresholdExplorer state={state} update={update} />}
                {view==='cases'&&<CaseViewer model={state.model} selectedId={state.caseId} samples={cases?.[state.model]||[]} loading={loading} error={error} retry={loadCases} select={id=>update({caseId:id})} inspect={inspect} />}
              </Suspense>
            </m.div>
          </Tabs.Content>)}
        </div>
      </Tabs.Root>
      <div className="explorer-status" aria-live="polite">{shareStatus}{shareLink&&shareStatus.includes('아래')&&<input aria-label="현재 보기 링크" readOnly value={shareLink} onFocus={e=>e.currentTarget.select()} />}</div>
      <div className="explorer-foot"><span className="status-dot" aria-hidden="true" />저장된 실험 데이터 탐색 · 새로운 GPU 추론을 실행하지 않습니다.</div>
    </div>
  </LazyMotion></MotionConfig>;
}
