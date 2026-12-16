import { test,expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const errors=new Map<import('@playwright/test').Page,string[]>();
test.beforeEach(async({page})=>{const list:string[]=[];errors.set(page,list);page.on('pageerror',error=>list.push(error.message));await page.goto('./');});
test.afterEach(async({page})=>{expect(errors.get(page)||[]).toEqual([]);errors.delete(page);});
async function explorer(page:import('@playwright/test').Page){await page.getByRole('link',{name:'탐색',exact:true}).click();await expect(page.locator('.explorer')).toHaveAttribute('data-ready','true');}

test('renders complete manuscript and responsive public resources',async({page})=>{
 await expect(page.getByRole('heading',{level:1})).toContainText('fsat decision');
 await expect(page.locator('#abstract')).toContainText('52.10~57.34%');
 await page.getByText('인트로덕션 전문 읽기',{exact:true}).click();
 await expect(page.locator('.original-intro')).toContainText('뵘–야코피니');
 await expect(page.locator('.original-intro .footnotes')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const response=await page.request.get('data/summary.json');expect(response.status()).toBe(200);
});
test('plays and interrupts the explanation without stale steps',async({page})=>{
 await explorer(page);await page.getByRole('button',{name:'일반 생성 전환',exact:true}).click();
 await page.getByRole('button',{name:'처리 경로 재생',exact:true}).click();
 await expect(page.locator('.flow-track button[aria-current="step"]')).toHaveText('본문 층 처리',{timeout:4000});
 await page.getByRole('button',{name:'GPT-OSS 20B',exact:true}).click();
 await expect(page.getByRole('button',{name:'처리 경로 재생',exact:true})).toBeVisible();
 await expect(page.locator('.flow-track button[aria-current="step"]')).toHaveText('상황·질문');
});
test('keeps quality denominators and incomplete requests visible',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'지연·품질 비교',exact:false}).click();
 await page.getByRole('button',{name:'실험 2 · 선택적 전환',exact:true}).click();
 await expect(page.getByRole('region',{name:'정책 품질 표',exact:true})).toContainText('958 / 1,000');
 await expect(page.getByRole('region',{name:'정책 품질 표',exact:true})).toContainText('999 / 1,000');
 await page.getByRole('combobox',{name:'지연 지표',exact:true}).selectOption('p95');
 await expect(page.locator('.result-highlight')).toContainText('3.88%');
 await page.getByRole('button',{name:'GPT-OSS 20B',exact:true}).click();
 await expect(page.locator('.result-highlight')).toContainText('32.31%');
});
test('explores exact threshold grid, zero coverage and restores measured preset',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'임계값 탐색',exact:false}).click();
 await page.getByRole('combobox',{name:'Yes (A) 임계값 선택',exact:true}).selectOption('12');
 await page.getByRole('combobox',{name:'No (B) 임계값 선택',exact:true}).selectOption('12');
 await expect(page.locator('.curve-summary')).toContainText('0.00%');
 await expect(page.locator('.curve-summary .empty-value')).toHaveText(['—','—']);
 await expect(page.locator('.tab-panel[data-state="active"]')).not.toContainText(/실측 없음|추정 없음|해석 기준|측정 기준/);
 await page.getByRole('button',{name:'실험 정책으로 복원',exact:true}).click();
 await expect(page.locator('.curve-summary')).toContainText('45.20%');
 await page.getByRole('button',{name:'GPT-OSS 20B',exact:true}).click();
 await expect(page.locator('.curve-summary')).toContainText('80.50%');
 await page.getByRole('button',{name:'M · 공통 임계값',exact:true}).click();
 await expect(page.getByRole('slider',{name:'A/B 공통 임계값',exact:true})).toHaveAttribute('aria-valuetext','0.975');
});
test('selects a real case and opens its measured experiment',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'저장 사례',exact:false}).click();
 await page.getByRole('button',{name:/sp-0799/}).click();
 await expect(page.locator('.json-output')).toContainText('미완료 · JSON 미반환');
 await page.getByRole('button',{name:'실험 보기',exact:true}).click();
 await expect(page.getByRole('tab',{name:'지연·품질 비교',exact:true})).toHaveAttribute('data-state','active');
 await expect(page.getByRole('button',{name:'실험 2 · 선택적 전환',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('region',{name:'정책 품질 표',exact:true})).toContainText('999 / 1,000');
 await page.getByRole('tab',{name:'저장 사례',exact:true}).click();
 await expect(page.getByRole('button',{name:/sp-0799/})).toHaveAttribute('aria-pressed','true');
});

test('compares manuscript conditions with the matching measured latency',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'지연·품질 비교',exact:true}).click();
 await page.getByText('수치 표',{exact:true}).click();
 const table=page.getByRole('region',{name:'지연 그래프 수치 표',exact:true});
 await expect(table.getByRole('columnheader')).toHaveText(['실험 조건','로짓 계산','응답 완성','지연 (ms)']);
 const rows=table.getByRole('row');
 await expect(rows.nth(1).getByRole('rowheader')).toHaveText('①');
 await expect(rows.nth(1).getByRole('cell')).toHaveText(['전체 어휘','선택 라벨 입력 후 생성','183.57']);
 await expect(rows.nth(2).getByRole('cell')).toHaveText(['전체 어휘','JSON 조립','87.93']);
 await expect(rows.nth(3).getByRole('cell')).toHaveText(['A/B 두 토큰','JSON 조립','86.91']);
 await page.getByRole('button',{name:'GPT-OSS 20B',exact:true}).click();
 await page.getByText('수치 표',{exact:true}).click();
 await expect(rows.nth(1).getByRole('cell')).toHaveText(['전체 어휘','선택 라벨 입력 후 생성','229.35']);
 await expect(rows.nth(2).getByRole('cell')).toHaveText(['전체 어휘','JSON 조립','97.83']);
 await expect(rows.nth(3).getByRole('cell')).toHaveText(['A/B 두 토큰','JSON 조립','96.67']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('recovers case loading failure',async({page})=>{
 let first=true;await page.route('**/data/examples.json',route=>{if(first){first=false;return route.fulfill({status:503,body:'unavailable'});}return route.continue();});
 await explorer(page);await page.getByRole('tab',{name:'저장 사례',exact:false}).click();
 await expect(page.getByRole('alert')).toContainText('불러오지 못했습니다');
 await page.getByRole('button',{name:'다시 불러오기',exact:true}).click();
 await expect(page.locator('.case-detail')).toBeVisible();
});
test('restores share state, validates query and survives refresh',async({page})=>{
 await page.goto('./?model=gpt&view=thresholds&family=D&a=0.55&b=0.975&metric=p95#explore');
 await expect(page.locator('.explorer')).toHaveAttribute('data-ready','true');
 await expect(page.locator('.curve-summary')).toContainText('80.50%');
 await page.reload();await expect(page.locator('.curve-summary')).toContainText('80.50%');
 await page.goto('./?model=invalid&view=unknown&a=NaN&step=999#explore');
 await expect(page.locator('.flow-track button[aria-current="step"]')).toHaveText('상황·질문');
 await expect(page.getByRole('button',{name:'Qwen3.5-2B',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('supports keyboard and reduced motion, with no critical accessibility violations',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await explorer(page);
 await page.getByRole('tab',{name:'작동 방식',exact:false}).focus();
 await page.keyboard.press('ArrowRight');await expect(page.getByRole('tab',{name:'지연·품질 비교',exact:false})).toBeFocused();
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(results.violations).toEqual([]);
});
test('retains paper and fallback results without JavaScript',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
 await page.goto(test.info().project.use.baseURL!);
 await expect(page.locator('#abstract')).toContainText('본 연구는');
 await page.getByText('인트로덕션 전문 읽기',{exact:true}).click();await expect(page.locator('.original-intro')).toContainText('이번 연구는 네 가지');
 await page.getByText('전체 정책의 기본 결과표',{exact:true}).click();await expect(page.locator('.baseline-table')).toContainText('958');
 await context.close();
});
test('selects an observed graph point and shares the matching state',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'임계값 탐색',exact:false}).click();
 await page.locator('.recharts-scatter-symbol').first().click();
 await expect(page.getByRole('slider',{name:'Yes (A) 임계값',exact:true})).toHaveAttribute('aria-valuetext','0.55');
 await expect(page.getByRole('slider',{name:'No (B) 임계값',exact:true})).toHaveAttribute('aria-valuetext','0.55');
 await page.getByRole('combobox',{name:'곡선 오류 지표',exact:true}).selectOption('gold_risk');
 await page.getByRole('button',{name:'현재 보기 공유',exact:false}).click();
 await expect(page.locator('.explorer-status')).toContainText(/복사|링크/);
 expect(new URL(page.url()).searchParams.get('risk')).toBe('gold_risk');
 await page.reload();await expect(page.getByRole('combobox',{name:'곡선 오류 지표',exact:true})).toHaveValue('gold_risk');
});
test('supports enlarged text without document overflow',async({page})=>{
 await page.addStyleTag({content:'html{font-size:200% !important}'});
 await explorer(page);await page.getByRole('tab',{name:'임계값 탐색',exact:false}).click();
 await expect(page.getByRole('slider',{name:'Yes (A) 임계값',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('restores explorer after refreshing below an expanded introduction',async({page})=>{
 await page.getByText('인트로덕션 전문 읽기',{exact:true}).click();
 await explorer(page);await page.getByRole('button',{name:'GPT-OSS 20B',exact:true}).click();
 await page.getByRole('tab',{name:/임계값 탐색/}).click();
 await page.getByRole('combobox',{name:'Yes (A) 임계값 선택',exact:true}).selectOption('12');
 await page.reload();
 await expect(page.getByRole('slider',{name:'Yes (A) 임계값',exact:true})).toBeVisible({timeout:8000});
 await expect(page.getByRole('slider',{name:'Yes (A) 임계값',exact:true})).toHaveAttribute('aria-valuetext','0.999');
 await expect(page.getByRole('button',{name:'GPT-OSS 20B',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('keeps light and dark appearances readable across every explorer panel',async({page})=>{
 for(const colorScheme of ['light','dark'] as const){
  await page.emulateMedia({colorScheme});
  await page.getByRole('link',{name:'fsat decision language model 처음으로',exact:true}).click();
  const hero=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(hero.violations).toEqual([]);
  await explorer(page);
  expect(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(colorScheme==='dark'?'rgb(17, 17, 19)':'rgb(255, 255, 255)');
  for(const name of ['작동 방식','지연·품질 비교','임계값 탐색','저장 사례']){
   await page.getByRole('tab',{name,exact:true}).click();
   await expect(page.locator('.tab-panel[data-state="active"] h3')).toBeVisible();
   const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
   expect(result.violations).toEqual([]);
  }
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('keeps primary touch controls large and theme changes preserve selection',async({page})=>{
 await explorer(page);await page.getByRole('tab',{name:'임계값 탐색',exact:true}).click();
 await page.getByRole('combobox',{name:'Yes (A) 임계값 선택',exact:true}).selectOption('12');
 await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
 await expect(page.getByRole('slider',{name:'Yes (A) 임계값',exact:true})).toHaveAttribute('aria-valuetext','0.999');
 await page.emulateMedia({colorScheme:'light'});
 for(const control of await page.locator('.model-switch button,.explorer-tabs button,.threshold-controls select,.threshold-controls input').all()){
  expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 }
 await expect(page.getByRole('tab',{name:'임계값 탐색',exact:true})).toHaveAttribute('data-state','active');
});
