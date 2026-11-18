import {spawnSync} from 'node:child_process';import {readFileSync,writeFileSync} from 'node:fs';import {resolve} from 'node:path';import {tmpdir} from 'node:os';
const base=process.env.WORDLY_URL||'http://localhost:3001';
const fixtures=readFileSync('benchmarks/context-support/urban-transport-entries.json','utf8');
const script=readFileSync('scripts/contextual-reading.playwright.js','utf8').replace('__FIXTURES__',()=>fixtures);
const path=resolve(tmpdir(),'wordly-contextual-reading.playwright.js');writeFileSync(path,script);
const cli=(...args)=>spawnSync('playwright-cli.cmd',args.map(x=>/\s/.test(x)?`"${x}"`:x),{shell:true,encoding:'utf8',windowsHide:true});
let output='';try{const opened=cli('open','--browser=msedge',base);if(opened.status!==0)throw Error(opened.stderr);output=cli('run-code','--filename',path).stdout;}finally{cli('close');}
const marker=output.indexOf('### Result');try{const report=JSON.parse(output.slice(marker).split('\n')[1]);console.log(report);process.exitCode=report.includes('FAIL')?1:0;}catch{console.log(output);process.exitCode=1;}
