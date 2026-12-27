import Foundation

public enum CatalogData {
    public static let officialMvTracks: Set<String> = [
        "だから僕は音楽を辞めた", "ただ君に晴れ", "雨とカプチーノ", "パレード", "藍二乗", "雲と幽霊", "ヒッチコック", "準透明少年", "春泥棒", "風を食む", "盗作", "ブレーメン", "月に吠える", "又三郎", "ノーチラス", "夜行", "春ひさぎ", "太陽", "心に穴が空いた"
    ]

    public static func hasVerifiedOfficialVideo(_ trackTitle: String) -> Bool {
        let key = normalizeKey(trackTitle)
        return officialMvTracks.contains { normalizeKey($0) == key }
    }

    private static let displayTitleOverrides: [String: String] = [
        "始発カフカ": "始発とカフカ",
        "第ニ夜": "第二夜",
        "時をめくる指": "#時をめくる指"
    ]

    public static func displayCatalogTitle(_ title: String) -> String {
        displayTitleOverrides[title] ?? title
    }

    private static let albumsAndSingles: [YorushikaRelease] = [
        YorushikaRelease(
            id: "second-person",
            title: "二人称",
            romaji: "Nininshou",
            year: "2026",
            releaseDate: "2026-03-04",
            kind: "Concept Album",
            category: .band,
            description: "以书信与第二人称叙事串联的概念专辑，收录《晴る》《太陽》《火星人》《修羅》等 22 首作品。",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b0f4bb69f886926b8ad8f16ead07f38c.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/70/",
            tracks: ["早朝、郵便受け", "雲になる", "花も騒めく", "魔性", "プレイシック", "ポスト春", "太陽", "晴る", "忘れてください", "修羅", "火星人", "ルバート", "火葬", "アポリア", "へび", "うめき", "啄木鳥", "ヒッチコック", "月光浴", "千鳥", "櫂", "海へ"]
        ),
        YorushikaRelease(
            id: "magic-lantern",
            title: "幻燈",
            romaji: "Gentou",
            year: "2023",
            releaseDate: "2023-04-05",
            kind: "Music Art Book",
            category: .band,
            description: "以文学名篇为灵感的音乐画集，收录《左右盲》《アルジャーノン》《451》《又三郎》等 25 曲。",
            coverAssetName: "cover_magic_lantern",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/000049e271bc349f0a25bd427a43f0c7.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/30/",
            tracks: ["夏の肖像", "都落ち", "ブレーメン", "チノカテ", "雪国", "月に吠える", "451", "パドドゥ", "又三郎", "靴の花火", "老人と海", "さよならモルテン", "いさな", "左右盲", "アルジャーノン", "第一夜", "第ニ夜", "第三夜", "第四夜", "第五夜", "第六夜", "第七夜", "第八夜", "第九夜", "第十夜"]
        ),
        YorushikaRelease(
            id: "creation",
            title: "創作",
            romaji: "Sousaku",
            year: "2021",
            releaseDate: "2021-01-27",
            kind: "EP",
            category: .band,
            description: "以春风与创作为题的五曲短篇集，收录《強盗と花束》《春泥棒》《風を食む》《嘘月》。",
            coverAssetName: "cover_creation",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1b2e9db3844bbda3f9bb1b38a93ed79a.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/18/",
            tracks: ["強盗と花束", "春泥棒", "創作", "風を食む", "嘘月"]
        ),
        YorushikaRelease(
            id: "plagiarism",
            title: "盗作",
            romaji: "Tousaku",
            year: "2020",
            releaseDate: "2020-07-29",
            kind: "3rd Full Album",
            category: .band,
            description: "关于「破坏冲动」与音乐窃贼的长篇概念专辑，收录《盗作》《思想犯》《夜行》《花に亡霊》。",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/d46f335b9c9bcc9eadbfd1444e58e113.png",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/15/",
            tracks: ["音楽泥棒の自白", "昼鳶", "春ひさぎ", "爆弾魔", "青年期、空き巣", "レプリカント", "花人局", "朱夏期、音楽泥棒", "盗作", "思想犯", "逃亡", "幼年期、思い出の中", "夜行", "花に亡霊"]
        ),
        YorushikaRelease(
            id: "elma",
            title: "エルマ",
            romaji: "Elma",
            year: "2019",
            releaseDate: "2019-08-28",
            kind: "2nd Full Album",
            category: .band,
            description: "沿着艾米的足迹，在瑞典旅途中写下的回信与日记，收录《雨とカプチーノ》《心に穴が空いた》《ノーチラス》。",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/e92d3f7feab94300fddae604738c9e02.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/2/",
            tracks: ["車窓", "憂一乗", "夕凪、某、花惑い", "雨とカプチーノ", "湖の街", "神様のダンス", "雨晴るる", "歩く", "心に穴が空いた", "森の教会", "声", "エイミー", "海底、月明かり", "ノーチラス"]
        ),
        YorushikaRelease(
            id: "dakara-boku-wa",
            title: "だから僕は音楽を辞めた",
            romaji: "Dakara Boku wa Ongaku wo Yameta",
            year: "2019",
            releaseDate: "2019-04-10",
            kind: "1st Full Album",
            category: .band,
            description: "艾米写给艾尔玛的告别信与十四首旅途记录，收录《藍二乗》《パレード》《エルマ》。",
            coverAssetName: "cover_music",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/f75d17e2ec5cebfb81fd579348cc7a11.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/6/",
            tracks: ["8/31", "藍二乗", "八月、某、月明かり", "詩書きとコーヒー", "7/13", "踊ろうぜ", "六月は雨上がりの街を書く", "五月は花緑青の窓辺から", "夜紛い", "5/6", "パレード", "エルマ", "4/10", "だから僕は音楽を辞めた"]
        ),
        YorushikaRelease(
            id: "makeinu",
            title: "負け犬にアンコールはいらない",
            romaji: "Makeinu ni Encore wa Iranai",
            year: "2018",
            releaseDate: "2018-05-09",
            kind: "2nd Mini Album",
            category: .band,
            description: "夜鹿第二张迷你专辑，收录《ヒッチコック》《ただ君に晴れ》《冬眠》《準透明少年》。",
            coverAssetName: "cover_music",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/9088008c68f0cc13f0024397770a066a.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/7/",
            tracks: ["前世", "負け犬にアンコールはいらない", "爆弾魔", "ヒッチコック", "落下", "準透明少年", "ただ君に晴れ", "冬眠", "夏、バス停、君を待つ"]
        ),
        YorushikaRelease(
            id: "natsukusa",
            title: "夏草が邪魔をする",
            romaji: "Natsukusa ga Jama wo Suru",
            year: "2017",
            releaseDate: "2017-06-28",
            kind: "1st Mini Album",
            category: .band,
            description: "夜鹿出道首张迷你专辑，收录《言って。》《雲と幽霊》《靴の花火》《カトレア》。",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1f2525fb9bbf8f42904fe4af3a09e87a.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/8/",
            tracks: ["夏陰、ピアノを弾く", "カトレア", "言って。", "あの夏に咲け", "飛行", "靴の花火", "雲と幽霊"]
        ),
        YorushikaRelease(
            id: "tsuki-wo-aruiteiru",
            title: "月を歩いている",
            romaji: "Tsuki wo Aruiteiru",
            year: "2016",
            releaseDate: "2016-07-06",
            kind: "n-buna 2nd Album",
            category: .nbuna,
            description: "n-buna 以童话为题材的个人概念专辑，收录《白ゆき》《ラプンツェル》《花降らし》《かぐや》。",
            coverAssetName: "cover_magic_lantern",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/117c65b2b4dab0cf36b9024532972819.jpeg",
            artist: "n-buna",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/9/",
            tracks: ["モノローグ", "ルラ", "三月と狼少年", "歌う睡蓮", "花降らし", "落花", "泣いた振りをした", "白ゆき", "ラプンツェル", "落陽", "白ゆきの独白", "セロ弾き群青", "それでもいいよ。", "かぐや", "エピローグ"]
        ),
        YorushikaRelease(
            id: "hana-to-mizuame",
            title: "花と水飴、最終電車",
            romaji: "Hana to Mizuame, Saishuu Densha",
            year: "2015",
            releaseDate: "2015-07-22",
            kind: "n-buna 1st Album",
            category: .nbuna,
            description: "n-buna 个人首张正式专辑，收录《ウミユリ海底譚》《透明エレジー》《夜明けと蛍》。",
            coverAssetName: "cover_creation",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/3bc3f5ba81768e40905e3237f56bf103.jpeg",
            artist: "n-buna",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/10/",
            tracks: ["もうじき夏が終わるから", "無人駅", "始発カフカ", "ウミユリ海底譚", "昼青", "拝啓、夏に溺れる", "ヒグレギ", "透明エレジー", "夜祭前に", "メリュー", "着火、カウントダウン", "敬具", "ずっと空を見ていた", "夜明けと蛍", "花と水飴、最終電車"]
        ),
        YorushikaRelease(
            id: "curtain-call",
            title: "カーテンコールが止む前に",
            romaji: "Curtain Call ga Yamu Mae ni",
            year: "2014",
            releaseDate: "2014-04-26",
            kind: "n-buna Doujin Album",
            category: .nbuna,
            description: "n-buna 早期同人概念专辑，收录《透明エレジー》《ウミユリ海底譚》《劇場愛歌》等 14 曲。",
            coverAssetName: "cover_creation",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b91080c8ef26ae51385fe1d4b5b1e968.jpeg",
            artist: "n-buna",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/detail/11/",
            tracks: ["一人きりロックショー", "スロイド", "透明エレジー", "アイラ", "また雨が降ったら", "七月、影法師、藍色、ロッカー", "夕立ち(inst)", "背景、夏に溺れる", "カーテンコールが止む前に", "ウミユリ海底譚", "ハイカラ色の", "夜に染まるまで", "劇場愛歌", "さよならワンダーノイズ"]
        ),
        YorushikaRelease(
            id: "collab-n-hana-yuukei",
            title: "花に夕景",
            romaji: "花に夕景",
            year: "2016",
            releaseDate: "2016-06-01",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/00/7b/ef/007bef99-48b0-3ee2-d533-ddcb59307e1d/jacket_KSCL02728B00Z_550.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl: "https://www.sonymusic.co.jp/artist/sangatsunophantasia/info/468161",
            tracks: ["花に夕景"]
        ),
        YorushikaRelease(
            id: "collab-n-seishun",
            title: "青春なんていらないわ",
            romaji: "青春なんていらないわ",
            year: "2019",
            releaseDate: "2019-03-13",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 乐曲创作",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/d1/b9/05/d1b905e5-41ef-d904-bce8-f3d29305c0d8/jacket_VVCL01425B00Z_550.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 乐曲创作",
            sourceUrl: "https://yorushika.com/news/detail/11109",
            tracks: ["青春なんていらないわ"]
        ),
        YorushikaRelease(
            id: "collab-n-eien",
            title: "永遠はきらい",
            romaji: "永遠はきらい",
            year: "2019",
            releaseDate: "2019-07-10",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "上白石萌音 · 作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music113/v4/d5/dd/d6/d5ddd612-a5ca-53bf-65b1-452c4f442f3b/19UMGIM51182.rgb.jpg/600x600bb.jpg",
            artist: "上白石萌音",
            credit: "上白石萌音 · 作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/10598",
            tracks: ["永遠はきらい"]
        ),
        YorushikaRelease(
            id: "collab-band-shadow",
            title: "Make-up Shadow",
            romaji: "Make-up Shadow",
            year: "2019",
            releaseDate: "2019-11-27",
            kind: "Tribute",
            category: .band,
            description: "井上陽水出道五十周年致敬专辑的开场曲，由 n-buna 编曲、ヨルシカ演奏并演唱。",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music113/v4/e0/fc/7c/e0fc7c61-6a18-1da9-372b-a7394887be58/19UM1IM00586.rgb.jpg/600x600bb.jpg",
            artist: "ヨルシカ",
            credit: "井上陽水 · 致敬专辑",
            sourceUrl: "https://yorushika.com/news/detail/43",
            tracks: ["Make-up Shadow"]
        ),
        YorushikaRelease(
            id: "collab-band-unravel",
            title: "unravel",
            romaji: "unravel",
            year: "2026",
            releaseDate: "2026-12-23",
            kind: "Tribute",
            category: .band,
            description: "ヨルシカ为 TK from 凛として時雨 十五周年致敬专辑《Tribute to Khaos》录制的翻唱，同日发行单曲。",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/c2/9a/76/c29a769d-ac45-1e63-15c3-1cf24cd31457/4547366878325.jpg/600x600bb.jpg",
            artist: "ヨルシカ",
            credit: "TK from 凛として時雨 · 致敬专辑",
            sourceUrl: "https://yorushika.com/news/detail/11851",
            tracks: ["unravel"]
        ),
        YorushikaRelease(
            id: "collab-n-unravel",
            title: "unravel (n-buna from ヨルシカ Remix Exhibition edit)",
            romaji: "unravel (n-buna from ヨルシカ Remix Exhibition edit)",
            year: "2021",
            releaseDate: "2021-02-10",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "TK from 凛として時雨 · n-buna Remix",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://yorushika.com/static2/prod/public/yorushika/contents/information/cdb1af0629ddb6221c17ae2d602445c9.jpeg",
            artist: "TK from 凛として時雨",
            credit: "TK from 凛として時雨 · n-buna Remix",
            sourceUrl: "https://yorushika.com/news/detail/11242",
            tracks: ["unravel (n-buna from ヨルシカ Remix Exhibition edit)"]
        ),
        YorushikaRelease(
            id: "collab-band-uresansan",
            title: "憂、燦々",
            romaji: "憂、燦々",
            year: "2024",
            releaseDate: "2024-08-28",
            kind: "Digital Single",
            category: .band,
            description: "クリープハイプ · 致敬专辑",
            coverAssetName: "cover_second_person",
            coverUrl: "https://www.creephyp.com/static/creephyp/contents/discography/3e5eea23403e014bce2f62804602e0db.jpeg",
            artist: "ヨルシカ",
            credit: "クリープハイプ · 致敬专辑",
            sourceUrl: "https://www.creephyp.com/news/detail/108060",
            tracks: ["憂、燦々"]
        ),
        YorushikaRelease(
            id: "collab-band-darma",
            title: "DARMA GRAND PRIX",
            romaji: "DARMA GRAND PRIX",
            year: "2025",
            releaseDate: "2025-11-19",
            kind: "Digital Single",
            category: .band,
            description: "RADWIMPS · 致敬专辑",
            coverAssetName: "cover_second_person",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/ad/4b/b8/ad4bb84d-85f9-8902-6876-c7dd2f93c24a/25UM1IM78298.rgb.jpg/600x600bb.jpg",
            artist: "ヨルシカ",
            credit: "RADWIMPS · 致敬专辑",
            sourceUrl: "https://yorushika.com/news/detail/11733",
            tracks: ["DARMA GRAND PRIX"]
        ),
        YorushikaRelease(
            id: "collab-n-ao-minasoko",
            title: "青に水底",
            romaji: "青に水底",
            year: "2017",
            releaseDate: "2017-03-08",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/80/76/44/807644b6-9798-f5c1-9012-6c08864a8321/jacket_KSXX01356B00Z_550.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11116",
            tracks: ["青に水底"]
        ),
        YorushikaRelease(
            id: "collab-n-koi-otosu",
            title: "恋を落とす",
            romaji: "恋を落とす",
            year: "2018",
            releaseDate: "2018-11-21",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/10/24/91/102491d7-5c3d-69be-94b6-f1ddeec4a486/jacket_VVCL01357B00Z_550.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11110",
            tracks: ["恋を落とす"]
        ),
        YorushikaRelease(
            id: "collab-n-gairo",
            title: "街路、ライトの灯りだけ",
            romaji: "街路、ライトの灯りだけ",
            year: "2019",
            releaseDate: "2019-03-13",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/d1/b9/05/d1b905e5-41ef-d904-bce8-f3d29305c0d8/jacket_VVCL01425B00Z_550.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11108",
            tracks: ["街路、ライトの灯りだけ"]
        ),
        YorushikaRelease(
            id: "collab-n-kemuri",
            title: "煙",
            romaji: "煙",
            year: "2020",
            releaseDate: "2020-09-30",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "三月のパンタシア · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/3b/c9/d9/3bc9d991-1b11-3d6f-a427-1c29f433fba9/4547366474022.jpg/600x600bb.jpg",
            artist: "三月のパンタシア",
            credit: "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11191",
            tracks: ["煙"]
        ),
        YorushikaRelease(
            id: "collab-n-kimi-janai",
            title: "君じゃない誰かと",
            romaji: "君じゃない誰かと",
            year: "2017",
            releaseDate: "2017-04-26",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "上野優華 · 作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/91/09/b5/9109b501-4fb6-79bd-442d-061dd1de9a75/KICM-1764-1400.jpg/600x600bb.jpg",
            artist: "上野優華",
            credit: "上野優華 · 作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11115",
            tracks: ["君じゃない誰かと"]
        ),
        YorushikaRelease(
            id: "collab-n-cake",
            title: "ケーキを焼く",
            romaji: "ケーキを焼く",
            year: "2017",
            releaseDate: "2017-05-17",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "さユり · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/7a/8c/51/7a8c519d-4042-5d06-ad23-61e7fe154781/jacket_BVCL00795B00Z_550.jpg/600x600bb.jpg",
            artist: "さユり",
            credit: "さユり · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11114",
            tracks: ["ケーキを焼く"]
        ),
        YorushikaRelease(
            id: "collab-n-rinne",
            title: "輪廻",
            romaji: "輪廻",
            year: "2018",
            releaseDate: "2018-07-04",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "みゆはん · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/b4/1e/73/b41e737f-c884-65c8-d7b5-61860d54ef4c/VICL-65022.jpg/600x600bb.jpg",
            artist: "みゆはん",
            credit: "みゆはん · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11113",
            tracks: ["輪廻"]
        ),
        YorushikaRelease(
            id: "collab-n-fantasic",
            title: "ファンタジック",
            romaji: "ファンタジック",
            year: "2018",
            releaseDate: "2018-11-07",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "井上苑子 · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/71/92/20/71922059-4922-746e-537a-888a268d3d7a/00602577168963.rgb.jpg/600x600bb.jpg",
            artist: "井上苑子",
            credit: "井上苑子 · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11112",
            tracks: ["ファンタジック"]
        ),
        YorushikaRelease(
            id: "collab-n-concerto",
            title: "可能性のコンチェルト",
            romaji: "可能性のコンチェルト",
            year: "2018",
            releaseDate: "2018-11-14",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "つばきファクトリー · 作曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music118/v4/53/b4/b7/53b4b766-73c1-dbfd-dce0-c4b0cf47ce55/EPCE-7453.jpg/600x600bb.jpg",
            artist: "つばきファクトリー",
            credit: "つばきファクトリー · 作曲",
            sourceUrl: "https://yorushika.com/news/detail/11111",
            tracks: ["可能性のコンチェルト"]
        ),
        YorushikaRelease(
            id: "collab-n-ash-remix",
            title: "ASH feat. Vaundy (n-buna from ヨルシカ Remix)",
            romaji: "ASH feat. Vaundy (n-buna from ヨルシカ Remix)",
            year: "2020",
            releaseDate: "2020-10-28",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "Nulbarich · Remix",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6d/ff/10/6dff1006-e9c3-5091-f825-18f4bc52fa12/VEATP-37933.jpg/600x600bb.jpg",
            artist: "Nulbarich",
            credit: "Nulbarich · Remix",
            sourceUrl: "https://yorushika.com/news/detail/11199",
            tracks: ["ASH feat. Vaundy (n-buna from ヨルシカ Remix)"]
        ),
        YorushikaRelease(
            id: "collab-n-hikari-are",
            title: "光あれ",
            romaji: "光あれ",
            year: "2021",
            releaseDate: "2021-01-20",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "岡野昭仁 · 作词",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/5a/26/a5/5a26a5f7-4a0b-d6af-7060-002affc2ac6f/4547366494167.jpg/600x600bb.jpg",
            artist: "岡野昭仁",
            credit: "岡野昭仁 · 作词",
            sourceUrl: "https://yorushika.com/news/detail/11219",
            tracks: ["光あれ"]
        ),
        YorushikaRelease(
            id: "collab-n-instant",
            title: "インスタント",
            romaji: "インスタント",
            year: "2023",
            releaseDate: "2023-08-23",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "岡野昭仁 · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/47/71/b3/4771b354-6e38-9e08-1673-d93a87220696/4547366637823.jpg/600x600bb.jpg",
            artist: "岡野昭仁",
            credit: "岡野昭仁 · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11540",
            tracks: ["インスタント"]
        ),
        YorushikaRelease(
            id: "collab-n-diamonds",
            title: "Diamonds",
            romaji: "Diamonds",
            year: "2021",
            releaseDate: "2021-06-23",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "上白石萌音 · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/32/a7/70/32a7709e-3b28-c280-2d96-e666971ed670/21UMGIM46790.rgb.jpg/600x600bb.jpg",
            artist: "上白石萌音",
            credit: "上白石萌音 · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11273",
            tracks: ["Diamonds"]
        ),
        YorushikaRelease(
            id: "collab-n-hatsukoi",
            title: "初恋",
            romaji: "初恋",
            year: "2021",
            releaseDate: "2021-07-16",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "神はサイコロを振らない × アユニ・D · 作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/71/97/c6/7197c657-1a1d-9ca5-02cf-8aa55c39ac41/21UMGIM59146.rgb.jpg/600x600bb.jpg",
            artist: "神はサイコロを振らない × アユニ・D",
            credit: "神はサイコロを振らない × アユニ・D · 作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11310",
            tracks: ["初恋"]
        ),
        YorushikaRelease(
            id: "collab-n-dinosaur",
            title: "真夏のダイナソー",
            romaji: "真夏のダイナソー",
            year: "2021",
            releaseDate: "2021-06-23",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "日食なつこ · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://ldandk.com/wp-content/uploads/2021/06/f407eae3de88da1ddc40c28dd2231dcc.jpg",
            artist: "日食なつこ",
            credit: "日食なつこ · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11292",
            tracks: ["真夏のダイナソー"]
        ),
        YorushikaRelease(
            id: "collab-n-chiharu",
            title: "ちはる",
            romaji: "ちはる",
            year: "2022",
            releaseDate: "2022-03-09",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "キタニタツヤ · 吉他",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/ae/7e/6b/ae7e6ba5-667b-6bb9-6fac-49be30b29a98/4547366556339.jpg/600x600bb.jpg",
            artist: "キタニタツヤ",
            credit: "キタニタツヤ · 吉他",
            sourceUrl: "https://yorushika.com/news/detail/11376",
            tracks: ["ちはる"]
        ),
        YorushikaRelease(
            id: "collab-n-your-trip",
            title: "your trip",
            romaji: "your trip",
            year: "2022",
            releaseDate: "2022-03-16",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "chilldspot · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/d3/df/f4/d3dff43b-34a1-2474-f8fa-7dd5bce2aebe/PCSP_04030_A.jpg/600x600bb.jpg",
            artist: "chilldspot",
            credit: "chilldspot · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11371",
            tracks: ["your trip"]
        ),
        YorushikaRelease(
            id: "collab-n-ex-darling",
            title: "ex ダーリン",
            romaji: "ex ダーリン",
            year: "2022",
            releaseDate: "2022-04-18",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "クリープハイプ · 编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/1c/0e/a5/1c0ea53a-038d-632d-1916-b053d792025f/22UMGIM29410.rgb.jpg/600x600bb.jpg",
            artist: "クリープハイプ",
            credit: "クリープハイプ · 编曲",
            sourceUrl: "https://yorushika.com/news/detail/11381",
            tracks: ["ex ダーリン"]
        ),
        YorushikaRelease(
            id: "collab-n-kiken-remix",
            title: "キケンナアソビ (n-buna from ヨルシカ Remix)",
            romaji: "キケンナアソビ (n-buna from ヨルシカ Remix)",
            year: "2021",
            releaseDate: "2021-07-07",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "クリープハイプ · Remix",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://www.creephyp.com/static/creephyp/contents/discography/21d740116b7c3319906bf7a85db5b8ab.jpeg",
            artist: "クリープハイプ",
            credit: "クリープハイプ · Remix",
            sourceUrl: "https://yorushika.com/news/detail/11306",
            tracks: ["キケンナアソビ (n-buna from ヨルシカ Remix)"]
        ),
        YorushikaRelease(
            id: "collab-n-shinzo",
            title: "心臓",
            romaji: "心臓",
            year: "2022",
            releaseDate: "2022-10-19",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "藍井エイル · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/2d/4a/55/2d4a55cf-7661-077d-1d32-9ec6bcf07f58/4547366583175.jpg/600x600bb.jpg",
            artist: "藍井エイル",
            credit: "藍井エイル · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11421",
            tracks: ["心臓"]
        ),
        YorushikaRelease(
            id: "collab-n-tono",
            title: "遠野",
            romaji: "遠野",
            year: "2023",
            releaseDate: "2023-03-22",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "平畑徹也 · 吉他",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/4a/55/a3/4a55a30b-73ed-17da-b2fd-ec0ef0a1741f/PA00113413_0_161602_jacket.jpg/600x600bb.jpg",
            artist: "平畑徹也",
            credit: "平畑徹也 · 吉他",
            sourceUrl: "https://yorushika.com/news/detail/11460",
            tracks: ["遠野"]
        ),
        YorushikaRelease(
            id: "collab-n-haru-no-yume",
            title: "春の夢",
            romaji: "春の夢",
            year: "2023",
            releaseDate: "2023-04-12",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "JUNNA · 作词、作曲、编曲",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/83/6d/a7/836da7c5-83a4-1b7c-f798-100a4eb947d9/VTCL-60570.jpg/600x600bb.jpg",
            artist: "JUNNA",
            credit: "JUNNA · 作词、作曲、编曲",
            sourceUrl: "https://yorushika.com/news/detail/11492",
            tracks: ["春の夢"]
        ),
        YorushikaRelease(
            id: "collab-n-balk",
            title: "B∀LK",
            romaji: "B∀LK",
            year: "2023",
            releaseDate: "2023-01-18",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "SawanoHiroyuki[nZk] · 吉他；suis 演唱",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/8f/f9/88/8ff988ea-add7-55a9-7ab7-b2bde8a3d357/4547366600513.jpg/600x600bb.jpg",
            artist: "SawanoHiroyuki[nZk]",
            credit: "SawanoHiroyuki[nZk] · 吉他；suis 演唱",
            sourceUrl: "https://yorushika.com/news/detail/11667",
            tracks: ["B∀LK"]
        ),
        YorushikaRelease(
            id: "collab-n-hello",
            title: "ハローハロー / また明日",
            romaji: "ハローハロー / また明日",
            year: "2021",
            releaseDate: "2021-07-07",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "てれび戦士 · 歌曲创作与制作",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/61/14/43/61144309-0ef5-caa3-9fc0-60f822cf7cfa/21UMGIM37875.rgb.jpg/600x600bb.jpg",
            artist: "てれび戦士",
            credit: "てれび戦士 · 歌曲创作与制作",
            sourceUrl: "https://yorushika.com/news/detail/11278",
            tracks: ["ハローハロー", "また明日"]
        ),
        YorushikaRelease(
            id: "collab-n-star-night-snow",
            title: "スターナイトスノウ",
            romaji: "スターナイトスノウ",
            year: "2017",
            releaseDate: "2017-02-01",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "Orangestar · 作词、编曲 · SNOW MIKU 2017",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://yorushika.com/static2/prod/public/yorushika/contents/information/3e73f3bed62b49b26cf054c1291bcaaa.png",
            artist: "Orangestar",
            credit: "Orangestar · 作词、编曲 · SNOW MIKU 2017",
            sourceUrl: "https://yorushika.com/news/detail/11117",
            tracks: ["スターナイトスノウ"]
        ),
        YorushikaRelease(
            id: "collab-n-natsu-no-kyokai",
            title: "夏の境界",
            romaji: "夏の境界",
            year: "2016",
            releaseDate: "2016-12-01",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "田中あいみ · 作词、作曲、编曲 · Project LUX",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://yorushika.com/static2/prod/public/yorushika/contents/information/d7fb71f3c168477385c6015f8e5e4a17.png",
            artist: "田中あいみ",
            credit: "田中あいみ · 作词、作曲、编曲 · Project LUX",
            sourceUrl: "https://yorushika.com/news/detail/11119",
            tracks: ["夏の境界"]
        ),
        YorushikaRelease(
            id: "collab-n-gunjou",
            title: "その群青が愛しかったようだった",
            romaji: "その群青が愛しかったようだった",
            year: "2016",
            releaseDate: "2016-08-01",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "ヤギヌマカナ · 作词、作曲、编曲 · CHUNITHM AIR",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://yorushika.com/static2/prod/public/yorushika/contents/information/310245b03f16cac886adacc10114c0f1.png",
            artist: "ヤギヌマカナ",
            credit: "ヤギヌマカナ · 作词、作曲、编曲 · CHUNITHM AIR",
            sourceUrl: "https://yorushika.com/news/detail/11118",
            tracks: ["その群青が愛しかったようだった"]
        ),
        YorushikaRelease(
            id: "collab-n-suisogaku",
            title: "水奏楽",
            romaji: "水奏楽",
            year: "2021",
            releaseDate: "2021-02-22",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "Cornelius · 广告音乐合作",
            coverAssetName: "cover_plagiarism",
            coverUrl: "",
            artist: "Cornelius",
            credit: "Cornelius · 广告音乐合作",
            sourceUrl: "https://yorushika.com/news/detail/11247",
            tracks: ["水奏楽"]
        ),
        YorushikaRelease(
            id: "collab-s-tomoshiboshi",
            title: "灯星",
            romaji: "灯星",
            year: "2025",
            releaseDate: "2025-06-27",
            kind: "suis Collaboration",
            category: .collabS,
            description: "haruka nakamura · 演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/21/c5/6e/21c56ed2-3cf9-53fb-8834-f8950c26ed24/25UMGIM78427.rgb.jpg/600x600bb.jpg",
            artist: "haruka nakamura",
            credit: "haruka nakamura · 演唱",
            sourceUrl: "https://yorushika.com/news/detail/11692",
            tracks: ["灯星", "スターライト", "この夏の光"]
        ),
        YorushikaRelease(
            id: "collab-s-romance",
            title: "先日はロマンス",
            romaji: "先日はロマンス",
            year: "2023",
            releaseDate: "2023-03-22",
            kind: "suis Collaboration",
            category: .collabS,
            description: "平畑徹也 · 演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/4a/55/a3/4a55a30b-73ed-17da-b2fd-ec0ef0a1741f/PA00113413_0_161602_jacket.jpg/600x600bb.jpg",
            artist: "平畑徹也",
            credit: "平畑徹也 · 演唱",
            sourceUrl: "https://yorushika.com/news/detail/11459",
            tracks: ["先日はロマンス"]
        ),
        YorushikaRelease(
            id: "collab-s-balk",
            title: "B∀LK",
            romaji: "B∀LK",
            year: "2023",
            releaseDate: "2023-01-18",
            kind: "suis Collaboration",
            category: .collabS,
            description: "SawanoHiroyuki[nZk] · 演唱；n-buna 吉他",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/8f/f9/88/8ff988ea-add7-55a9-7ab7-b2bde8a3d357/4547366600513.jpg/600x600bb.jpg",
            artist: "SawanoHiroyuki[nZk]",
            credit: "SawanoHiroyuki[nZk] · 演唱；n-buna 吉他",
            sourceUrl: "https://yorushika.com/news/detail/11458",
            tracks: ["B∀LK"]
        ),
        YorushikaRelease(
            id: "collab-s-last-heart",
            title: "最後の心臓",
            romaji: "最後の心臓",
            year: "2022",
            releaseDate: "2022-02-09",
            kind: "suis Collaboration",
            category: .collabS,
            description: "MONDO GROSSO · 演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/b5/95/5e/b5955e24-c180-68e2-4bb1-d88a17949792/ANTCD-A0000006002.jpg/600x600bb.jpg",
            artist: "MONDO GROSSO",
            credit: "MONDO GROSSO · 演唱",
            sourceUrl: "https://yorushika.com/news/detail/11365",
            tracks: ["最後の心臓"]
        ),
        YorushikaRelease(
            id: "collab-s-melt",
            title: "melt (with suis from ヨルシカ)",
            romaji: "melt (with suis from ヨルシカ)",
            year: "2019",
            releaseDate: "2019-10-02",
            kind: "suis Collaboration",
            category: .collabS,
            description: "TK from 凛として時雨 · 客座演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6e/27/89/6e278996-b37a-90dc-1072-e01a9b2a8a4d/jacket_AIXX01618B00Z_550.jpg/600x600bb.jpg",
            artist: "TK from 凛として時雨",
            credit: "TK from 凛として時雨 · 客座演唱",
            sourceUrl: "https://yorushika.com/news/detail/11104",
            tracks: ["melt (with suis from ヨルシカ)"]
        ),
        YorushikaRelease(
            id: "collab-s-heikousen",
            title: "平行線",
            romaji: "平行線",
            year: "2021",
            releaseDate: "2021-02-05",
            kind: "suis Collaboration",
            category: .collabS,
            description: "Eve · 客座演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/44/40/83/444083d0-6352-e91a-5f49-b4b9fe2cb642/TFDS-00646WW.jpg/600x600bb.jpg",
            artist: "Eve",
            credit: "Eve · 客座演唱",
            sourceUrl: "https://yorushika.com/news/detail/11241",
            tracks: ["平行線"]
        ),
        YorushikaRelease(
            id: "collab-s-toki",
            title: "時をめくる指",
            romaji: "時をめくる指",
            year: "2020",
            releaseDate: "2020-04-10",
            kind: "suis Collaboration",
            category: .collabS,
            description: "下村陽子 · 客座演唱",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music123/v4/cc/0b/e0/cc0be082-8b19-09cb-eaea-c6ca6a486d7d/20UMGIM22498.rgb.jpg/600x600bb.jpg",
            artist: "下村陽子",
            credit: "下村陽子 · 客座演唱",
            sourceUrl: "https://yorushika.com/discography/detail/44/",
            tracks: ["時をめくる指"]
        ),
        YorushikaRelease(
            id: "collab-s-suiseibiyori",
            title: "彗星日和",
            romaji: "彗星日和",
            year: "2025",
            releaseDate: "2025-11-13",
            kind: "suis Collaboration",
            category: .collabS,
            description: "塊魂シリーズ SOUND TEAM · 演唱 · 游戏合作",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/24/de/21/24de21ea-9c33-0c3f-8ffb-7a2d1bb13606/PA00136645_0_232570_jacket.jpg/600x600bb.jpg",
            artist: "塊魂シリーズ SOUND TEAM",
            credit: "塊魂シリーズ SOUND TEAM · 演唱 · 游戏合作",
            sourceUrl: "https://yorushika.com/news/detail/11698",
            tracks: ["彗星日和"]
        ),
        YorushikaRelease(
            id: "band-雲を抜け風下へ私だけ",
            title: "雲を抜け風下へ私だけ",
            romaji: "雲を抜け風下へ私だけ",
            year: "2026",
            releaseDate: "2026-10-14",
            kind: "Digital Single",
            category: .band,
            description: "ヨルシカ · 2026-10-14",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1a33a4de88fc2ed294a049b1639ee901.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["雲を抜け風下へ私だけ"]
        ),
        YorushikaRelease(
            id: "band-あぶく",
            title: "あぶく",
            romaji: "あぶく",
            year: "2026",
            releaseDate: "2026-04-22",
            kind: "Digital Single",
            category: .band,
            description: "ヨルシカ · 2026-04-22",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/005aad222c54a7c27659629ebea42aa6.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["あぶく"]
        ),
        YorushikaRelease(
            id: "band-茜",
            title: "茜",
            romaji: "茜",
            year: "2026",
            releaseDate: "2026-02-04",
            kind: "Digital Single",
            category: .band,
            description: "ヨルシカ · 2026-02-04",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6f2052c215cfd0705f19e1d6e3422841.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["茜"]
        ),
        YorushikaRelease(
            id: "band-斜陽",
            title: "斜陽",
            romaji: "斜陽",
            year: "2023",
            releaseDate: "2023-05-08",
            kind: "Digital Single",
            category: .band,
            description: "ヨルシカ · 2023-05-08",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/44527d670e625caffda32c4f3343fb62.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["斜陽"]
        ),
        YorushikaRelease(
            id: "band-テレパス",
            title: "テレパス",
            romaji: "テレパス",
            year: "2023",
            releaseDate: "2023-01-12",
            kind: "Digital Single",
            category: .band,
            description: "ヨルシカ · 2023-01-12",
            coverAssetName: "cover_second_person",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/c9280fd01d555c210f2e309f2810d328.jpeg",
            artist: "ヨルシカ",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["テレパス"]
        ),
        YorushikaRelease(
            id: "suis-猫日",
            title: "猫日",
            romaji: "猫日",
            year: "2026",
            releaseDate: "2026-07-17",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2026-07-17",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/752fc5a56a47aa16358fc03e07903240.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["猫日"]
        ),
        YorushikaRelease(
            id: "suis-紙ひこうき",
            title: "紙ひこうき",
            romaji: "紙ひこうき",
            year: "2025",
            releaseDate: "2025-02-27",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2025-02-27",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1bbcc83e19d3a19fac56841880621625.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["紙ひこうき"]
        ),
        YorushikaRelease(
            id: "suis-若者のすべて",
            title: "若者のすべて",
            romaji: "若者のすべて",
            year: "2024",
            releaseDate: "2024-06-21",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2024-06-21",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/5515b6ef92bc6d5c77ba6b3ab45a7a19.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["若者のすべて"]
        ),
        YorushikaRelease(
            id: "suis-星めぐる詩",
            title: "星めぐる詩",
            romaji: "星めぐる詩",
            year: "2024",
            releaseDate: "2024-02-23",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2024-02-23",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/c610f33a184e560824fb9b7c94a2f8bf.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["星めぐる詩"]
        ),
        YorushikaRelease(
            id: "suis-Travelers",
            title: "Travelers",
            romaji: "Travelers",
            year: "2023",
            releaseDate: "2023-03-23",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2023-03-23",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/9486c3216351a91f9364d67a5bc97650.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["Travelers"]
        ),
        YorushikaRelease(
            id: "suis-サンサーラ",
            title: "サンサーラ",
            romaji: "サンサーラ",
            year: "2022",
            releaseDate: "2022-12-23",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2022-12-23",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/94d8d8f77437a21af42a2240001ca0f5.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["サンサーラ"]
        ),
        YorushikaRelease(
            id: "suis-少年時代 (あの夏のルカ ver.)",
            title: "少年時代 (あの夏のルカ ver.)",
            romaji: "少年時代 (あの夏のルカ ver.)",
            year: "2021",
            releaseDate: "2021-06-02",
            kind: "suis Solo Single",
            category: .suis,
            description: "suis · 2021-06-02",
            coverAssetName: "cover_elma",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/f1f6a3d34e1dae3027238ce1ec2f08c5.jpeg",
            artist: "suis",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["少年時代 (あの夏のルカ ver.)"]
        ),
        YorushikaRelease(
            id: "nbuna-Silence feat. Sarah Furukawa",
            title: "Silence feat. Sarah Furukawa",
            romaji: "Silence feat. Sarah Furukawa",
            year: "2019",
            releaseDate: "2019-05-10",
            kind: "n-buna Single",
            category: .nbuna,
            description: "n-buna · 2019-05-10",
            coverAssetName: "cover_magic_lantern",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6952a498fc960e2df872f5b40662e85b.jpeg",
            artist: "n-buna",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["Silence"]
        ),
        YorushikaRelease(
            id: "collab-n-ポップス",
            title: "ポップス",
            romaji: "ポップス",
            year: "2026",
            releaseDate: "2026-09-23",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "Jeremy Quartus · 2026-09-23",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/ee/48/61/ee486176-f50f-48e7-a956-4ff441df7323/4580789786860.png/600x600bb.jpg",
            artist: "Jeremy Quartus",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11825",
            tracks: ["ポップス"]
        ),
        YorushikaRelease(
            id: "collab-n-Silence feat. Sarah Furukawa",
            title: "Silence feat. Sarah Furukawa",
            romaji: "Silence feat. Sarah Furukawa",
            year: "2019",
            releaseDate: "2019-05-10",
            kind: "n-buna Collaboration",
            category: .collabN,
            description: "n-buna · 2019-05-10",
            coverAssetName: "cover_plagiarism",
            coverUrl: "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6952a498fc960e2df872f5b40662e85b.jpeg",
            artist: "n-buna",
            credit: "",
            sourceUrl: "https://yorushika.com/discography/",
            tracks: ["Silence"]
        ),
        YorushikaRelease(
            id: "collab-s-風のアンセム",
            title: "風のアンセム",
            romaji: "風のアンセム",
            year: "2026",
            releaseDate: "2026-04-14",
            kind: "suis Collaboration",
            category: .collabS,
            description: "Eve · 2026-04-14",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/d1/7c/7b/d17c7b99-365a-0f5d-a3f7-b93c4766e4d2/4517331100713.jpg/600x600bb.jpg",
            artist: "Eve",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11780",
            tracks: ["風のアンセム"]
        ),
        YorushikaRelease(
            id: "collab-s-Synchrome",
            title: "Synchrome",
            romaji: "Synchrome",
            year: "2025",
            releaseDate: "2025-04-16",
            kind: "suis Collaboration",
            category: .collabS,
            description: "TK from 凛として時雨 · 2025-04-16",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/d8/54/15/d8541570-2b94-b41e-66da-f602162905eb/4547366744453.jpg/600x600bb.jpg",
            artist: "TK from 凛として時雨",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11675",
            tracks: ["Synchrome"]
        ),
        YorushikaRelease(
            id: "collab-s-ソウルズ",
            title: "ソウルズ",
            romaji: "ソウルズ",
            year: "2024",
            releaseDate: "2024-09-25",
            kind: "suis Collaboration",
            category: .collabS,
            description: "WurtS · 2024-09-25",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/32/38/85/32388568-be57-7eca-329e-23b8c474b776/24UMGIM94088.rgb.jpg/600x600bb.jpg",
            artist: "WurtS",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11636",
            tracks: ["ソウルズ"]
        ),
        YorushikaRelease(
            id: "collab-s-vous",
            title: "vous",
            romaji: "vous",
            year: "2024",
            releaseDate: "2024-05-15",
            kind: "suis Collaboration",
            category: .collabS,
            description: "SennaRin · 2024-05-15",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/41/ad/4e/41ad4e6b-5ccf-b67f-a7e2-c9c2069ee90c/4547366684643.jpg/600x600bb.jpg",
            artist: "SennaRin",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11604",
            tracks: ["vous"]
        ),
        YorushikaRelease(
            id: "collab-s-ナイトルーティーン",
            title: "ナイトルーティーン",
            romaji: "ナイトルーティーン",
            year: "2023",
            releaseDate: "2023-06-14",
            kind: "suis Collaboration",
            category: .collabS,
            description: "キタニタツヤ · 2023-06-14",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/e6/8b/ef/e68bef92-81fc-5228-3196-eb5c2c325128/4547366628142.jpg/600x600bb.jpg",
            artist: "キタニタツヤ",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11527",
            tracks: ["ナイトルーティーン"]
        ),
        YorushikaRelease(
            id: "collab-s-宇宙の季節",
            title: "宇宙の季節",
            romaji: "宇宙の季節",
            year: "2022",
            releaseDate: "2022-12-07",
            kind: "suis Collaboration",
            category: .collabS,
            description: "Lanndo · 2022-12-07",
            coverAssetName: "cover_creation",
            coverUrl: "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/9d/6d/dd/9d6ddd28-b9a0-d560-8ab8-333484ced763/4582623246165.jpg/600x600bb.jpg",
            artist: "Lanndo",
            credit: "",
            sourceUrl: "https://yorushika.com/news/detail/11320",
            tracks: ["宇宙の季節"]
        )
    ]

    private static func advance(_ id: String, _ title: String, _ date: String, _ parentId: String, _ source: String) -> YorushikaRelease {
        let parent = albumsAndSingles.first { $0.id == parentId }!
        return YorushikaRelease(id: id, title: title, romaji: title, year: String(date.prefix(4)), releaseDate: date,
            kind: "Single", category: .band, description: parent.title, coverAssetName: parent.coverAssetName,
            coverUrl: parent.coverUrl, artist: parent.artist, credit: "", sourceUrl: source, tracks: [title])
    }

    private static let builtInReleases = albumsAndSingles + [
        advance("band-advance-67", "プレイシック", "2025-12-22", "second-person", "https://yorushika.com/discography/detail/67/"),
        advance("band-advance-66", "修羅", "2025-08-08", "second-person", "https://yorushika.com/discography/detail/66/"),
        advance("band-advance-64", "火星人", "2025-05-09", "second-person", "https://yorushika.com/discography/detail/64/"),
        advance("band-advance-60", "へび", "2025-01-17", "second-person", "https://yorushika.com/discography/detail/60/"),
        advance("band-advance-58", "太陽", "2024-11-22", "second-person", "https://yorushika.com/discography/detail/58/"),
        advance("band-advance-55", "アポリア", "2024-10-07", "second-person", "https://yorushika.com/discography/detail/55/"),
        advance("band-advance-53", "忘れてください", "2024-07-13", "second-person", "https://yorushika.com/discography/detail/53/"),
        advance("band-advance-51", "ルバート", "2024-05-29", "second-person", "https://yorushika.com/discography/detail/51/"),
        advance("band-advance-37", "晴る", "2024-01-05", "second-person", "https://yorushika.com/discography/detail/37/"),
        advance("band-advance-36", "月光浴", "2023-10-13", "second-person", "https://yorushika.com/discography/detail/36/"),
        advance("band-advance-29", "451", "2023-03-08", "magic-lantern", "https://yorushika.com/discography/detail/29/"),
        advance("band-advance-28", "アルジャーノン", "2023-02-06", "magic-lantern", "https://yorushika.com/discography/detail/28/"),
        advance("band-advance-26", "チノカテ", "2022-08-29", "magic-lantern", "https://yorushika.com/discography/detail/26/"),
        advance("band-advance-25", "左右盲", "2022-07-25", "magic-lantern", "https://yorushika.com/discography/detail/25/"),
        advance("band-advance-23", "ブレーメン", "2022-07-04", "magic-lantern", "https://yorushika.com/discography/detail/23/"),
        advance("band-advance-22", "月に吠える", "2021-10-06", "magic-lantern", "https://yorushika.com/discography/detail/22/"),
        advance("band-advance-21", "老人と海", "2021-08-18", "magic-lantern", "https://yorushika.com/discography/detail/21/"),
        advance("band-advance-20", "又三郎", "2021-06-07", "magic-lantern", "https://yorushika.com/discography/detail/20/"),
        advance("band-advance-17", "春泥棒", "2021-01-09", "creation", "https://yorushika.com/discography/detail/17/"),
        advance("band-advance-16", "風を食む", "2020-10-07", "creation", "https://yorushika.com/discography/detail/16/"),
        advance("band-advance-14", "盗作", "2020-07-22", "plagiarism", "https://yorushika.com/discography/detail/14/"),
        advance("band-advance-13", "思想犯", "2020-06-24", "plagiarism", "https://yorushika.com/discography/detail/13/"),
        advance("band-advance-12", "春ひさぎ", "2020-06-03", "plagiarism", "https://yorushika.com/discography/detail/12/"),
        advance("band-advance-3", "花に亡霊", "2020-04-22", "plagiarism", "https://yorushika.com/discography/detail/3/"),
        advance("band-advance-1", "夜行", "2020-03-04", "plagiarism", "https://yorushika.com/discography/detail/1/"),
        advance("band-advance-4", "心に穴が空いた", "2019-06-24", "elma", "https://yorushika.com/discography/detail/4/"),
        advance("band-advance-cappuccino", "雨とカプチーノ", "2019-08-02", "elma", "https://www.universal-music.co.jp/yorushika/news/2019-08-01/"),
        advance("band-advance-parade", "パレード", "2019-03-15", "dakara-boku-wa", "https://yorushika.com/news/detail/10517"),
        advance("band-advance-ainijou", "藍二乗", "2018-12-28", "dakara-boku-wa", "https://yorushika.com/news/detail/10417"),
    ]

    private static let simplifiedToJpKanji: [Character: Character] = [
        "诗": "詩", "书": "書", "蓝": "藍", "乘": "乗", "弹": "弾", "灵": "霊", "云": "雲", "强": "強",
        "樱": "桜", "风": "風", "灯": "燈", "电": "電", "车": "車", "飞": "飛", "鸟": "鳥", "龙": "龍",
        "乐": "楽", "梦": "夢", "泪": "涙", "伤": "傷", "谎": "嘘", "卖": "売", "买": "買", "听": "聴",
        "说": "説", "话": "話", "读": "読", "见": "見", "东": "東", "门": "門", "间": "間", "开": "開",
        "关": "関", "阳": "陽", "阴": "陰", "际": "際", "离": "離", "难": "難", "雾": "霧", "响": "響",
        "页": "頁", "顶": "頂", "题": "題", "颜": "顔", "愿": "願", "类": "類", "顾": "顧", "显": "顕",
        "飘": "飄", "饮": "飲", "饭": "飯", "馆": "館", "马": "馬", "驱": "駆", "验": "験", "骑": "騎",
        "骚": "騒", "鱼": "魚", "鲜": "鮮", "鸣": "鳴", "鸦": "鴉", "鹤": "鶴", "黑": "黒", "齿": "歯",
        "龄": "齢", "邮": "郵", "钟": "鐘", "镜": "鏡", "铁": "鉄", "银": "銀", "钱": "銭", "错": "錯",
        "长": "長", "闪": "閃", "闭": "閉", "问": "問", "闻": "聞", "线": "線", "纸": "紙", "红": "紅",
        "绿": "緑", "终": "終", "绝": "絶", "绘": "絵", "续": "続", "维": "維", "网": "網", "罗": "羅",
        "义": "義", "联": "聯", "脑": "脳", "脏": "臓", "脸": "顔", "节": "節", "苏": "蘇", "苍": "蒼",
        "药": "薬", "观": "観", "觉": "覚", "亲": "親", "记": "記", "讲": "講", "许": "許", "论": "論",
        "访": "訪", "设": "設", "证": "証", "评": "評", "识": "識", "诉": "訴", "词": "詞", "译": "訳",
        "试": "試", "诚": "誠", "语": "語", "误": "誤", "请": "請", "诺": "諾", "谁": "誰", "调": "調",
        "谈": "談", "谢": "謝", "谨": "謹", "谱": "譜", "负": "負", "财": "財", "责": "責", "败": "敗",
        "货": "貨", "质": "質", "贪": "貪", "贫": "貧", "购": "購", "贵": "貴", "费": "費", "贼": "賊",
        "资": "資", "赏": "賞", "赖": "頼", "赛": "賽", "赞": "賛", "赠": "贈", "跃": "躍", "转": "転",
        "轮": "輪", "软": "軟", "轻": "軽", "载": "載", "辉": "輝", "输": "輸", "边": "辺", "达": "達",
        "迁": "遷", "过": "過", "运": "運", "还": "還", "这": "這", "进": "進", "远": "遠", "违": "違",
        "连": "連", "迟": "遅", "适": "適", "选": "選", "遗": "遺", "邻": "隣", "郁": "鬱", "乡": "郷",
        "醉": "酔", "采": "採", "释": "釈", "针": "針", "铃": "鈴", "铜": "銅", "铭": "銘", "锋": "鋒",
        "键": "鍵", "镇": "鎮", "锁": "鎖", "锈": "錆", "锐": "鋭"
    ]

    private static let songAliasGroups: [[String]] = [
        ["雲を抜け風下へ私だけ", "Beyond the Clouds, Only Me Downwind"],
        ["あぶく", "Bubble"],
        ["早朝、郵便受け", "Early Morning, Mailbox"],
        ["雲になる", "Become a Cloud"],
        ["花も騒めく", "The Flowers Are Also Noisy"],
        ["魔性", "Devilishness"],
        ["太陽", "Sun"],
        ["晴る", "Sunny", "haru"],
        ["忘れてください", "Forget It"],
        ["修羅", "Shura"],
        ["火星人", "Martian"],
        ["火葬", "Cremation"],
        ["啄木鳥", "Woodpecker"],
        ["月光浴", "Moonbath"],
        ["千鳥", "Plover"],
        ["海へ", "To the Sea"],
        ["夏の肖像", "Portrait of Summer"],
        ["都落ち", "Miyakoochi"],
        ["雪国", "Yukiguni"],
        ["月に吠える", "Howl at the Moon"],
        ["又三郎", "Matasaburo"],
        ["靴の花火", "Fireworks Beneath My Shoes"],
        ["老人と海", "The Old Man and the Sea"],
        ["左右盲", "Left-Right Confusion", "sayuumou"],
        ["第一夜", "The First Night"],
        ["第ニ夜", "The Second Night", "第二夜"],
        ["第三夜", "The Third Night"],
        ["第四夜", "The Fourth Night"],
        ["第五夜", "The Fifth Night"],
        ["第六夜", "The Sixth Night"],
        ["第七夜", "The Seventh Night"],
        ["第八夜", "The Eighth Night"],
        ["第九夜", "The Ninth Night"],
        ["第十夜", "The Tenth Night"],
        ["創作", "Creation"],
        ["強盗と花束", "Robber and Bouquet", "强盗与花束", "强盗和花束", "The Robber and the Bouquet", "Robber And Bouquet", "goutou to hanataba"],
        ["春泥棒", "Spring Thief", "春泥棒小偷", "haru dorobou"],
        ["風を食む", "Eat the Wind", "kaze wo hamu"],
        ["嘘月", "Liar", "Liar Moon", "Hollow Moon", "usotsuki"],
        ["盗作", "Plagiarism", "tousaku"],
        ["音楽泥棒の自白", "Confession of Plagiarist"],
        ["昼鳶", "Burglar"],
        ["春ひさぎ", "Prostitution"],
        ["爆弾魔", "Bomber", "爆弹魔", "bakudanma"],
        ["青年期、空き巣", "Adolescent, Burglar"],
        ["花人局", "Flower and Badger Game"],
        ["朱夏期、音楽泥棒", "Middle Age, Plagiarist"],
        ["思想犯", "Thoughtcrime", "shisouhan"],
        ["逃亡", "Escape", "逃亡者"],
        ["幼年期、思い出の中", "Childhood, in Memories"],
        ["夜行", "Night Journey", "yakou"],
        ["花に亡霊", "Ghost in a Flower", "花之亡灵", "花中的亡灵", "花中亡灵", "hana ni bourei"],
        ["車窓", "Train Window"],
        ["憂一乗", "Melancholy, One Passenger"],
        ["夕凪、某、花惑い", "Evening Calm, Somewhere, Fireworks"],
        ["雨とカプチーノ", "Rain with Cappuccino", "雨与卡布奇诺", "Rain and Cappuccino", "ame to cappuccino"],
        ["湖の街", "Lakeside Town"],
        ["神様のダンス", "Dance of You"],
        ["雨晴るる", "After the Rain"],
        ["歩く", "Walk"],
        ["心に穴が空いた", "Hole in the Heart"],
        ["森の教会", "Church in the Forest"],
        ["海底、月明かり", "Seabed, Moonlight"],
        ["藍二乗", "Blur", "蓝二乘", "Deep Indigo", "ai nijou"],
        ["八月、某、月明かり", "August, a Certain Place, Moonlight"],
        ["詩書きとコーヒー", "Songwriting and Coffee", "Poetry and Coffee", "utakaki to coffee"],
        ["踊ろうぜ", "Let's Dance"],
        ["六月は雨上がりの街を書く", "In June, I'll Write About the Town After the Rain"],
        ["五月は花緑青の窓辺から", "In May, from the Emerald-Green by the Window"],
        ["夜紛い", "False Night"],
        ["負け犬にアンコールはいらない", "A Loser Doesn't Need an Encore"],
        ["前世", "Previous Life"],
        ["落下", "Falling"],
        ["準透明少年", "Semi-Transparent Boy"],
        ["冬眠", "Hibernation"],
        ["夏、バス停、君を待つ", "Summer, Bus Stop, Waiting for You"],
        ["夏陰、ピアノを弾く", "Playing Piano in the Shadow of Summer"],
        ["言って。", "Say It.", "Say It", "itte"],
        ["飛行", "Flying Free"],
        ["雲と幽霊", "The Clouds and the Ghost", "Clouds and the Ghost", "kumo to yuurei"],
        ["三月と狼少年", "March and the Boy Who Cried Wolf"],
        ["歌う睡蓮", "Singing Water Lily"],
        ["花降らし", "Raining Flowers"],
        ["落花", "Falling Flowers"],
        ["泣いた振りをした", "I Pretended to Cry"],
        ["白ゆき", "Snow White"],
        ["落陽", "Sunset"],
        ["白ゆきの独白", "Snow White's Monologue"],
        ["花と水飴、最終電車", "Flowers and Syrup, the Final Train"],
        ["無人駅", "Unmanned Station"],
        ["始発カフカ", "First Train and Kafka", "始発とカフカ"],
        ["昼青", "Afternoon Blue"],
        ["拝啓、夏に溺れる", "Dear, Drowning in Summer"],
        ["透明エレジー", "Transparent Elegy", "toumei elegy"],
        ["夜祭前に", "Before the Night Festival"],
        ["着火、カウントダウン", "Ignition, Countdown"],
        ["敬具", "Sincerely Yours"],
        ["夜明けと蛍", "Daybreak and Fireflies", "Dawn and Fireflies", "yoake to hotaru"],
        ["一人きりロックショー", "Lonely Rock Show"],
        ["七月、影法師、藍色、ロッカー", "July, Silhouettes, Indigo, Locker"],
        ["背景、夏に溺れる", "Background, Drowning in Summer"],
        ["夜に染まるまで", "Until the Night Paints Me"],
        ["劇場愛歌", "Theater Love Song"],
        ["時をめくる指", "#時をめくる指"],
        ["だから僕は音楽を辞めた", "所以我放弃了音乐", "所以我放弃音乐", "That Is Why I Gave Up on Music", "That's Why I Gave Up on Music"],
        ["ただ君に晴れ", "只为你放晴", "Just a Sunny Day for You", "tada kimi ni hare"],
        ["8/31", "8i31"],
        ["7/13", "7i13"],
        ["5/6", "5i6"],
        ["4/10", "4i10"],
        ["アルジャーノン", "Algernon"],
        ["ヒッチコック", "Hitchcock"],
        ["ノーチラス", "Nautilus"],
        ["エイミー", "Amy"],
        ["エルマ", "Elma"],
        ["パレード", "Parade"],
        ["ウミユリ海底譚", "Tale of the Deep-Sea Lily", "umiyuri kaiteitan"]
    ]

    private static let allAliasGroups: [[String]] = songAliasGroups + VerifiedEnglishTitles.titleGroups

    // Keep aliases only when every matching group points to the same Japanese
    // title. This prevents repeated titles such as Hitchcock from collapsing
    // separate album editions.
    private static let aliasLookup: [String: Set<String>] = {
        var grouped: [String: [[String]]] = [:]
        for group in allAliasGroups {
            let keys = Set(group.map { normalizeKey($0) }.filter { !$0.isEmpty })
            for key in keys { grouped[key, default: []].append(group) }
        }
        var result: [String: Set<String>] = [:]
        for (key, groups) in grouped {
            let roots = Set(groups.map { normalizeKey($0[0]) })
            if roots.count == 1 { result[key] = Set(groups.flatMap { $0.map(normalizeKey) }) }
        }
        return result
    }()

    public static func stripTrackDecorations(_ rawTitle: String) -> String {
        var title = rawTitle.trimmingCharacters(in: .whitespacesAndNewlines)
        if let range = title.range(of: " - ") {
            let prefix = String(title[..<range.lowerBound]).trimmingCharacters(in: .whitespaces)
            if prefix.allSatisfy({ $0.isNumber }) || isYorushikaFamilyArtist(prefix) {
                title = String(title[range.upperBound...]).trimmingCharacters(in: .whitespaces)
            }
        }
        title = title.replacingOccurrences(of: #"^\s*\d{1,3}\s*[.\-_\s]+\s*"#, with: "", options: .regularExpression)
        if let range = title.range(of: #"[（(][^()（）]+[)）]\s*$"#, options: .regularExpression) {
            let base = String(title[..<range.lowerBound]).trimmingCharacters(in: .whitespaces)
            let caption = String(title[range].dropFirst().dropLast())
            if aliasLookup[normalizeKey(base)]?.contains(normalizeKey(caption)) == true { return base }
        }
        return title.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    public static func normalizeKey(_ value: String) -> String {
        let nfkc = value.precomposedStringWithCompatibilityMapping
        var mapped = String()
        mapped.reserveCapacity(nfkc.count)
        for ch in nfkc {
            mapped.append(simplifiedToJpKanji[ch] ?? ch)
        }
        let lower = mapped.lowercased()
        return lower.replacingOccurrences(of: #"[\s\p{P}\p{S}]+"#, with: "", options: .regularExpression)
    }

    public static func localizedSongTitle(_ name:String,setting:Int,language:AppLanguage)->String{
        let mode=setting==0 ? (language == .en ? 3:language == .ja ? 1:2):setting
        guard let group=allAliasGroups.first(where:{$0.contains{normalizeKey($0)==normalizeKey(name)}}),let first=group.first else{return name}
        let value:String?
        switch mode{
        case 1:value=displayCatalogTitle(first)
        case 2:value=group.dropFirst().first{$0.range(of:#"^[\p{Han}\s]+$"#,options:.regularExpression) != nil}
        case 3:value=group.dropFirst().first{$0.range(of:#"^[A-Za-z0-9 ,.'!?&:/–-]+$"#,options:.regularExpression) != nil}
        default:value=nil
        }
        return value ?? displayCatalogTitle(first)
    }

    static func titleKeys(_ title: String) -> Set<String> {
        let key = normalizeKey(stripTrackDecorations(title))
        guard !key.isEmpty else { return [] }
        return aliasLookup[key] ?? [key]
    }

    public static func sameSongTitle(_ a: String, _ b: String) -> Bool {
        let ka = normalizeKey(stripTrackDecorations(a))
        let kb = normalizeKey(stripTrackDecorations(b))
        if ka.isEmpty || kb.isEmpty { return false }
        if ka == kb { return true }
        if let al = aliasLookup[ka], al.contains(kb) { return true }
        if let bl = aliasLookup[kb], bl.contains(ka) { return true }
        return false
    }

    private static func isYorushikaFamilyArtist(_ artist: String) -> Bool {
        let low = artist.lowercased()
        return low.contains("ヨルシカ") || low.contains("yorushika") || low.contains("夜鹿") ||
            low.contains("n-buna") || low.contains("nbuna") || low.contains("ナブナ") || low.contains("suis")
    }

    private static func artistMatchesCategory(_ artist: String, release: YorushikaRelease) -> Bool {
        let trimmed = artist.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return true }
        let credits = OnlineTrackMatcher.splitArtists(trimmed)
        let expected = OnlineTrackMatcher.splitArtists(release.artist)
        if expected.contains(where: credits.contains) { return true }
        switch release.category {
        case .band: return credits.contains("ヨルシカ")
        case .nbuna, .collabN: return credits.contains("nbuna")
        case .suis, .collabS: return credits.contains("suis")
        default: return expected.isEmpty
        }
    }

    public static func assignmentKey(releaseId: String, trackTitle: String) -> String {
        "\(releaseId)::\(trackTitle)"
    }

    public static func exclusionKey(trackId: String, releaseId: String, trackTitle: String) -> String {
        "\(trackId)::\(releaseId)::\(trackTitle)"
    }

    public static func matchingTracks(
        tracks: [MediaTrack],
        release: YorushikaRelease,
        trackTitle: String,
        manualAssignments: [String: String] = [:],
        exclusions: Set<String> = []
    ) -> [MediaTrack] {
        let slotKey = assignmentKey(releaseId: release.id, trackTitle: trackTitle)
        return tracks.filter { track in
            if let manual = manualAssignments[track.id] {
                return manual == slotKey
            }
            let exKey = exclusionKey(trackId: track.id, releaseId: release.id, trackTitle: trackTitle)
            if exclusions.contains(exKey) { return false }
            let key = normalizeKey(stripTrackDecorations(track.title))
            let edition = track.releaseId ?? (track.album.isEmpty ? nil :
                matchReleaseId(trackTitle: track.title, album: track.album, artist: track.artist))
            if let edition { return edition == release.id && slotKeys(release.id, trackTitle).contains(key) }
            return !release.id.hasPrefix("band-advance-") && track.album.isEmpty && titleKeys(trackTitle).contains(key) && artistMatchesCategory(track.artist, release: release)
        }
    }

    public static func matchedReleaseTrackCount(
        tracks: [MediaTrack],
        release: YorushikaRelease,
        manualAssignments: [String: String] = [:],
        exclusions: Set<String> = []
    ) -> Int {
        release.tracks.filter { !matchingTracks(tracks: tracks, release: release, trackTitle: $0, manualAssignments: manualAssignments, exclusions: exclusions).isEmpty }.count
    }

    public static func unmatchedLocalTracks(
        tracks: [MediaTrack],
        manualAssignments: [String: String] = [:],
        exclusions: Set<String> = []
    ) -> [MediaTrack] {
        tracks.filter { track in
            if track.filePath.hasPrefix("online://") { return false }
            if manualAssignments[track.id] != nil { return false }
            return !releases.contains { release in
                release.tracks.contains { slot in
                    !matchingTracks(tracks: [track], release: release, trackTitle: slot,
                                    manualAssignments: manualAssignments, exclusions: exclusions).isEmpty
                }
            }
        }
    }

    // 当前生效的作品目录（内置目录 + 远程 catalog-updates.json 合并结果）
    public private(set) static var releases: [YorushikaRelease] = builtInReleases
    public private(set) static var remoteVersion: Int = 0
    private static let releasesLock = NSLock()

    /// 将远程同步到的新作品与简介合并进内存目录，返回新增或更新条数。
    @discardableResult
    public static func applyRemoteReleases(
        _ remoteReleases: [YorushikaRelease],
        descriptions: [String: String] = [:]
    ) -> Int {
        guard !remoteReleases.isEmpty || !descriptions.isEmpty else { return 0 }
        releasesLock.lock()
        defer { releasesLock.unlock() }
        var map = Dictionary(uniqueKeysWithValues: releases.map { ($0.id, $0) })
        var changed = 0
        for item in remoteReleases {
            if item.id.hasPrefix("itunes-"), builtInReleases.contains(where: { official in
                official.category == item.category && official.artist == item.artist &&
                official.releaseDate == item.releaseDate && titleKeys(official.title).contains(normalizeKey(item.title)) &&
                !official.tracks.isEmpty && official.tracks.count == item.tracks.count &&
                zip(official.tracks, item.tracks).allSatisfy { sameSongTitle($0.0, $0.1) }
            }) { continue }
            let mergedDesc = descriptions[item.id] ?? item.description
            let merged = YorushikaRelease(
                id: item.id,
                title: item.title,
                romaji: item.romaji,
                year: item.year,
                releaseDate: item.releaseDate,
                kind: item.kind,
                category: item.category,
                description: mergedDesc,
                coverAssetName: item.coverAssetName,
                coverUrl: item.coverUrl,
                artist: item.artist,
                credit: item.credit,
                sourceUrl: item.sourceUrl,
                tracks: item.tracks
            )
            if map[item.id] != merged {
                map[item.id] = merged
                changed += 1
            }
        }
        for (id, desc) in descriptions {
            if let existing = map[id], existing.description != desc {
                map[id] = YorushikaRelease(
                    id: existing.id,
                    title: existing.title,
                    romaji: existing.romaji,
                    year: existing.year,
                    releaseDate: existing.releaseDate,
                    kind: existing.kind,
                    category: existing.category,
                    description: desc,
                    coverAssetName: existing.coverAssetName,
                    coverUrl: existing.coverUrl,
                    artist: existing.artist,
                    credit: existing.credit,
                    sourceUrl: existing.sourceUrl,
                    tracks: existing.tracks
                )
                changed += 1
            }
        }
        if changed > 0 {
            releases = map.values.sorted { $0.releaseDate > $1.releaseDate }
            remoteVersion += 1
        }
        return changed
    }

    public static func releases(for category: ReleaseCategory) -> [YorushikaRelease] {
        switch category {
        case .all: return releases
        case .other: return []
        default: return releases.filter { $0.category == category }
        }
    }

    public static func releasesChronological(_ items: [YorushikaRelease] = releases) -> [YorushikaRelease] {
        items.sorted { $0.releaseDate > $1.releaseDate }
    }

    public static func release(for id: String?) -> YorushikaRelease? {
        guard let id else { return nil }
        return releases.first { $0.id == id }
    }

    public static func matchReleaseId(for trackTitle: String) -> String? {
        matchReleaseId(trackTitle: trackTitle, album: "")
    }

    private static let albumAliases = [
        "collab-band-shadow": ["井上陽水トリビュート"],
        "collab-band-unravel": ["Tribute to Khaos", "unravel - Single"],
        "suis-少年時代 (あの夏のルカ ver.)": ["あの夏のルカ (オリジナル・サウンドトラック)"],
    ]

    static func albumKeys(_ release: YorushikaRelease) -> Set<String> {
        let names = [release.title, release.romaji] + (VerifiedEnglishTitles.albums[release.id]?.albums ?? [])
        return Set((names + (albumAliases[release.id] ?? [])).map(normalizeKey).filter { !$0.isEmpty })
    }

    // Provider-specific local spellings from desktop catalog-local-variants.ts.
    private static let localVariants = [
        "dakara-boku-wa::8/31": ["8I31"],
        "dakara-boku-wa::7/13": ["7I13"],
        "dakara-boku-wa::5/6": ["5I6"],
        "dakara-boku-wa::4/10": ["4I10"],
        "dakara-boku-wa::詩書きとコーヒー": ["詩書きとコーヒー (作诗和饮咖啡)"],
        "dakara-boku-wa::五月は花緑青の窓辺から": ["五月は花緑青の窓辺から (五月始于花绿青的窗边)"],
        "dakara-boku-wa::踊ろうぜ": ["踊ろうぜ (来一起跳舞吧)"],
        "dakara-boku-wa::パレード": ["パレード (盛装游行)"],
        "dakara-boku-wa::エルマ": ["エルマ (Elma)"],
        "dakara-boku-wa::六月は雨上がりの街を書く": ["六月は雨上がりの街を書く (六月写下雨后的街道)"],
        "elma::エイミー": ["エイミー (Eimy)"],
        "elma::夕凪、某、花惑い": ["夕凪、某、花惑い (傍晚风平浪静、某处、烟火)"],
        "elma::海底、月明かり": ["海底、月明かり (海底，月光)"],
    ]

    static func slotKeys(_ releaseId: String, _ slot: String) -> Set<String> {
        let extras: [String]
        switch releaseId {
        case "collab-n-unravel": extras = ["unravel"]
        case "suis-少年時代 (あの夏のルカ ver.)": extras = ["少年時代"]
        default: extras = VerifiedEnglishTitles.recordings[releaseId]?[slot] ?? []
        }
        let local = localVariants[assignmentKey(releaseId: releaseId, trackTitle: slot)] ?? []
        return titleKeys(slot).union((extras + local).map(normalizeKey))
    }

    public static func matchReleaseId(trackTitle: String, album: String = "", artist: String = "") -> String? {
        let key = normalizeKey(stripTrackDecorations(trackTitle))
        guard !key.isEmpty else { return nil }
        let albumKey = normalizeKey(album)
        let matches = releases.filter { release in
            if albumKey.isEmpty && release.id.hasPrefix("band-advance-") { return false }
            if !albumKey.isEmpty && !albumKeys(release).contains(albumKey) &&
                !(albumKey.hasSuffix("single") && titleKeys(release.title).contains(String(albumKey.dropLast(6)))) { return false }
            if !artistMatchesCategory(artist, release: release) { return false }
            return release.tracks.contains { slot in
                let keys = albumKey.isEmpty ? titleKeys(slot) : slotKeys(release.id, slot)
                return keys.contains(key)
            }
        }
        return matches.count == 1 ? matches[0].id : nil
    }
}
