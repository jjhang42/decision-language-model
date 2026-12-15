import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root=new URL('../node_modules/astro/',import.meta.url);
const pkg=JSON.parse(await readFile(new URL('package.json',root),'utf8'));
const command=new URL(typeof pkg.bin==='string'?pkg.bin:pkg.bin.astro,root);
const child=spawn(process.execPath,[fileURLToPath(command),...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,ASTRO_TELEMETRY_DISABLED:'1'}});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
