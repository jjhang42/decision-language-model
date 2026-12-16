import { test,expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const errors=new Map<import('@playwright/test').Page,string[]>();
test.beforeEach(async({page})=>{const list:string[]=[];errors.set(page,list);page.on('pageerror',error=>list.push(error.message));await page.goto('./');});
test.afterEach(async({page})=>{expect(errors.get(page)||[]).toEqual([]);errors.delete(page);});

test('reads the manuscript and retains the four research questions',async({page})=>{
 await expect(page.getByRole('heading',{level:1})).toContainText('fsat decision');
 await expect(page.getByRole('region',{name:'범용 LLM으로 빠른의사판단모델(jev)를 구현할 수 있을까?',exact:true}).getByRole('listitem')).toHaveCount(4);
 await expect(page.locator('#abstract')).toContainText('52.10~57.34%');
 await page.getByText('인트로덕션 전문 읽기',{exact:true}).click();
 await expect(page.locator('.original-intro')).toContainText('뵘–야코피니');
 await expect(page.locator('.original-intro .footnotes')).toBeVisible();
 const response=await page.request.get('data/summary.json');expect(response.status()).toBe(200);
 await expect(page.locator('#resources .resource-links a')).toHaveCount(2);
 await expect(page.getByRole('link',{name:'보고서',exact:true})).toHaveAttribute('href',/assets\/report\.pdf$/);
 await expect(page.getByRole('link',{name:'코드',exact:true})).toHaveAttribute('href','https://github.com/jjhang42/decision-language-model');
});

test('shows four original figures with no explorer controls',async({page})=>{
 await page.getByRole('link',{name:'결과',exact:true}).click();
 const results=page.getByRole('region',{name:'연구 결과',exact:true});
 await expect(results.getByRole('figure')).toHaveCount(4);
 await expect(results.locator('button,input,select,a,details,[role="tab"]')).toHaveCount(0);
 await expect(page.locator('astro-island')).toHaveCount(0);
 for(const img of await results.getByRole('img').all()){
  await img.scrollIntoViewIfNeeded();await expect(img).toBeVisible();
  await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  expect(await img.getAttribute('alt')).toBeTruthy();
  expect(await img.evaluate(el=>Math.abs(el.getBoundingClientRect().width/el.getBoundingClientRect().height-(el as HTMLImageElement).naturalWidth/(el as HTMLImageElement).naturalHeight))).toBeLessThan(.01);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('keeps figures accessible in both themes and enlarged text',async({page})=>{
 for(const colorScheme of ['light','dark'] as const){
  await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
  await page.getByRole('link',{name:'결과',exact:true}).click();
  await expect(page.locator('.figure-image').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
  const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations).toEqual([]);
 }
 await page.addStyleTag({content:'html{font-size:200% !important}'});
 await expect(page.getByText('그림 4. 선택적 전환의 품질·지연',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('shows manuscript and all figures without JavaScript',async({browser})=>{
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();await page.goto(test.info().project.use.baseURL!);
 await page.getByText('인트로덕션 전문 읽기',{exact:true}).click();await expect(page.locator('.original-intro')).toContainText('이번 연구는 네 가지');
 await page.getByRole('link',{name:'결과',exact:true}).click();
 for(const img of await page.locator('#explore img').all()){
  await img.scrollIntoViewIfNeeded();await expect.poll(()=>img.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
 await context.close();
});

test('opens static results from old shared links and supports keyboard reading',async({page})=>{
 await page.goto('./?model=qwen&view=thresholds&experiment=policy&a=0.8&b=0.65&case=sp-0042#explore');
 await expect(page.getByRole('heading',{name:'연구 결과',exact:true})).toBeVisible();await page.reload();await expect(page.locator('#explore figure')).toHaveCount(4);
 await page.getByRole('link',{name:'READ',exact:true}).focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/#abstract$/);
 await page.locator('#intro-full > summary').focus();await page.keyboard.press('Enter');await expect(page.locator('.original-intro')).toBeVisible();
});
