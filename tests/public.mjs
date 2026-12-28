import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const git=(...args)=>execFileSync('git',args,{maxBuffer:64*1024*1024});
const files=git('ls-files','-z').toString().split('\0').filter(Boolean);
const read=p=>git('show',':'+p);
const catalog=JSON.parse(read('sheetMusic/catalog.json'));
const approved=JSON.parse(read('tests/assets.json'));
const scores=new Set();
for(const score of catalog){
  assert.equal(score.license,'CC0-1.0');
  assert.match(score.source,/^Mutopia /);
  assert.match(score.edition,/1[678]\d\d/);
  assert.match(score.play,/^play\/[a-z0-9_-]+\.mid$/i);
  scores.add('sheetMusic/'+score.play);
}
assert.equal(scores.size,catalog.length);
for(const p of files){
  assert(p==='venues/vendor/lightDesigner/layout.js'||!/(^|\/)(studio|captures|recordings|songs|private|layout)([.\/]|$)/i.test(p),p);
  if(p.endsWith('.mid'))assert(scores.has(p),p);
  if(approved[p]){
    assert.equal(createHash('sha256').update(read(p)).digest('hex'),approved[p],p);
  }else{
    assert(/\.(?:m?js|html|css|md|txt|json|LICENSE|gitignore|nojekyll)$/.test(p),p);
    const text=read(p).toString();
    if(!p.startsWith('tests/'))assert(!/\/Users\/|\/captures\/|\/studio\/|vocalCoach\/|data:audio\//i.test(text),p);
  }
}
for(const p of [...scores,...Object.keys(approved)])assert(files.includes(p),p);
assert(!git('ls-files','-s').toString().match(/^(120000|160000)/m));
console.log('Checked',files.length,'files and',scores.size,'scores');
