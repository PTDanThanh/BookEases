import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p,root),'utf8');
test('scenario builder uses real catalog categories and distinct book slugs',()=>{
 const source=read('lib/research/scenarios.ts');
 assert.match(source,/Book\.find|clean\.filter/);
 assert.match(source,/p\.first\.slug !== p\.second\.slug/);
 assert.match(source,/sameGenre:true/);
});
test('registration uses study assignment and shows instructions',()=>{
 const source=read('components/auth/auth-form.tsx');
 assert.match(source,/<TaskInstructions taskSet=\{study\.assignment\.taskSet\}/);
});
test('endpoint fails closed if no valid scenario pair',()=>{
 const source=read('app/api/research/scenarios/route.ts');
 assert.match(source,/result\.ready\?200:503/);
 assert.match(source,/Cache-Control/);
});
