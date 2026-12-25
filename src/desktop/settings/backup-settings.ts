import { collectBackupSettings, mergeBackupSettings, type BackupPreview } from '../../shared/collection-backup.js';
import { interfaceLanguage, t } from '../localization/i18n.js';

function copy(zh:string,ja:string,en:string){
  const language=interfaceLanguage();
  return language==='ja'?ja:language==='en'?en:t(zh);
}

export function mountBackupSettings(host:HTMLElement){
  const api=window.collectionBackup;
  if(!api)return;
  const section=document.createElement('section');
  section.dataset.collectionBackup='';
  const row=document.createElement('div');
  row.className='setting';
  const label=document.createElement('span');
  label.textContent=copy('资料备份与迁移','データのバックアップと移行','Backup & migration');
  const detail=document.createElement('small');
  detail.textContent=copy(
    '备份歌单、收藏、歌词书签、校准和主题。包含文件路径，不含音视频、封面或登录凭据。',
    'プレイリスト、お気に入り、歌詞のしおり・タイミング、テーマとファイルパスを保存。メディア、カバー、ログイン情報は含みません。',
    'Save playlists, favorites, lyric bookmarks, timing, themes and file paths. No media, covers or sign-in details.');
  const status=document.createElement('small');
  status.setAttribute('role','status');
  label.append(detail,status);
  const controls=document.createElement('div'),preview=document.createElement('div');
  controls.className='row-actions';
  row.append(label,controls);section.append(row,preview);host.append(section);
  let busy=false;
  const useStyle=document.createElement('input');
  useStyle.type='checkbox';

  function button(title:string,action:()=>Promise<void>,disabled=false){
    const el=document.createElement('button');
    el.type='button';el.className='quiet';el.textContent=title;el.disabled=disabled;
    el.onclick=async()=>{
      if(busy)return;
      busy=true;
      const active=Array.from(section.querySelectorAll<HTMLButtonElement>('button:enabled'));
      active.forEach(b=>b.disabled=true);
      status.textContent=copy('正在处理…','処理中…','Working…');
      try{
        await action();
        if(status.textContent===copy('正在处理…','処理中…','Working…'))status.textContent='';
      }catch{
        status.textContent=copy('未完成。请检查备份格式、文件夹或可用空间，导出时请使用新文件名。',
          '失敗しました。形式、フォルダー、空き容量を確認し、保存時は新しい名前を使ってください。',
          'Check the backup format, folder and free space. Use a new file name when saving.');
      }finally{
        active.forEach(b=>b.disabled=false);
        busy=false;
      }
    };
    return el;
  }

  function render(p:BackupPreview){
    preview.replaceChildren();
    const summary=document.createElement('div');
    summary.className='setting';
    const text=document.createElement('span');
    text.textContent=copy('恢复预览','復元プレビュー','Restore preview');
    const counts=document.createElement('small');
    counts.textContent=[
      [copy('歌单','プレイリスト','Playlists'),p.playlists],[copy('喜欢','好きな曲','Liked'),p.likes],
      [copy('专辑','アルバム','Albums'),p.albums],[copy('书签','しおり','Bookmarks'),p.bookmarks],
      [copy('校准','タイミング','Timing'),p.timings],[copy('自定义主题','カスタムテーマ','Custom themes'),p.themes],
    ].map(([key,value])=>key+' '+value).join(' · ');
    const hint=document.createElement('small');
    const conflicts=p.existing?copy('已有 '+p.existing+' 份同一歌单。','既存プレイリスト：'+p.existing+' 件。',p.existing+' existing playlists. '):'';
    hint.textContent=conflicts+copy(
      '同一歌单只追加缺少的歌曲，冲突保留本机数据。请选择搬迁后的对应文件夹，文件齐全后才能合并。',
      '既存のデータを優先し、同じプレイリストには不足分のみ追加します。すべてのファイルが揃う移行先を指定してください。',
      'Keep local data and append missing tracks to existing playlists. Choose matching folders; all referenced files must be present.');
    text.append(counts,hint);
    if(p.roots.length===0)hint.textContent=conflicts+copy(
      '只添加缺少的内容，冲突保留本机数据。','不足分のみ追加し、既存データを優先します。','Only add missing items. Local data takes precedence.');
    summary.append(text);preview.append(summary);
    p.roots.forEach((root,i)=>{
      const line=document.createElement('div');
      line.className='setting';
      const source=document.createElement('span');
      source.style.overflowWrap='anywhere';
      source.textContent=root.label+' ('+root.count+')';
      if(root.selected){
        const folder=document.createElement('small');
        folder.textContent='→ '+root.selected+' · '+(root.missing?
          copy('未找到 ','見つからないファイル ','Not found: ')+root.missing:
          copy('全部匹配','一致','All matched'));
        source.append(folder);
      }
      line.append(source,button(copy('选择文件夹','フォルダーを選択','Choose folder'),async()=>{
        const result=await api!.map(p.token,i);
        if(result)render(result);
      }));
      preview.append(line);
    });
    const footer=document.createElement('div'),style=document.createElement('label'),actions=document.createElement('div');
    footer.className='setting';actions.className='row-actions';
    style.append(useStyle,' '+copy('采用备份中的主题、字体和颜色','テーマ・フォント・配色も適用する','Apply saved theme, fonts and colors'));
    actions.append(button(copy('取消','キャンセル','Cancel'),async()=>{
      await api!.discard(p.token);
      preview.replaceChildren();
    }),button(copy('确认合并','統合する','Merge'),async()=>{
      const settings=await api!.prepare(p.token);
      try{
        await mergeBackupSettings(localStorage,settings,useStyle.checked,()=>api!.commit(p.token));
      }catch(error){
        await api!.discard(p.token);preview.replaceChildren();throw error;
      }
      preview.replaceChildren();
      window.dispatchEvent(new Event('bookmarks-changed'));
      status.textContent=copy('已合并。重新载入后生效，当前播放会中断。','統合しました。再読み込みで反映され、再生が停止します。','Merged. Reload to apply; this interrupts playback.');
      controls.replaceChildren(button(copy('重新载入','再読み込み','Reload'),async()=>location.reload()));
    },!p.canApply));
    footer.append(style,actions);preview.append(footer);
  }

  controls.append(button(copy('导出备份','保存','Export'),async()=>{
    if(await api.save(collectBackupSettings(localStorage)))
      status.textContent=copy('备份已保存。','保存しました。','Backup saved.');
  }),button(copy('恢复备份','復元','Restore'),async()=>{
    const data=await api.open();
    if(data){useStyle.checked=false;render(data);}
  }));
}