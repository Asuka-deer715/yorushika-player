import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {createFirstLaunch}=require('../src/main/window/first-launch.cjs');

test('新用户启动显示引导，中断后保留，完成后不再展示', () => {
  const base=path.resolve('.runtime');mkdirSync(base,{recursive:true});const dir=mkdtempSync(path.join(base,'first-guide-'));
  try {
    assert.equal(createFirstLaunch(dir,true).pending(),true);
    writeFileSync(path.join(dir,'library.sqlite'),'existing database');
    const interrupted=createFirstLaunch(dir,true);assert.equal(interrupted.pending(),true);
    interrupted.complete();assert.equal(createFirstLaunch(dir,true).pending(),false);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test('已有曲库的用户和开发环境不会自动触发首次引导', () => {
  const base=path.resolve('.runtime');mkdirSync(base,{recursive:true});const dir=mkdtempSync(path.join(base,'first-guide-existing-'));
  try {
    writeFileSync(path.join(dir,'library.sqlite'),'existing database');
    assert.equal(createFirstLaunch(dir,true).pending(),false);
    assert.equal(createFirstLaunch(dir,false).pending(),false);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
