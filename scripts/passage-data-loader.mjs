import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {resolve as resolveTS} from './ts-loader.mjs';
export async function resolve(specifier,context,next){
 if(specifier==='@/data/urban-transport')return {url:new URL('../src/data/urban-transport.tsx',import.meta.url).href,shortCircuit:true};
 if(specifier.startsWith('@/')&&specifier.endsWith('.json'))return {url:new URL('../src/'+specifier.slice(2),import.meta.url).href,shortCircuit:true};
 return resolveTS(specifier,context,next);
}
export async function load(url,context,next){
 if(url.endsWith('.tsx'))return {format:'module',source:ts.transpileModule(await readFile(new URL(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText,shortCircuit:true};
 if(url.startsWith('file:')&&url.endsWith('.json'))return {format:'module',source:'export default '+await readFile(new URL(url),'utf8'),shortCircuit:true};
 return next(url,context);
}
