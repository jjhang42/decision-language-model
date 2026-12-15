import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.env.PERFORMANCE_URL||'http://127.0.0.1:4322/decision-language-model/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const samples=[];
try {
  for(let run=0;run<3;run++){
    const context=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const page=await context.newPage();
    const session=await context.newCDPSession(page);
    await session.send('Network.enable');
    await session.send('Network.setCacheDisabled',{cacheDisabled:true});
    await session.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
    await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.addInitScript(()=>{
      window.__metrics={lcp:0,cls:0};
      new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__metrics.lcp=entry.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.__metrics.cls+=entry.value;}).observe({type:'layout-shift',buffered:true});
    });
    await page.goto(url,{waitUntil:'networkidle'});
    await page.waitForTimeout(1500);
    const metrics=await page.evaluate(()=>({...window.__metrics,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,overflow:document.documentElement.scrollWidth>innerWidth}));
    assert.ok(metrics.lcp>0&&metrics.lcp<=2500,`LCP ${metrics.lcp} ms`);
    assert.ok(metrics.cls<=.1,`CLS ${metrics.cls}`);
    assert.equal(metrics.overflow,false);
    samples.push(metrics);
    await context.close();
  }
} finally {await browser.close();}
const report={url,date:new Date().toISOString(),environment:'Installed Chrome, fresh context/cache disabled, 360x800, 4x CPU throttle, 150ms latency, 1.6Mbps down / 0.75Mbps up. Local server; laboratory measurement, not field Core Web Vitals.',samples};
await mkdir('.reports',{recursive:true});
await writeFile('.reports/performance.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
