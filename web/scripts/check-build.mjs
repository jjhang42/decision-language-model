import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const web=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=resolve(web,'dist');
const html=await readFile(resolve(dist,'index.html'),'utf8');
assert.ok(html.includes('fsat decision'));
assert.ok(html.includes('많은 파운데이션 모델 연구자들은'));
assert.ok(html.includes('뵘–야코피니'));
assert.ok(html.includes('95.8%')&&html.includes('95.4%'));
assert.equal((html.match(/id="figure-[1-4]"/g)||[]).length,4);
assert.ok(!/astro-island|role="tab"|type="range"/.test(html));
assert.ok(!html.includes('근거 필요'));
assert.ok(!/__REPO_URL__|__COLAB_URL__|C:\\Users|\.\.\/\.\.\/runs\//.test(html));
const assetPaths=[...html.matchAll(/(?:src|href|component-url|renderer-url)="(\/[^"#?]+)"/g)].map(x=>x[1]);
for(const path of assetPaths){
  assert.ok(path.startsWith('/decision-language-model/'),path);
  await readFile(resolve(dist,path.replace('/decision-language-model/','')));
}
const files=await readdir(resolve(dist,'_astro'));
const js=[];
for(const file of files.filter(x=>x.endsWith('.js'))){const bytes=await readFile(resolve(dist,'_astro',file));js.push({file,bytes:bytes.length,gzip:gzipSync(bytes).length});}
const scriptPaths=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(x=>x[1]);
const inline=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('src=')).map(m=>m[2]).join('\n');
const initial=js.filter(x=>scriptPaths.some(p=>p.endsWith(x.file))).reduce((n,x)=>n+x.gzip,0)+gzipSync(inline).length;
const total=js.reduce((n,x)=>n+x.gzip,0);
assert.ok(initial<=60*1024,`Initial JS ${initial}`);
assert.ok(total<=250*1024,`All JS ${total}`);
const report={htmlBytes:Buffer.byteLength(html),initialJsGzip:initial,allJsGzip:total,files:js,assetPaths};
await mkdir(resolve(web,'.reports'),{recursive:true});await writeFile(resolve(web,'.reports/build.json'),JSON.stringify(report,null,2));
console.log(`Build verified: ${assetPaths.length} local assets; initial JS ${(initial/1024).toFixed(1)} KB gzip; all JS ${(total/1024).toFixed(1)} KB gzip.`);
