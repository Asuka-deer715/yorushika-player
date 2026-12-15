// Index the specific recording. The original opening theme and a later remix can have different uses.
const novels = 'https://www.phantasia.jp/novel/';
const silence = [
  'VR 动画《狼と香辛料 VR》主题曲',
  'VRアニメ『狼と香辛料 VR』テーマソング',
  'Theme song for the VR anime Spice and Wolf VR',
  'https://yorushika.com/news/detail/11107',
] as const;

export const producerTieIns: Record<string, readonly [string, string, string, string]> = {
  'collab-n-hana-yuukei:1': [
    '音乐节目《リスアニ！TV》片头曲（OP）',
    '音楽番組『リスアニ！TV』オープニングテーマ',
    'Opening theme for the music show LisAni! TV',
    'https://www.sonymusic.co.jp/artist/sangatsunophantasia/info/468161',
  ],
  'collab-n-seishun:1': [
    '与みあ的小说《青野先輩》配套的歌曲',
    'みあの小説『青野先輩』と対になる楽曲',
    'Companion song to Mia’s story 青野先輩',
    novels,
  ],
  'collab-n-unravel:1': [
    '石田スイ展《東京喰種 ▶︎ JACKJEANNE》影像拼贴配乐',
    '石田スイ展［東京喰種 ▶︎ JACKJEANNE］のビデオコラージュ展示用リミックス',
    'Remix for the video collage at Sui Ishida’s Tokyo Ghoul ▶︎ JACKJEANNE exhibition',
    'https://yorushika.com/news/detail/11227',
  ],
  'collab-n-koi-otosu:1': [
    '网络剧《恋を落とす》主题曲',
    'Webドラマ『恋を落とす』主題歌',
    'Theme song for the web drama 恋を落とす',
    'https://www.sonymusic.co.jp/artist/sangatsunophantasia/info/494113',
  ],
  'collab-n-gairo:1': [
    '与みあ的小说《家出少女》配套的歌曲',
    'みあの小説『家出少女』と対になる楽曲',
    'Companion song to Mia’s story 家出少女',
    novels,
  ],
  'collab-n-kemuri:1': [
    '与みあ的小说《あの頃、飛べなかった天使は》配套的歌曲',
    'みあの小説『あの頃、飛べなかった天使は』と対になる楽曲',
    'Companion song to Mia’s story あの頃、飛べなかった天使は',
    novels,
  ],
  'collab-n-hikari-are:1': [
    'TV 动画《七つの大罪 憤怒の審判》上半季片头曲（OP）',
    'TVアニメ『七つの大罪 憤怒の審判』第1クールオープニングテーマ',
    'First opening theme for The Seven Deadly Sins: Dragon’s Judgement',
    'https://7-taizai.net/news/437/',
  ],
  'collab-n-chiharu:1': [
    '朝日 Super Dry × THE FIRST TAKE 网络广告曲',
    'アサヒスーパードライ × THE FIRST TAKE Web CMソング',
    'Song for the Asahi Super Dry × THE FIRST TAKE online ad',
    'https://www.sonymusic.co.jp/Music/Info/kitanitatsuya/Chiharu/',
  ],
  'collab-n-shinzo:1': [
    '动画电影《劇場版 ソードアート・オンライン -プログレッシブ- 冥き夕闇のスケルツォ》主题曲',
    '『劇場版 ソードアート・オンライン -プログレッシブ- 冥き夕闇のスケルツォ』主題歌',
    'Theme song for Sword Art Online the Movie -Progressive- Scherzo of Deep Night',
    'https://www.sonymusic.co.jp/artist/aoieir/info/543586',
  ],
  'collab-n-haru-no-yume:1': [
    '动画短片《冬のおくりもの》主题曲',
    '短編アニメ『冬のおくりもの』主題歌',
    'Theme song for the animated short 冬のおくりもの',
    'https://yorushika.com/news/detail/11492',
  ],
  'collab-n-hello:1': [
    '儿童节目《天才てれびくんhello,》片尾曲（ED）',
    '子ども番組『天才てれびくんhello,』エンディングテーマ',
    'Ending theme for the children’s show 天才てれびくんhello,',
    'https://www.universal-music.co.jp/terebisenshi/news/2021-05-24/',
  ],
  'collab-n-star-night-snow:1': [
    'SNOW MIKU 2017 主题曲，后收录于音乐游戏《プロジェクトセカイ》',
    '「SNOW MIKU 2017」テーマソング、のちに音楽ゲーム『プロジェクトセカイ』に収録',
    'Theme song for SNOW MIKU 2017, later added to the rhythm game Project SEKAI',
    'https://www.4gamer.net/games/476/G047609/20260203026/',
  ],
  'collab-n-natsu-no-kyokai:1': [
    'VR 动画《Project LUX》主题曲',
    'VRアニメ『Project LUX』テーマソング',
    'Theme song for the VR anime Project LUX',
    'https://yorushika.com/news/detail/11119',
  ],
  'collab-n-gunjou:1': [
    '街机音乐游戏《CHUNITHM AIR》收录曲',
    'アーケード音楽ゲーム『CHUNITHM AIR』収録曲',
    'Featured in the arcade rhythm game CHUNITHM AIR',
    'https://yorushika.com/news/detail/11118',
  ],
  'collab-n-suisogaku:1': [
    '「い・ろ・は・す」天然水电视广告曲',
    '「い・ろ・は・す」天然水のテレビCMソング',
    'Music for the I LOHAS mineral water TV commercial',
    'https://www.coca-cola.com/jp/ja/media-center/news-20210222-00',
  ],
  'nbuna-Silence feat. Sarah Furukawa:1': silence,
  'collab-n-Silence feat. Sarah Furukawa:1': silence,
};
