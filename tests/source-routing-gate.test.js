import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';

test('Python音源门禁拒绝顺位硬编码、本地同名吸附和专辑入口绕行，失败标准输出仅no',()=>{
 const script=`import importlib.util, pathlib, io, contextlib, sys
p=pathlib.Path('scripts/check_source_routing.py')
s=importlib.util.spec_from_file_location('routing_gate',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
t={n:(m.ROOT/'src/desktop'/n).read_text(encoding='utf-8') for n in m.TARGETS}
assert not m.check_static(t)
bad=dict(t);bad['online/source-recovery.ts']+="\\nconst order=['netease','qq'];";assert m.check_static(bad)
bad=dict(t);bad['online/source-recovery.ts']=bad['online/source-recovery.ts'].replace('related.includes(row.id)','row.name===item.name');assert m.check_static(bad)
bad=dict(t);bad['app.ts']=bad['app.ts'].replace("id:'catalog-audio:'+title","id:'netease:123'");assert m.check_static(bad)
m.run=lambda command,label,failures:failures.append('injected failure')
sys.argv=['check_source_routing.py'];output=io.StringIO()
with contextlib.redirect_stdout(output):code=m.main()
assert code==1 and output.getvalue()=='no\\n'
print('ok')
`;
 assert.equal(execFileSync('python',['-c',script],{encoding:'utf8',timeout:10000}).trim(),'ok');
});
