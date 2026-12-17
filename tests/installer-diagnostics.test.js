import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync} from 'node:fs';
import path from 'node:path';

test('Windows 安装器首次使用用户目录，升级保留路径、身份和发布输入', () => {
  const template = readFileSync(new URL('../scripts/installer.iss',import.meta.url),'utf8');
  const sections = template.replaceAll('\r\n','\n').split(/^\[(.+)\]$/m);
  const setup = Object.fromEntries(sections[sections.indexOf('Setup')+1]
    .split('\n').filter(line => !line.trim().startsWith(';') && line.includes('='))
    .map(line => [line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1)]));
  assert.equal(setup.DefaultDirName, '{localappdata}\\Programs\\Yorushika Player');
  assert.equal(setup.UsePreviousAppDir, 'yes');
  assert.equal(setup.DisableDirPage, 'no');
  assert.equal(setup.AppId, '{{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}');
  assert.equal(setup.PrivilegesRequired, 'lowest');
  assert.equal(setup.OutputDir, '..\\release');
  assert.equal(setup.OutputBaseFilename, '{#ReleaseName}-setup');
  assert.ok(sections[sections.indexOf('Files')+1].includes('..\\release\\{#ReleaseName}-win-x64\\*'));
  assert.doesNotMatch(template, /DirExists\('(?:[a-z]):/i);
});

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
