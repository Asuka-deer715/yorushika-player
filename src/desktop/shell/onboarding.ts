import { recordGuideExit } from './theme-hint.js';
import { interfaceLanguage, t } from '../localization/i18n.js';

type GuideCopy = readonly [chinese: string, japanese: string, english: string];
const guideText = ([zh, ja, en]: GuideCopy): string => {
  const language = interfaceLanguage();
  return language === 'ja' ? ja : language === 'en' ? en : t(zh);
};

interface TourStep {
  selector: string;
  title: GuideCopy;
  body: GuideCopy;
  placement?: 'right' | 'bottom' | 'top' | 'left';
}

const TOUR_STEPS: ReadonlyArray<TourStep> = [
  {
    selector: '.profile-avatar-button',
    title: ["个人主页与头像", "プロフィールとアイコン", "Profile and avatar"],
    body: ["左键点击左上角头像进入「我的个人主页」，统一查看你的私人歌单、听歌概览与多平台账号状态；右键头像可随时更换头像或管理主页。", "左上のアイコンをクリックすると、マイプレイリスト、リスニングの概要、各サービスのアカウントを確認できます。右クリックでアイコンの変更やプロフィールの管理ができます。", "Click the avatar in the upper-left to view your private playlists, listening activity, and connected accounts. Right-click it to change your avatar or manage your profile."],
    placement: 'bottom',
  },
  {
    selector: '#search-toggle',
    title: ["全局歌曲搜索", "楽曲の横断検索", "Search songs"],
    body: ["点击这枚夜鹿之眼，即可一键检索本地曲库与网易云、QQ 音乐、酷狗在线歌曲。", "ヨルシカの目のアイコンから、ローカルライブラリと網易雲音楽、QQ 音楽、酷狗音楽の楽曲をまとめて検索できます。", "Click the Yorushika eye icon to search your local library and tracks on NetEase Cloud Music, QQ Music, and KuGou."],
    placement: 'bottom',
  },
  {
    selector: '#settings',
    title: ["专属主题与个性化设置", "テーマと表示設定", "Themes and appearance"],
    body: ["先来认识设置入口：这里可切换「春泥棒」「雨与卡布奇诺」「蓝调夜色」「負け犬にアンコールはいらない」「原稿墨流」等氛围主题，并自定义歌词字号与语言。", "まずは設定の入口です。「春泥棒」「雨とカプチーノ」「ブルーナイト」「負け犬にアンコールはいらない」「原稿インクフロー」などのテーマ切り替えや、歌詞サイズ・言語の調整ができます。", "Here is Settings: switch between themes such as Spring Thief, Rain and Cappuccino, Blue Night, No Encore for the Losers, and Manuscript Inkflow, and adjust lyric size and language."],
    placement: 'bottom',
  },
  {
    selector: '#navigation button[data-route="home"]',
    title: ["首页与「留住那一句」", "ホームと歌詞ブックマーク", "Home and lyric bookmarks"],
    body: ["集中展示最近常听、音源状态与你收藏的歌词书签；点击书签可直接跳到那一句继续聆听。", "よく聴く曲、音源の状態、保存した歌詞をまとめて確認できます。ブックマークを選ぶと、その一節から聴けます。", "See frequently played tracks, source availability, and saved lyrics in one place. Select a lyric bookmark to jump to that line."],
    placement: 'right',
  },
  {
    selector: '#navigation button[data-route="catalog"]',
    title: ["专辑与作品目录", "アルバムと作品一覧", "Albums and discography"],
    body: ["按发行时间线或卡片浏览夜鹿全部专辑与单曲，点开即可查看曲目与关联版本。", "タイムラインやカードでヨルシカのアルバムとシングルを閲覧できます。作品を開くと、収録曲や関連バージョンを確認できます。", "Browse Yorushika albums and singles on the release timeline or in a card view. Open a release to see its tracks and related versions."],
    placement: 'right',
  },
  {
    selector: '#navigation .open-atlas',
    title: ["作品图录", "作品図録", "Works Atlas"],
    body: ["翻看每首歌的插画与注解，听歌拾得篇章。切到「故事时间线」，可以读创作者访谈，也可以写下自己的故事。", "楽曲ごとのイラストや解説を読めます。「ストーリータイムライン」に切り替えると、制作者のインタビューを読んだり、自分の物語を書いたりできます。", "Explore illustrations and notes for each song. Switch to the Story Timeline to read creator interviews or write a story of your own."],
    placement: 'right',
  },
  {
    selector: '#navigation button[data-route="videos"]',
    title: ["MV 与现场放映厅", "MV・ライブ上映室", "Music videos and live performances"],
    body: ["以胶片放映厅形式管理与播放本地 MV、Live 现场及官方视频。", "フィルム上映室で、手持ちの MV やライブ映像、公式動画を管理・再生できます。", "Organize and play local music videos, live performances, and official videos in the screening room."],
    placement: 'right',
  },
  {
    selector: '#navigation button[data-route="playlists"]',
    title: ["我的歌单 · 文学书册", "マイプレイリストの本棚", "Playlist bookshelf"],
    body: ["支持「书册」与「书脊」双视图整理私藏歌单，可拖拽排书、悬停预览曲目，点击末尾虚线书即可新编一册。", "「本」と「背表紙」の表示を切り替えられます。ドラッグで並べ替え、カーソルを重ねて曲目を確認し、末尾の点線の本から新規作成できます。", "Switch between book and spine views. Drag books to reorder them, hover to preview their tracks, or click the outlined book at the end to create a playlist."],
    placement: 'right',
  },
  {
    selector: '#navigation button[data-route="online"]',
    title: ["在线音源与多平台账号", "オンライン音源とアカウント", "Online sources and accounts"],
    body: ["登录网易云、QQ 音乐、酷狗或 B 站账号并调整优先级；本地文件可在上方的「导入与整理」中统一管理。", "網易雲音楽、QQ 音楽、酷狗音楽、Bilibili にログインし、音源の優先順位を設定できます。手持ちのファイルは上の「インポートと整理」で管理できます。", "Sign in to NetEase Cloud Music, QQ Music, KuGou, or Bilibili and set your source priority. Manage local files from Import & Organize above."],
    placement: 'right',
  },
  {
    selector: '#navigation button[data-route="gallery"]',
    title: ["美术馆画廊", "アートギャラリー", "Art gallery"],
    body: ["按原比例错落挂墙收藏官方封面、同人图与展览画作，点开即可进入暗房「凝视」大图模式。", "公式ジャケットやファンアート、展示作品を元の比率で壁に並べられます。画像を選ぶと、暗室で大きく表示できます。", "Arrange official covers, fan art, and exhibition pieces on the gallery wall at their original proportions. Select an image for a larger view in the darkroom."],
    placement: 'right',
  },
  {
    selector: '#listen-together-toggle',
    title: ["一起听与精简小窗", "一緒に聴く・ミニプレーヤー", "Listen Together and Mini Player"],
    body: ["可创建或加入房间与好友实时同步切歌；右侧「精简」按钮可切换为轻量悬浮播放窗。", "ルームを作成または参加して、友達と曲の切り替えを同期できます。右側のミニプレーヤーボタンで、小さなフローティングウィンドウに切り替えられます。", "Create or join a room to keep track changes in sync with friends. Use the Mini Player button on the right to switch to a compact floating window."],
    placement: 'bottom',
  },
  {
    selector: '#open-player',
    title: ["进入沉浸播放页", "没入再生画面", "Immersive playback"],
    body: ["点击左下角封面展开完整播放页；右上角模式钮可切换「默认 / 故事 / 窗边 / 胶片 / 墨流」等主题专属沉浸场景。", "左下のジャケットをクリックすると、再生画面が開きます。右上のモードボタンで、標準、ストーリー、車窓、フィルム、インクフローなど、テーマに応じたシーンを選べます。", "Click the cover in the lower-left to open the full player. Use the mode button in the upper-right to choose a scene available for your theme, such as Story, Train Window, Film, or Inkflow."],
    placement: 'top',
  },
];

/**
 * 交互式界面功能聚焦导览（Spotlight Tour）：
 * 新用户首次启动自动展示，其他时候可由设置手动打开；
 * 实时高亮真实功能入口并附带指向说明卡，支持键盘方向键与 Esc。
 */
export function showOnboarding(persist = true, onComplete?: () => void): void {
  if (document.querySelector('.tour-root')) return;

  // 过滤当前窗口中真实存在且可见的功能入口
  const activeSteps = TOUR_STEPS.filter(step => {
    const el = document.querySelector<HTMLElement>(step.selector);
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
  if (!activeSteps.length) return;

  let index = 0;

  const root = document.createElement('div');
  root.className = 'tour-root';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', guideText(['界面功能引导', '操作ガイド', 'Interface guide']));

  const spotlight = document.createElement('div');
  spotlight.className = 'tour-spotlight';

  const card = document.createElement('div');
  card.className = 'tour-card';

  const kicker = document.createElement('div');
  kicker.className = 'tour-kicker';
  const title = document.createElement('h3');
  title.className = 'tour-title';
  const body = document.createElement('p');
  body.className = 'tour-body';

  const footer = document.createElement('div');
  footer.className = 'tour-actions';
  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'quiet tour-skip';
  skipBtn.textContent = guideText(['跳过', 'スキップ', 'Skip']);

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'quiet';
  prevBtn.textContent = guideText(['上一步', '戻る', 'Back']);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'primary';

  // 提前取消引导时的轻量软提示条：避免误点跳过或 Esc 直接关闭
  const exitPrompt = document.createElement('div');
  exitPrompt.className = 'tour-exit-prompt';
  exitPrompt.hidden = true;
  const exitText = document.createElement('p');
  exitText.className = 'tour-exit-text';
  exitText.textContent = guideText([
    '还没看完引导，确定先跳过吗？稍后可在「设置 → 界面引导」随时重看。',
    'ガイドがまだ途中ですが、スキップしますか？あとで「設定 → 操作ガイド」からいつでも見直せます。',
    'Leave the guide early? You can reopen it anytime from Settings → Interface Guide.',
  ]);
  const exitActions = document.createElement('div');
  exitActions.className = 'tour-exit-actions';
  const keepBtn = document.createElement('button');
  keepBtn.type = 'button';
  keepBtn.className = 'primary';
  keepBtn.textContent = guideText(['继续看看', '続ける', 'Keep viewing']);
  const confirmSkipBtn = document.createElement('button');
  confirmSkipBtn.type = 'button';
  confirmSkipBtn.className = 'quiet';
  confirmSkipBtn.textContent = guideText(['仍要跳过', 'スキップする', 'Skip anyway']);
  exitActions.append(keepBtn, confirmSkipBtn);
  exitPrompt.append(exitText, exitActions);

  footer.append(skipBtn, prevBtn, nextBtn);
  card.append(kicker, title, body, exitPrompt, footer);
  root.append(spotlight, card);
  document.body.append(root);

  const showExitPrompt = () => {
    exitPrompt.hidden = false;
    requestAnimationFrame(position);
    keepBtn.focus();
  };
  const hideExitPrompt = () => {
    exitPrompt.hidden = true;
    requestAnimationFrame(position);
    nextBtn.focus();
  };

  const cleanup = (skipped = false) => {
    if (persist) {
      recordGuideExit(localStorage, !!onComplete, skipped);
      localStorage.setItem('onboarding-complete', 'true');
    }
    window.removeEventListener('resize', position);
    window.removeEventListener('keydown', onKeyDown, true);
    root.remove();
    onComplete?.();
  };

  const position = () => {
    const step = activeSteps[index];
    const target = document.querySelector<HTMLElement>(step.selector);
    if (!target) return;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    const r = target.getBoundingClientRect();
    const pad = 6;
    const sx = Math.max(4, r.left - pad);
    const sy = Math.max(4, r.top - pad);
    const sw = Math.min(window.innerWidth - 8, r.width + pad * 2);
    const sh = Math.min(window.innerHeight - 8, r.height + pad * 2);

    spotlight.style.left = `${sx}px`;
    spotlight.style.top = `${sy}px`;
    spotlight.style.width = `${sw}px`;
    spotlight.style.height = `${sh}px`;

    // 计算说明卡位置并自动钳制在视口安全范围内，避免溢出裁切
    const cardW = card.offsetWidth || 320;
    const cardH = card.offsetHeight || 176;
    const gap = 16;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let cx = sx + sw + gap;
    let cy = sy;

    if (step.placement === 'bottom') {
      cx = sx + sw / 2 - cardW / 2;
      cy = sy + sh + gap;
    } else if (step.placement === 'top') {
      cx = sx;
      cy = sy - cardH - gap;
    } else if (step.placement === 'left') {
      cx = sx - cardW - gap;
      cy = sy;
    } else {
      // 默认优先放右侧，空间不足自动折到下方或左侧
      if (cx + cardW > vw - 16) {
        cx = sx - cardW - gap;
      }
      if (cx < 16) {
        cx = sx;
        cy = sy + sh + gap;
      }
    }

    cx = Math.max(16, Math.min(vw - cardW - 16, cx));
    cy = Math.max(16, Math.min(vh - cardH - 16, cy));
    card.style.left = `${Math.round(cx)}px`;
    card.style.top = `${Math.round(cy)}px`;
  };

  const render = () => {
    exitPrompt.hidden = true;
    const step = activeSteps[index];
    kicker.textContent = `${guideText(['引导', 'ガイド', 'Guide'])} · ${String(index + 1).padStart(2, '0')} / ${String(activeSteps.length).padStart(2, '0')}`;
    title.textContent = guideText(step.title);
    body.textContent = guideText(step.body);
    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === activeSteps.length - 1 ? guideText(['完成', '完了', 'Done']) : guideText(['下一步', '次へ', 'Next']);
    requestAnimationFrame(position);
    nextBtn.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!exitPrompt.hidden) hideExitPrompt();
      else showExitPrompt();
    } else if (event.key === 'ArrowRight' && exitPrompt.hidden) {
      event.preventDefault();
      if (index < activeSteps.length - 1) {
        index++;
        render();
      } else {
        cleanup(false);
      }
    } else if (event.key === 'ArrowLeft' && index > 0 && exitPrompt.hidden) {
      event.preventDefault();
      index--;
      render();
    }
  };

  keepBtn.onclick = hideExitPrompt;
  confirmSkipBtn.onclick = () => cleanup(true);
  skipBtn.onclick = showExitPrompt;
  prevBtn.onclick = () => {
    if (index > 0) {
      index--;
      render();
    }
  };
  nextBtn.onclick = () => {
    if (index < activeSteps.length - 1) {
      index++;
      render();
    } else {
      cleanup(false);
    }
  };
  root.onclick = event => {
    if (event.target === root) showExitPrompt();
  };

  window.addEventListener('resize', position);
  window.addEventListener('keydown', onKeyDown, true);
  render();
}
