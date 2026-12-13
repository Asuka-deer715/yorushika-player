import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import path from 'node:path';

test('Windows 诊断工具筛选安装错误，报告不泄露用户路径', {skip: process.platform !== 'win32'}, () => {
  const compiler = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  const dir = path.resolve('.runtime', 'installer-diagnostics-test');
  mkdirSync(dir, {recursive:true});
  const out = path.join(dir, 'diagnostics-test.exe');
  const env = {...process.env, TEMP:dir, TMP:dir};
  const built = spawnSync(compiler, ['/nologo','/target:winexe','/codepage:65001','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',`/out:${out}`,path.resolve('scripts/installer-diagnostics.cs')], {encoding:'utf8',env});
  assert.equal(built.status, 0, built.stdout + built.stderr);
  const checked = spawnSync(out, ['--self-test'], {encoding:'utf8',env,timeout:10000});
  assert.equal(checked.status, 0, checked.stdout + checked.stderr);
});
