package com.yorushika.player.core

import java.text.Normalizer

object CatalogData {
    val officialMvTracks: Set<String> = setOf(
        "だから僕は音楽を辞めた", "ただ君に晴れ", "雨とカプチーノ", "パレード", "藍二乗", "雲と幽霊", "ヒッチコック", "準透明少年", "春泥棒", "風を食む", "盗作", "ブレーメン", "月に吠える", "又三郎", "ノーチラス", "夜行", "春ひさぎ", "太陽", "心に穴が空いた",
    )

    fun hasVerifiedOfficialVideo(trackTitle: String): Boolean {
        val key = normalizeKey(trackTitle)
        return officialMvTracks.any { normalizeKey(it) == key }
    }

    private val displayTitleOverrides: Map<String, String> = mapOf(
        "始発カフカ" to "始発とカフカ",
        "第ニ夜" to "第二夜",
        "時をめくる指" to "#時をめくる指",
    )

    fun displayCatalogTitle(title: String): String = displayTitleOverrides[title] ?: title

    private val albumsAndSingles: List<YorushikaRelease> = listOf(
        YorushikaRelease(
            id = "second-person",
            title = "二人称",
            romaji = "Nininshou",
            year = "2026",
            releaseDate = "2026-03-04",
            kind = "Concept Album",
            category = ReleaseCategory.BAND,
            description = "以书信与第二人称叙事串联的概念专辑，收录《晴る》《太陽》《火星人》《修羅》等 22 首作品。",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b0f4bb69f886926b8ad8f16ead07f38c.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/70/",
            tracks = listOf("早朝、郵便受け", "雲になる", "花も騒めく", "魔性", "プレイシック", "ポスト春", "太陽", "晴る", "忘れてください", "修羅", "火星人", "ルバート", "火葬", "アポリア", "へび", "うめき", "啄木鳥", "ヒッチコック", "月光浴", "千鳥", "櫂", "海へ"),
        ),
        YorushikaRelease(
            id = "magic-lantern",
            title = "幻燈",
            romaji = "Gentou",
            year = "2023",
            releaseDate = "2023-04-05",
            kind = "Music Art Book",
            category = ReleaseCategory.BAND,
            description = "以文学名篇为灵感的音乐画集，收录《左右盲》《アルジャーノン》《451》《又三郎》等 25 曲。",
            coverKey = "magic_lantern",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/000049e271bc349f0a25bd427a43f0c7.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/30/",
            tracks = listOf("夏の肖像", "都落ち", "ブレーメン", "チノカテ", "雪国", "月に吠える", "451", "パドドゥ", "又三郎", "靴の花火", "老人と海", "さよならモルテン", "いさな", "左右盲", "アルジャーノン", "第一夜", "第ニ夜", "第三夜", "第四夜", "第五夜", "第六夜", "第七夜", "第八夜", "第九夜", "第十夜"),
        ),
        YorushikaRelease(
            id = "creation",
            title = "創作",
            romaji = "Sousaku",
            year = "2021",
            releaseDate = "2021-01-27",
            kind = "EP",
            category = ReleaseCategory.BAND,
            description = "以春风与创作为题的五曲短篇集，收录《強盗と花束》《春泥棒》《風を食む》《嘘月》。",
            coverKey = "creation",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1b2e9db3844bbda3f9bb1b38a93ed79a.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/18/",
            tracks = listOf("強盗と花束", "春泥棒", "創作", "風を食む", "嘘月"),
        ),
        YorushikaRelease(
            id = "plagiarism",
            title = "盗作",
            romaji = "Tousaku",
            year = "2020",
            releaseDate = "2020-07-29",
            kind = "3rd Full Album",
            category = ReleaseCategory.BAND,
            description = "关于「破坏冲动」与音乐窃贼的长篇概念专辑，收录《盗作》《思想犯》《夜行》《花に亡霊》。",
            coverKey = "plagiarism",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/d46f335b9c9bcc9eadbfd1444e58e113.png",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/15/",
            tracks = listOf("音楽泥棒の自白", "昼鳶", "春ひさぎ", "爆弾魔", "青年期、空き巣", "レプリカント", "花人局", "朱夏期、音楽泥棒", "盗作", "思想犯", "逃亡", "幼年期、思い出の中", "夜行", "花に亡霊"),
        ),
        YorushikaRelease(
            id = "elma",
            title = "エルマ",
            romaji = "Elma",
            year = "2019",
            releaseDate = "2019-08-28",
            kind = "2nd Full Album",
            category = ReleaseCategory.BAND,
            description = "沿着艾米的足迹，在瑞典旅途中写下的回信与日记，收录《雨とカプチーノ》《心に穴が空いた》《ノーチラス》。",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/e92d3f7feab94300fddae604738c9e02.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/2/",
            tracks = listOf("車窓", "憂一乗", "夕凪、某、花惑い", "雨とカプチーノ", "湖の街", "神様のダンス", "雨晴るる", "歩く", "心に穴が空いた", "森の教会", "声", "エイミー", "海底、月明かり", "ノーチラス"),
        ),
        YorushikaRelease(
            id = "dakara-boku-wa",
            title = "だから僕は音楽を辞めた",
            romaji = "Dakara Boku wa Ongaku wo Yameta",
            year = "2019",
            releaseDate = "2019-04-10",
            kind = "1st Full Album",
            category = ReleaseCategory.BAND,
            description = "艾米写给艾尔玛的告别信与十四首旅途记录，收录《藍二乗》《パレード》《エルマ》。",
            coverKey = "music",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/f75d17e2ec5cebfb81fd579348cc7a11.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/6/",
            tracks = listOf("8/31", "藍二乗", "八月、某、月明かり", "詩書きとコーヒー", "7/13", "踊ろうぜ", "六月は雨上がりの街を書く", "五月は花緑青の窓辺から", "夜紛い", "5/6", "パレード", "エルマ", "4/10", "だから僕は音楽を辞めた"),
        ),
        YorushikaRelease(
            id = "makeinu",
            title = "負け犬にアンコールはいらない",
            romaji = "Makeinu ni Encore wa Iranai",
            year = "2018",
            releaseDate = "2018-05-09",
            kind = "2nd Mini Album",
            category = ReleaseCategory.BAND,
            description = "夜鹿第二张迷你专辑，收录《ヒッチコック》《ただ君に晴れ》《冬眠》《準透明少年》。",
            coverKey = "music",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/9088008c68f0cc13f0024397770a066a.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/7/",
            tracks = listOf("前世", "負け犬にアンコールはいらない", "爆弾魔", "ヒッチコック", "落下", "準透明少年", "ただ君に晴れ", "冬眠", "夏、バス停、君を待つ"),
        ),
        YorushikaRelease(
            id = "natsukusa",
            title = "夏草が邪魔をする",
            romaji = "Natsukusa ga Jama wo Suru",
            year = "2017",
            releaseDate = "2017-06-28",
            kind = "1st Mini Album",
            category = ReleaseCategory.BAND,
            description = "夜鹿出道首张迷你专辑，收录《言って。》《雲と幽霊》《靴の花火》《カトレア》。",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1f2525fb9bbf8f42904fe4af3a09e87a.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/8/",
            tracks = listOf("夏陰、ピアノを弾く", "カトレア", "言って。", "あの夏に咲け", "飛行", "靴の花火", "雲と幽霊"),
        ),
        YorushikaRelease(
            id = "tsuki-wo-aruiteiru",
            title = "月を歩いている",
            romaji = "Tsuki wo Aruiteiru",
            year = "2016",
            releaseDate = "2016-07-06",
            kind = "n-buna 2nd Album",
            category = ReleaseCategory.NBUNA,
            description = "n-buna 以童话为题材的个人概念专辑，收录《白ゆき》《ラプンツェル》《花降らし》《かぐや》。",
            coverKey = "magic_lantern",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/117c65b2b4dab0cf36b9024532972819.jpeg",
            artist = "n-buna",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/9/",
            tracks = listOf("モノローグ", "ルラ", "三月と狼少年", "歌う睡蓮", "花降らし", "落花", "泣いた振りをした", "白ゆき", "ラプンツェル", "落陽", "白ゆきの独白", "セロ弾き群青", "それでもいいよ。", "かぐや", "エピローグ"),
        ),
        YorushikaRelease(
            id = "hana-to-mizuame",
            title = "花と水飴、最終電車",
            romaji = "Hana to Mizuame, Saishuu Densha",
            year = "2015",
            releaseDate = "2015-07-22",
            kind = "n-buna 1st Album",
            category = ReleaseCategory.NBUNA,
            description = "n-buna 个人首张正式专辑，收录《ウミユリ海底譚》《透明エレジー》《夜明けと蛍》。",
            coverKey = "creation",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/3bc3f5ba81768e40905e3237f56bf103.jpeg",
            artist = "n-buna",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/10/",
            tracks = listOf("もうじき夏が終わるから", "無人駅", "始発カフカ", "ウミユリ海底譚", "昼青", "拝啓、夏に溺れる", "ヒグレギ", "透明エレジー", "夜祭前に", "メリュー", "着火、カウントダウン", "敬具", "ずっと空を見ていた", "夜明けと蛍", "花と水飴、最終電車"),
        ),
        YorushikaRelease(
            id = "curtain-call",
            title = "カーテンコールが止む前に",
            romaji = "Curtain Call ga Yamu Mae ni",
            year = "2014",
            releaseDate = "2014-04-26",
            kind = "n-buna Doujin Album",
            category = ReleaseCategory.NBUNA,
            description = "n-buna 早期同人概念专辑，收录《透明エレジー》《ウミユリ海底譚》《劇場愛歌》等 14 曲。",
            coverKey = "creation",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b91080c8ef26ae51385fe1d4b5b1e968.jpeg",
            artist = "n-buna",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/detail/11/",
            tracks = listOf("一人きりロックショー", "スロイド", "透明エレジー", "アイラ", "また雨が降ったら", "七月、影法師、藍色、ロッカー", "夕立ち(inst)", "背景、夏に溺れる", "カーテンコールが止む前に", "ウミユリ海底譚", "ハイカラ色の", "夜に染まるまで", "劇場愛歌", "さよならワンダーノイズ"),
        ),
        YorushikaRelease(
            id = "collab-n-hana-yuukei",
            title = "花に夕景",
            romaji = "花に夕景",
            year = "2016",
            releaseDate = "2016-06-01",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/00/7b/ef/007bef99-48b0-3ee2-d533-ddcb59307e1d/jacket_KSCL02728B00Z_550.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl = "https://www.sonymusic.co.jp/artist/sangatsunophantasia/info/468161",
            tracks = listOf("花に夕景"),
        ),
        YorushikaRelease(
            id = "collab-n-seishun",
            title = "青春なんていらないわ",
            romaji = "青春なんていらないわ",
            year = "2019",
            releaseDate = "2019-03-13",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 乐曲创作",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/d1/b9/05/d1b905e5-41ef-d904-bce8-f3d29305c0d8/jacket_VVCL01425B00Z_550.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 乐曲创作",
            sourceUrl = "https://yorushika.com/news/detail/11109",
            tracks = listOf("青春なんていらないわ"),
        ),
        YorushikaRelease(
            id = "collab-n-eien",
            title = "永遠はきらい",
            romaji = "永遠はきらい",
            year = "2019",
            releaseDate = "2019-07-10",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "上白石萌音 · 作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music113/v4/d5/dd/d6/d5ddd612-a5ca-53bf-65b1-452c4f442f3b/19UMGIM51182.rgb.jpg/600x600bb.jpg",
            artist = "上白石萌音",
            credit = "上白石萌音 · 作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/10598",
            tracks = listOf("永遠はきらい"),
        ),
        YorushikaRelease(
            id = "collab-band-shadow",
            title = "Make-up Shadow",
            romaji = "Make-up Shadow",
            year = "2019",
            releaseDate = "2019-11-27",
            kind = "Tribute",
            category = ReleaseCategory.BAND,
            description = "井上陽水出道五十周年致敬专辑的开场曲，由 n-buna 编曲、ヨルシカ演奏并演唱。",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music113/v4/e0/fc/7c/e0fc7c61-6a18-1da9-372b-a7394887be58/19UM1IM00586.rgb.jpg/600x600bb.jpg",
            artist = "ヨルシカ",
            credit = "井上陽水 · 致敬专辑",
            sourceUrl = "https://yorushika.com/news/detail/43",
            tracks = listOf("Make-up Shadow")
        ),
        YorushikaRelease(
            id = "collab-band-unravel",
            title = "unravel",
            romaji = "unravel",
            year = "2026",
            releaseDate = "2026-12-23",
            kind = "Tribute",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ为 TK from 凛として時雨 十五周年致敬专辑《Tribute to Khaos》录制的翻唱，同日发行单曲。",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/c2/9a/76/c29a769d-ac45-1e63-15c3-1cf24cd31457/4547366878325.jpg/600x600bb.jpg",
            artist = "ヨルシカ",
            credit = "TK from 凛として時雨 · 致敬专辑",
            sourceUrl = "https://yorushika.com/news/detail/11851",
            tracks = listOf("unravel")
        ),
        YorushikaRelease(
            id = "collab-n-unravel",
            title = "unravel (n-buna from ヨルシカ Remix Exhibition edit)",
            romaji = "unravel (n-buna from ヨルシカ Remix Exhibition edit)",
            year = "2021",
            releaseDate = "2021-02-10",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "TK from 凛として時雨 · n-buna Remix",
            coverKey = "plagiarism",
            coverUrl = "https://yorushika.com/static2/prod/public/yorushika/contents/information/cdb1af0629ddb6221c17ae2d602445c9.jpeg",
            artist = "TK from 凛として時雨",
            credit = "TK from 凛として時雨 · n-buna Remix",
            sourceUrl = "https://yorushika.com/news/detail/11242",
            tracks = listOf("unravel (n-buna from ヨルシカ Remix Exhibition edit)"),
        ),
        YorushikaRelease(
            id = "collab-band-uresansan",
            title = "憂、燦々",
            romaji = "憂、燦々",
            year = "2024",
            releaseDate = "2024-08-28",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "クリープハイプ · 致敬专辑",
            coverKey = "second_person",
            coverUrl = "https://www.creephyp.com/static/creephyp/contents/discography/3e5eea23403e014bce2f62804602e0db.jpeg",
            artist = "ヨルシカ",
            credit = "クリープハイプ · 致敬专辑",
            sourceUrl = "https://www.creephyp.com/news/detail/108060",
            tracks = listOf("憂、燦々"),
        ),
        YorushikaRelease(
            id = "collab-band-darma",
            title = "DARMA GRAND PRIX",
            romaji = "DARMA GRAND PRIX",
            year = "2025",
            releaseDate = "2025-11-19",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "RADWIMPS · 致敬专辑",
            coverKey = "second_person",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/ad/4b/b8/ad4bb84d-85f9-8902-6876-c7dd2f93c24a/25UM1IM78298.rgb.jpg/600x600bb.jpg",
            artist = "ヨルシカ",
            credit = "RADWIMPS · 致敬专辑",
            sourceUrl = "https://yorushika.com/news/detail/11733",
            tracks = listOf("DARMA GRAND PRIX"),
        ),
        YorushikaRelease(
            id = "collab-n-ao-minasoko",
            title = "青に水底",
            romaji = "青に水底",
            year = "2017",
            releaseDate = "2017-03-08",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/80/76/44/807644b6-9798-f5c1-9012-6c08864a8321/jacket_KSXX01356B00Z_550.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11116",
            tracks = listOf("青に水底"),
        ),
        YorushikaRelease(
            id = "collab-n-koi-otosu",
            title = "恋を落とす",
            romaji = "恋を落とす",
            year = "2018",
            releaseDate = "2018-11-21",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/10/24/91/102491d7-5c3d-69be-94b6-f1ddeec4a486/jacket_VVCL01357B00Z_550.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11110",
            tracks = listOf("恋を落とす"),
        ),
        YorushikaRelease(
            id = "collab-n-gairo",
            title = "街路、ライトの灯りだけ",
            romaji = "街路、ライトの灯りだけ",
            year = "2019",
            releaseDate = "2019-03-13",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/d1/b9/05/d1b905e5-41ef-d904-bce8-f3d29305c0d8/jacket_VVCL01425B00Z_550.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11108",
            tracks = listOf("街路、ライトの灯りだけ"),
        ),
        YorushikaRelease(
            id = "collab-n-kemuri",
            title = "煙",
            romaji = "煙",
            year = "2020",
            releaseDate = "2020-09-30",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "三月のパンタシア · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/3b/c9/d9/3bc9d991-1b11-3d6f-a427-1c29f433fba9/4547366474022.jpg/600x600bb.jpg",
            artist = "三月のパンタシア",
            credit = "三月のパンタシア · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11191",
            tracks = listOf("煙"),
        ),
        YorushikaRelease(
            id = "collab-n-kimi-janai",
            title = "君じゃない誰かと",
            romaji = "君じゃない誰かと",
            year = "2017",
            releaseDate = "2017-04-26",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "上野優華 · 作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/91/09/b5/9109b501-4fb6-79bd-442d-061dd1de9a75/KICM-1764-1400.jpg/600x600bb.jpg",
            artist = "上野優華",
            credit = "上野優華 · 作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11115",
            tracks = listOf("君じゃない誰かと"),
        ),
        YorushikaRelease(
            id = "collab-n-cake",
            title = "ケーキを焼く",
            romaji = "ケーキを焼く",
            year = "2017",
            releaseDate = "2017-05-17",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "さユり · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/7a/8c/51/7a8c519d-4042-5d06-ad23-61e7fe154781/jacket_BVCL00795B00Z_550.jpg/600x600bb.jpg",
            artist = "さユり",
            credit = "さユり · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11114",
            tracks = listOf("ケーキを焼く"),
        ),
        YorushikaRelease(
            id = "collab-n-rinne",
            title = "輪廻",
            romaji = "輪廻",
            year = "2018",
            releaseDate = "2018-07-04",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "みゆはん · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/b4/1e/73/b41e737f-c884-65c8-d7b5-61860d54ef4c/VICL-65022.jpg/600x600bb.jpg",
            artist = "みゆはん",
            credit = "みゆはん · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11113",
            tracks = listOf("輪廻"),
        ),
        YorushikaRelease(
            id = "collab-n-fantasic",
            title = "ファンタジック",
            romaji = "ファンタジック",
            year = "2018",
            releaseDate = "2018-11-07",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "井上苑子 · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/71/92/20/71922059-4922-746e-537a-888a268d3d7a/00602577168963.rgb.jpg/600x600bb.jpg",
            artist = "井上苑子",
            credit = "井上苑子 · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11112",
            tracks = listOf("ファンタジック"),
        ),
        YorushikaRelease(
            id = "collab-n-concerto",
            title = "可能性のコンチェルト",
            romaji = "可能性のコンチェルト",
            year = "2018",
            releaseDate = "2018-11-14",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "つばきファクトリー · 作曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music118/v4/53/b4/b7/53b4b766-73c1-dbfd-dce0-c4b0cf47ce55/EPCE-7453.jpg/600x600bb.jpg",
            artist = "つばきファクトリー",
            credit = "つばきファクトリー · 作曲",
            sourceUrl = "https://yorushika.com/news/detail/11111",
            tracks = listOf("可能性のコンチェルト"),
        ),
        YorushikaRelease(
            id = "collab-n-ash-remix",
            title = "ASH feat. Vaundy (n-buna from ヨルシカ Remix)",
            romaji = "ASH feat. Vaundy (n-buna from ヨルシカ Remix)",
            year = "2020",
            releaseDate = "2020-10-28",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "Nulbarich · Remix",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6d/ff/10/6dff1006-e9c3-5091-f825-18f4bc52fa12/VEATP-37933.jpg/600x600bb.jpg",
            artist = "Nulbarich",
            credit = "Nulbarich · Remix",
            sourceUrl = "https://yorushika.com/news/detail/11199",
            tracks = listOf("ASH feat. Vaundy (n-buna from ヨルシカ Remix)"),
        ),
        YorushikaRelease(
            id = "collab-n-hikari-are",
            title = "光あれ",
            romaji = "光あれ",
            year = "2021",
            releaseDate = "2021-01-20",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "岡野昭仁 · 作词",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/5a/26/a5/5a26a5f7-4a0b-d6af-7060-002affc2ac6f/4547366494167.jpg/600x600bb.jpg",
            artist = "岡野昭仁",
            credit = "岡野昭仁 · 作词",
            sourceUrl = "https://yorushika.com/news/detail/11219",
            tracks = listOf("光あれ"),
        ),
        YorushikaRelease(
            id = "collab-n-instant",
            title = "インスタント",
            romaji = "インスタント",
            year = "2023",
            releaseDate = "2023-08-23",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "岡野昭仁 · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/47/71/b3/4771b354-6e38-9e08-1673-d93a87220696/4547366637823.jpg/600x600bb.jpg",
            artist = "岡野昭仁",
            credit = "岡野昭仁 · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11540",
            tracks = listOf("インスタント"),
        ),
        YorushikaRelease(
            id = "collab-n-diamonds",
            title = "Diamonds",
            romaji = "Diamonds",
            year = "2021",
            releaseDate = "2021-06-23",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "上白石萌音 · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/32/a7/70/32a7709e-3b28-c280-2d96-e666971ed670/21UMGIM46790.rgb.jpg/600x600bb.jpg",
            artist = "上白石萌音",
            credit = "上白石萌音 · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11273",
            tracks = listOf("Diamonds"),
        ),
        YorushikaRelease(
            id = "collab-n-hatsukoi",
            title = "初恋",
            romaji = "初恋",
            year = "2021",
            releaseDate = "2021-07-16",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "神はサイコロを振らない × アユニ・D · 作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/71/97/c6/7197c657-1a1d-9ca5-02cf-8aa55c39ac41/21UMGIM59146.rgb.jpg/600x600bb.jpg",
            artist = "神はサイコロを振らない × アユニ・D",
            credit = "神はサイコロを振らない × アユニ・D · 作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11310",
            tracks = listOf("初恋"),
        ),
        YorushikaRelease(
            id = "collab-n-dinosaur",
            title = "真夏のダイナソー",
            romaji = "真夏のダイナソー",
            year = "2021",
            releaseDate = "2021-06-23",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "日食なつこ · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://ldandk.com/wp-content/uploads/2021/06/f407eae3de88da1ddc40c28dd2231dcc.jpg",
            artist = "日食なつこ",
            credit = "日食なつこ · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11292",
            tracks = listOf("真夏のダイナソー"),
        ),
        YorushikaRelease(
            id = "collab-n-chiharu",
            title = "ちはる",
            romaji = "ちはる",
            year = "2022",
            releaseDate = "2022-03-09",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "キタニタツヤ · 吉他",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/ae/7e/6b/ae7e6ba5-667b-6bb9-6fac-49be30b29a98/4547366556339.jpg/600x600bb.jpg",
            artist = "キタニタツヤ",
            credit = "キタニタツヤ · 吉他",
            sourceUrl = "https://yorushika.com/news/detail/11376",
            tracks = listOf("ちはる"),
        ),
        YorushikaRelease(
            id = "collab-n-your-trip",
            title = "your trip",
            romaji = "your trip",
            year = "2022",
            releaseDate = "2022-03-16",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "chilldspot · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/d3/df/f4/d3dff43b-34a1-2474-f8fa-7dd5bce2aebe/PCSP_04030_A.jpg/600x600bb.jpg",
            artist = "chilldspot",
            credit = "chilldspot · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11371",
            tracks = listOf("your trip"),
        ),
        YorushikaRelease(
            id = "collab-n-ex-darling",
            title = "ex ダーリン",
            romaji = "ex ダーリン",
            year = "2022",
            releaseDate = "2022-04-18",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "クリープハイプ · 编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/1c/0e/a5/1c0ea53a-038d-632d-1916-b053d792025f/22UMGIM29410.rgb.jpg/600x600bb.jpg",
            artist = "クリープハイプ",
            credit = "クリープハイプ · 编曲",
            sourceUrl = "https://yorushika.com/news/detail/11381",
            tracks = listOf("ex ダーリン"),
        ),
        YorushikaRelease(
            id = "collab-n-kiken-remix",
            title = "キケンナアソビ (n-buna from ヨルシカ Remix)",
            romaji = "キケンナアソビ (n-buna from ヨルシカ Remix)",
            year = "2021",
            releaseDate = "2021-07-07",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "クリープハイプ · Remix",
            coverKey = "plagiarism",
            coverUrl = "https://www.creephyp.com/static/creephyp/contents/discography/21d740116b7c3319906bf7a85db5b8ab.jpeg",
            artist = "クリープハイプ",
            credit = "クリープハイプ · Remix",
            sourceUrl = "https://yorushika.com/news/detail/11306",
            tracks = listOf("キケンナアソビ (n-buna from ヨルシカ Remix)"),
        ),
        YorushikaRelease(
            id = "collab-n-shinzo",
            title = "心臓",
            romaji = "心臓",
            year = "2022",
            releaseDate = "2022-10-19",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "藍井エイル · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/2d/4a/55/2d4a55cf-7661-077d-1d32-9ec6bcf07f58/4547366583175.jpg/600x600bb.jpg",
            artist = "藍井エイル",
            credit = "藍井エイル · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11421",
            tracks = listOf("心臓"),
        ),
        YorushikaRelease(
            id = "collab-n-tono",
            title = "遠野",
            romaji = "遠野",
            year = "2023",
            releaseDate = "2023-03-22",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "平畑徹也 · 吉他",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/4a/55/a3/4a55a30b-73ed-17da-b2fd-ec0ef0a1741f/PA00113413_0_161602_jacket.jpg/600x600bb.jpg",
            artist = "平畑徹也",
            credit = "平畑徹也 · 吉他",
            sourceUrl = "https://yorushika.com/news/detail/11460",
            tracks = listOf("遠野"),
        ),
        YorushikaRelease(
            id = "collab-n-haru-no-yume",
            title = "春の夢",
            romaji = "春の夢",
            year = "2023",
            releaseDate = "2023-04-12",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "JUNNA · 作词、作曲、编曲",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/83/6d/a7/836da7c5-83a4-1b7c-f798-100a4eb947d9/VTCL-60570.jpg/600x600bb.jpg",
            artist = "JUNNA",
            credit = "JUNNA · 作词、作曲、编曲",
            sourceUrl = "https://yorushika.com/news/detail/11492",
            tracks = listOf("春の夢"),
        ),
        YorushikaRelease(
            id = "collab-n-balk",
            title = "B∀LK",
            romaji = "B∀LK",
            year = "2023",
            releaseDate = "2023-01-18",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "SawanoHiroyuki[nZk] · 吉他；suis 演唱",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/8f/f9/88/8ff988ea-add7-55a9-7ab7-b2bde8a3d357/4547366600513.jpg/600x600bb.jpg",
            artist = "SawanoHiroyuki[nZk]",
            credit = "SawanoHiroyuki[nZk] · 吉他；suis 演唱",
            sourceUrl = "https://yorushika.com/news/detail/11667",
            tracks = listOf("B∀LK"),
        ),
        YorushikaRelease(
            id = "collab-n-hello",
            title = "ハローハロー / また明日",
            romaji = "ハローハロー / また明日",
            year = "2021",
            releaseDate = "2021-07-07",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "てれび戦士 · 歌曲创作与制作",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/61/14/43/61144309-0ef5-caa3-9fc0-60f822cf7cfa/21UMGIM37875.rgb.jpg/600x600bb.jpg",
            artist = "てれび戦士",
            credit = "てれび戦士 · 歌曲创作与制作",
            sourceUrl = "https://yorushika.com/news/detail/11278",
            tracks = listOf("ハローハロー", "また明日"),
        ),
        YorushikaRelease(
            id = "collab-n-star-night-snow",
            title = "スターナイトスノウ",
            romaji = "スターナイトスノウ",
            year = "2017",
            releaseDate = "2017-02-01",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "Orangestar · 作词、编曲 · SNOW MIKU 2017",
            coverKey = "plagiarism",
            coverUrl = "https://yorushika.com/static2/prod/public/yorushika/contents/information/3e73f3bed62b49b26cf054c1291bcaaa.png",
            artist = "Orangestar",
            credit = "Orangestar · 作词、编曲 · SNOW MIKU 2017",
            sourceUrl = "https://yorushika.com/news/detail/11117",
            tracks = listOf("スターナイトスノウ"),
        ),
        YorushikaRelease(
            id = "collab-n-natsu-no-kyokai",
            title = "夏の境界",
            romaji = "夏の境界",
            year = "2016",
            releaseDate = "2016-12-01",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "田中あいみ · 作词、作曲、编曲 · Project LUX",
            coverKey = "plagiarism",
            coverUrl = "https://yorushika.com/static2/prod/public/yorushika/contents/information/d7fb71f3c168477385c6015f8e5e4a17.png",
            artist = "田中あいみ",
            credit = "田中あいみ · 作词、作曲、编曲 · Project LUX",
            sourceUrl = "https://yorushika.com/news/detail/11119",
            tracks = listOf("夏の境界"),
        ),
        YorushikaRelease(
            id = "collab-n-gunjou",
            title = "その群青が愛しかったようだった",
            romaji = "その群青が愛しかったようだった",
            year = "2016",
            releaseDate = "2016-08-01",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "ヤギヌマカナ · 作词、作曲、编曲 · CHUNITHM AIR",
            coverKey = "plagiarism",
            coverUrl = "https://yorushika.com/static2/prod/public/yorushika/contents/information/310245b03f16cac886adacc10114c0f1.png",
            artist = "ヤギヌマカナ",
            credit = "ヤギヌマカナ · 作词、作曲、编曲 · CHUNITHM AIR",
            sourceUrl = "https://yorushika.com/news/detail/11118",
            tracks = listOf("その群青が愛しかったようだった"),
        ),
        YorushikaRelease(
            id = "collab-n-suisogaku",
            title = "水奏楽",
            romaji = "水奏楽",
            year = "2021",
            releaseDate = "2021-02-22",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "Cornelius · 广告音乐合作",
            coverKey = "plagiarism",
            coverUrl = "",
            artist = "Cornelius",
            credit = "Cornelius · 广告音乐合作",
            sourceUrl = "https://yorushika.com/news/detail/11247",
            tracks = listOf("水奏楽"),
        ),
        YorushikaRelease(
            id = "collab-s-tomoshiboshi",
            title = "灯星",
            romaji = "灯星",
            year = "2025",
            releaseDate = "2025-06-27",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "haruka nakamura · 演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/21/c5/6e/21c56ed2-3cf9-53fb-8834-f8950c26ed24/25UMGIM78427.rgb.jpg/600x600bb.jpg",
            artist = "haruka nakamura",
            credit = "haruka nakamura · 演唱",
            sourceUrl = "https://yorushika.com/news/detail/11692",
            tracks = listOf("灯星", "スターライト", "この夏の光"),
        ),
        YorushikaRelease(
            id = "collab-s-romance",
            title = "先日はロマンス",
            romaji = "先日はロマンス",
            year = "2023",
            releaseDate = "2023-03-22",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "平畑徹也 · 演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/4a/55/a3/4a55a30b-73ed-17da-b2fd-ec0ef0a1741f/PA00113413_0_161602_jacket.jpg/600x600bb.jpg",
            artist = "平畑徹也",
            credit = "平畑徹也 · 演唱",
            sourceUrl = "https://yorushika.com/news/detail/11459",
            tracks = listOf("先日はロマンス"),
        ),
        YorushikaRelease(
            id = "collab-s-balk",
            title = "B∀LK",
            romaji = "B∀LK",
            year = "2023",
            releaseDate = "2023-01-18",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "SawanoHiroyuki[nZk] · 演唱；n-buna 吉他",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/8f/f9/88/8ff988ea-add7-55a9-7ab7-b2bde8a3d357/4547366600513.jpg/600x600bb.jpg",
            artist = "SawanoHiroyuki[nZk]",
            credit = "SawanoHiroyuki[nZk] · 演唱；n-buna 吉他",
            sourceUrl = "https://yorushika.com/news/detail/11458",
            tracks = listOf("B∀LK"),
        ),
        YorushikaRelease(
            id = "collab-s-last-heart",
            title = "最後の心臓",
            romaji = "最後の心臓",
            year = "2022",
            releaseDate = "2022-02-09",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "MONDO GROSSO · 演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/b5/95/5e/b5955e24-c180-68e2-4bb1-d88a17949792/ANTCD-A0000006002.jpg/600x600bb.jpg",
            artist = "MONDO GROSSO",
            credit = "MONDO GROSSO · 演唱",
            sourceUrl = "https://yorushika.com/news/detail/11365",
            tracks = listOf("最後の心臓"),
        ),
        YorushikaRelease(
            id = "collab-s-melt",
            title = "melt (with suis from ヨルシカ)",
            romaji = "melt (with suis from ヨルシカ)",
            year = "2019",
            releaseDate = "2019-10-02",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "TK from 凛として時雨 · 客座演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6e/27/89/6e278996-b37a-90dc-1072-e01a9b2a8a4d/jacket_AIXX01618B00Z_550.jpg/600x600bb.jpg",
            artist = "TK from 凛として時雨",
            credit = "TK from 凛として時雨 · 客座演唱",
            sourceUrl = "https://yorushika.com/news/detail/11104",
            tracks = listOf("melt (with suis from ヨルシカ)"),
        ),
        YorushikaRelease(
            id = "collab-s-heikousen",
            title = "平行線",
            romaji = "平行線",
            year = "2021",
            releaseDate = "2021-02-05",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "Eve · 客座演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/44/40/83/444083d0-6352-e91a-5f49-b4b9fe2cb642/TFDS-00646WW.jpg/600x600bb.jpg",
            artist = "Eve",
            credit = "Eve · 客座演唱",
            sourceUrl = "https://yorushika.com/news/detail/11241",
            tracks = listOf("平行線"),
        ),
        YorushikaRelease(
            id = "collab-s-toki",
            title = "時をめくる指",
            romaji = "時をめくる指",
            year = "2020",
            releaseDate = "2020-04-10",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "下村陽子 · 客座演唱",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music123/v4/cc/0b/e0/cc0be082-8b19-09cb-eaea-c6ca6a486d7d/20UMGIM22498.rgb.jpg/600x600bb.jpg",
            artist = "下村陽子",
            credit = "下村陽子 · 客座演唱",
            sourceUrl = "https://yorushika.com/discography/detail/44/",
            tracks = listOf("時をめくる指"),
        ),
        YorushikaRelease(
            id = "collab-s-suiseibiyori",
            title = "彗星日和",
            romaji = "彗星日和",
            year = "2025",
            releaseDate = "2025-11-13",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "塊魂シリーズ SOUND TEAM · 演唱 · 游戏合作",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/24/de/21/24de21ea-9c33-0c3f-8ffb-7a2d1bb13606/PA00136645_0_232570_jacket.jpg/600x600bb.jpg",
            artist = "塊魂シリーズ SOUND TEAM",
            credit = "塊魂シリーズ SOUND TEAM · 演唱 · 游戏合作",
            sourceUrl = "https://yorushika.com/news/detail/11698",
            tracks = listOf("彗星日和"),
        ),
        YorushikaRelease(
            id = "band-雲を抜け風下へ私だけ",
            title = "雲を抜け風下へ私だけ",
            romaji = "雲を抜け風下へ私だけ",
            year = "2026",
            releaseDate = "2026-10-14",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ · 2026-10-14",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1a33a4de88fc2ed294a049b1639ee901.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("雲を抜け風下へ私だけ"),
        ),
        YorushikaRelease(
            id = "band-あぶく",
            title = "あぶく",
            romaji = "あぶく",
            year = "2026",
            releaseDate = "2026-04-22",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ · 2026-04-22",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/005aad222c54a7c27659629ebea42aa6.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("あぶく"),
        ),
        YorushikaRelease(
            id = "band-茜",
            title = "茜",
            romaji = "茜",
            year = "2026",
            releaseDate = "2026-02-04",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ · 2026-02-04",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6f2052c215cfd0705f19e1d6e3422841.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("茜"),
        ),
        YorushikaRelease(
            id = "band-斜陽",
            title = "斜陽",
            romaji = "斜陽",
            year = "2023",
            releaseDate = "2023-05-08",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ · 2023-05-08",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/44527d670e625caffda32c4f3343fb62.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("斜陽"),
        ),
        YorushikaRelease(
            id = "band-テレパス",
            title = "テレパス",
            romaji = "テレパス",
            year = "2023",
            releaseDate = "2023-01-12",
            kind = "Digital Single",
            category = ReleaseCategory.BAND,
            description = "ヨルシカ · 2023-01-12",
            coverKey = "second_person",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/c9280fd01d555c210f2e309f2810d328.jpeg",
            artist = "ヨルシカ",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("テレパス"),
        ),
        YorushikaRelease(
            id = "suis-猫日",
            title = "猫日",
            romaji = "猫日",
            year = "2026",
            releaseDate = "2026-07-17",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2026-07-17",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/752fc5a56a47aa16358fc03e07903240.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("猫日"),
        ),
        YorushikaRelease(
            id = "suis-紙ひこうき",
            title = "紙ひこうき",
            romaji = "紙ひこうき",
            year = "2025",
            releaseDate = "2025-02-27",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2025-02-27",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1bbcc83e19d3a19fac56841880621625.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("紙ひこうき"),
        ),
        YorushikaRelease(
            id = "suis-若者のすべて",
            title = "若者のすべて",
            romaji = "若者のすべて",
            year = "2024",
            releaseDate = "2024-06-21",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2024-06-21",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/5515b6ef92bc6d5c77ba6b3ab45a7a19.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("若者のすべて"),
        ),
        YorushikaRelease(
            id = "suis-星めぐる詩",
            title = "星めぐる詩",
            romaji = "星めぐる詩",
            year = "2024",
            releaseDate = "2024-02-23",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2024-02-23",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/c610f33a184e560824fb9b7c94a2f8bf.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("星めぐる詩"),
        ),
        YorushikaRelease(
            id = "suis-Travelers",
            title = "Travelers",
            romaji = "Travelers",
            year = "2023",
            releaseDate = "2023-03-23",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2023-03-23",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/9486c3216351a91f9364d67a5bc97650.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("Travelers"),
        ),
        YorushikaRelease(
            id = "suis-サンサーラ",
            title = "サンサーラ",
            romaji = "サンサーラ",
            year = "2022",
            releaseDate = "2022-12-23",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2022-12-23",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/94d8d8f77437a21af42a2240001ca0f5.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("サンサーラ"),
        ),
        YorushikaRelease(
            id = "suis-少年時代 (あの夏のルカ ver.)",
            title = "少年時代 (あの夏のルカ ver.)",
            romaji = "少年時代 (あの夏のルカ ver.)",
            year = "2021",
            releaseDate = "2021-06-02",
            kind = "suis Solo Single",
            category = ReleaseCategory.SUIS,
            description = "suis · 2021-06-02",
            coverKey = "elma",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/f1f6a3d34e1dae3027238ce1ec2f08c5.jpeg",
            artist = "suis",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("少年時代 (あの夏のルカ ver.)"),
        ),
        YorushikaRelease(
            id = "nbuna-Silence feat. Sarah Furukawa",
            title = "Silence feat. Sarah Furukawa",
            romaji = "Silence feat. Sarah Furukawa",
            year = "2019",
            releaseDate = "2019-05-10",
            kind = "n-buna Single",
            category = ReleaseCategory.NBUNA,
            description = "n-buna · 2019-05-10",
            coverKey = "magic_lantern",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6952a498fc960e2df872f5b40662e85b.jpeg",
            artist = "n-buna",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("Silence"),
        ),
        YorushikaRelease(
            id = "collab-n-ポップス",
            title = "ポップス",
            romaji = "ポップス",
            year = "2026",
            releaseDate = "2026-09-23",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "Jeremy Quartus · 2026-09-23",
            coverKey = "plagiarism",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/ee/48/61/ee486176-f50f-48e7-a956-4ff441df7323/4580789786860.png/600x600bb.jpg",
            artist = "Jeremy Quartus",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11825",
            tracks = listOf("ポップス"),
        ),
        YorushikaRelease(
            id = "collab-n-Silence feat. Sarah Furukawa",
            title = "Silence feat. Sarah Furukawa",
            romaji = "Silence feat. Sarah Furukawa",
            year = "2019",
            releaseDate = "2019-05-10",
            kind = "n-buna Collaboration",
            category = ReleaseCategory.COLLAB_N,
            description = "n-buna · 2019-05-10",
            coverKey = "plagiarism",
            coverUrl = "https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6952a498fc960e2df872f5b40662e85b.jpeg",
            artist = "n-buna",
            credit = "",
            sourceUrl = "https://yorushika.com/discography/",
            tracks = listOf("Silence"),
        ),
        YorushikaRelease(
            id = "collab-s-風のアンセム",
            title = "風のアンセム",
            romaji = "風のアンセム",
            year = "2026",
            releaseDate = "2026-04-14",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "Eve · 2026-04-14",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/d1/7c/7b/d17c7b99-365a-0f5d-a3f7-b93c4766e4d2/4517331100713.jpg/600x600bb.jpg",
            artist = "Eve",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11780",
            tracks = listOf("風のアンセム"),
        ),
        YorushikaRelease(
            id = "collab-s-Synchrome",
            title = "Synchrome",
            romaji = "Synchrome",
            year = "2025",
            releaseDate = "2025-04-16",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "TK from 凛として時雨 · 2025-04-16",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/d8/54/15/d8541570-2b94-b41e-66da-f602162905eb/4547366744453.jpg/600x600bb.jpg",
            artist = "TK from 凛として時雨",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11675",
            tracks = listOf("Synchrome"),
        ),
        YorushikaRelease(
            id = "collab-s-ソウルズ",
            title = "ソウルズ",
            romaji = "ソウルズ",
            year = "2024",
            releaseDate = "2024-09-25",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "WurtS · 2024-09-25",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/32/38/85/32388568-be57-7eca-329e-23b8c474b776/24UMGIM94088.rgb.jpg/600x600bb.jpg",
            artist = "WurtS",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11636",
            tracks = listOf("ソウルズ"),
        ),
        YorushikaRelease(
            id = "collab-s-vous",
            title = "vous",
            romaji = "vous",
            year = "2024",
            releaseDate = "2024-05-15",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "SennaRin · 2024-05-15",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/41/ad/4e/41ad4e6b-5ccf-b67f-a7e2-c9c2069ee90c/4547366684643.jpg/600x600bb.jpg",
            artist = "SennaRin",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11604",
            tracks = listOf("vous"),
        ),
        YorushikaRelease(
            id = "collab-s-ナイトルーティーン",
            title = "ナイトルーティーン",
            romaji = "ナイトルーティーン",
            year = "2023",
            releaseDate = "2023-06-14",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "キタニタツヤ · 2023-06-14",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/e6/8b/ef/e68bef92-81fc-5228-3196-eb5c2c325128/4547366628142.jpg/600x600bb.jpg",
            artist = "キタニタツヤ",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11527",
            tracks = listOf("ナイトルーティーン"),
        ),
        YorushikaRelease(
            id = "collab-s-宇宙の季節",
            title = "宇宙の季節",
            romaji = "宇宙の季節",
            year = "2022",
            releaseDate = "2022-12-07",
            kind = "suis Collaboration",
            category = ReleaseCategory.COLLAB_S,
            description = "Lanndo · 2022-12-07",
            coverKey = "creation",
            coverUrl = "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/9d/6d/dd/9d6ddd28-b9a0-d560-8ab8-333484ced763/4582623246165.jpg/600x600bb.jpg",
            artist = "Lanndo",
            credit = "",
            sourceUrl = "https://yorushika.com/news/detail/11320",
            tracks = listOf("宇宙の季節"),
        ),
    )

    private fun advance(id: String, title: String, date: String, parentId: String, source: String): YorushikaRelease {
        val parent = albumsAndSingles.first { it.id == parentId }
        return parent.copy(id = id, title = title, romaji = title, year = date.take(4), releaseDate = date,
            kind = "Single", description = parent.title, sourceUrl = source, tracks = listOf(title))
    }

    private val builtInReleases = albumsAndSingles + listOf(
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
    )

    // 当前生效的作品目录（内置目录 + 远程 catalog-updates.json 合并结果）
    @Volatile
    var releases: List<YorushikaRelease> = builtInReleases
        private set

    @Volatile
    var remoteVersion: Int = 0
        private set

    // Match localized Apple listings against the actual edition, including its ordered track list.
    internal fun YorushikaRelease.matchesAppleEdition(item: YorushikaRelease): Boolean =
        category == item.category && artist == item.artist && releaseDate == item.releaseDate &&
            normalizeKey(item.title) in titleKeys(title) && tracks.isNotEmpty() &&
            tracks.size == item.tracks.size && tracks.indices.all { sameSongTitle(tracks[it], item.tracks[it]) }

    /** 将远程同步到的新作品与简介合并进内存目录，返回新增或更新的条数。 */
    @Synchronized
    fun applyRemoteReleases(
        remoteReleases: List<YorushikaRelease>,
        descriptions: Map<String, String> = emptyMap(),
    ): Int {
        if (remoteReleases.isEmpty() && descriptions.isEmpty()) return 0
        val currentMap = releases.associateBy { it.id }.toMutableMap()
        var changed = 0
        for (item in remoteReleases) {
            if (item.id.startsWith("itunes-") && builtInReleases.any { it.matchesAppleEdition(item) }) continue
            val desc = descriptions[item.id] ?: item.description
            val merged = if (desc != item.description) item.copy(description = desc) else item
            val prev = currentMap[item.id]
            if (prev == null || prev != merged) {
                currentMap[item.id] = merged
                changed++
            }
        }
        // 同步更新内置条目的远程简介补充
        for ((id, desc) in descriptions) {
            val existing = currentMap[id] ?: continue
            if (existing.description != desc) {
                currentMap[id] = existing.copy(description = desc)
                changed++
            }
        }
        if (changed > 0) {
            releases = currentMap.values.sortedByDescending { it.releaseDate }
            remoteVersion++
        }
        return changed
    }

    fun releasesByCategory(category: ReleaseCategory): List<YorushikaRelease> = when (category) {
        ReleaseCategory.ALL -> releases
        ReleaseCategory.OTHER -> emptyList()
        else -> releases.filter { it.category == category }
    }

    fun releasesChronological(items: List<YorushikaRelease> = releases): List<YorushikaRelease> =
        items.sortedByDescending { it.releaseDate }

    private val simplifiedToJpKanji: Map<Char, Char> = mapOf(
        '诗' to '詩', '书' to '書', '蓝' to '藍', '乘' to '乗', '弹' to '弾', '灵' to '霊', '云' to '雲', '强' to '強',
        '樱' to '桜', '风' to '風', '灯' to '燈', '电' to '電', '车' to '車', '飞' to '飛', '鸟' to '鳥', '龙' to '龍',
        '乐' to '楽', '梦' to '夢', '泪' to '涙', '伤' to '傷', '谎' to '嘘', '卖' to '売', '买' to '買', '听' to '聴',
        '说' to '説', '话' to '話', '读' to '読', '见' to '見', '东' to '東', '门' to '門', '间' to '間', '开' to '開',
        '关' to '関', '阳' to '陽', '阴' to '陰', '际' to '際', '离' to '離', '难' to '難', '雾' to '霧', '响' to '響',
        '页' to '頁', '顶' to '頂', '题' to '題', '颜' to '顔', '愿' to '願', '类' to '類', '顾' to '顧', '显' to '顕',
        '飘' to '飄', '饮' to '飲', '饭' to '飯', '馆' to '館', '马' to '馬', '驱' to '駆', '验' to '験', '骑' to '騎',
        '骚' to '騒', '鱼' to '魚', '鲜' to '鮮', '鸣' to '鳴', '鸦' to '鴉', '鹤' to '鶴', '黑' to '黒', '齿' to '歯',
        '龄' to '齢', '邮' to '郵', '钟' to '鐘', '镜' to '鏡', '铁' to '鉄', '银' to '銀', '钱' to '銭', '错' to '錯',
        '长' to '長', '闪' to '閃', '闭' to '閉', '问' to '問', '闻' to '聞', '线' to '線', '纸' to '紙', '红' to '紅',
        '绿' to '緑', '终' to '終', '绝' to '絶', '绘' to '絵', '续' to '続', '维' to '維', '网' to '網', '罗' to '羅',
        '义' to '義', '联' to '聯', '脑' to '脳', '脏' to '臓', '脸' to '顔', '节' to '節', '苏' to '蘇', '苍' to '蒼',
        '药' to '薬', '观' to '観', '觉' to '覚', '亲' to '親', '记' to '記', '讲' to '講', '许' to '許', '论' to '論',
        '访' to '訪', '设' to '設', '证' to '証', '评' to '評', '识' to '識', '诉' to '訴', '词' to '詞', '译' to '訳',
        '试' to '試', '诚' to '誠', '语' to '語', '误' to '誤', '请' to '請', '诺' to '諾', '谁' to '誰', '调' to '調',
        '谈' to '談', '谢' to '謝', '谨' to '謹', '谱' to '譜', '负' to '負', '财' to '財', '责' to '責', '败' to '敗',
        '货' to '貨', '质' to '質', '贪' to '貪', '贫' to '貧', '购' to '購', '贵' to '貴', '费' to '費', '贼' to '賊',
        '资' to '資', '赏' to '賞', '赖' to '頼', '赛' to '賽', '赞' to '賛', '赠' to '贈', '跃' to '躍', '转' to '転',
        '轮' to '輪', '软' to '軟', '轻' to '軽', '载' to '載', '辉' to '輝', '输' to '輸', '边' to '辺', '达' to '達',
        '迁' to '遷', '过' to '過', '运' to '運', '还' to '還', '这' to '這', '进' to '進', '远' to '遠', '违' to '違',
        '连' to '連', '迟' to '遅', '适' to '適', '选' to '選', '遗' to '遺', '邻' to '隣', '郁' to '鬱', '乡' to '郷',
        '醉' to '酔', '采' to '採', '释' to '釈', '针' to '針', '铃' to '鈴', '铜' to '銅', '铭' to '銘', '锋' to '鋒',
        '键' to '鍵', '镇' to '鎮', '锁' to '鎖', '锈' to '錆', '锐' to '鋭',
    )

    private val songAliasGroups: List<List<String>> = listOf(
        listOf("早朝、郵便受け", "Early Morning, Mailbox"),
        listOf("雲になる", "Become a Cloud"),
        listOf("花も騒めく", "The Flowers Are Also Noisy"),
        listOf("魔性", "Devilishness"),
        listOf("太陽", "Sun"),
        listOf("晴る", "Sunny", "haru"),
        listOf("忘れてください", "Forget It"),
        listOf("修羅", "Shura"),
        listOf("火星人", "Martian"),
        listOf("火葬", "Cremation"),
        listOf("啄木鳥", "Woodpecker"),
        listOf("月光浴", "Moonbath"),
        listOf("千鳥", "Plover"),
        listOf("あぶく", "Bubble"),
        listOf("雲を抜け風下へ私だけ", "Beyond the Clouds, Only Me Downwind"),
        listOf("海へ", "To the Sea"),
        listOf("夏の肖像", "Portrait of Summer"),
        listOf("都落ち", "Miyakoochi"),
        listOf("雪国", "Yukiguni"),
        listOf("月に吠える", "Howl at the Moon"),
        listOf("又三郎", "Matasaburo"),
        listOf("靴の花火", "Fireworks Beneath My Shoes"),
        listOf("老人と海", "The Old Man and the Sea"),
        listOf("左右盲", "Left-Right Confusion", "sayuumou"),
        listOf("第一夜", "The First Night"),
        listOf("第ニ夜", "The Second Night", "第二夜"),
        listOf("第三夜", "The Third Night"),
        listOf("第四夜", "The Fourth Night"),
        listOf("第五夜", "The Fifth Night"),
        listOf("第六夜", "The Sixth Night"),
        listOf("第七夜", "The Seventh Night"),
        listOf("第八夜", "The Eighth Night"),
        listOf("第九夜", "The Ninth Night"),
        listOf("第十夜", "The Tenth Night"),
        listOf("創作", "Creation"),
        listOf("強盗と花束", "Robber and Bouquet", "强盗与花束", "强盗和花束", "The Robber and the Bouquet", "Robber And Bouquet", "goutou to hanataba"),
        listOf("春泥棒", "Spring Thief", "春泥棒小偷", "haru dorobou"),
        listOf("風を食む", "Eat the Wind", "kaze wo hamu"),
        listOf("嘘月", "Liar", "Liar Moon", "Hollow Moon", "usotsuki"),
        listOf("盗作", "Plagiarism", "tousaku"),
        listOf("音楽泥棒の自白", "Confession of Plagiarist"),
        listOf("昼鳶", "Burglar"),
        listOf("春ひさぎ", "Prostitution"),
        listOf("爆弾魔", "Bomber", "爆弹魔", "bakudanma"),
        listOf("青年期、空き巣", "Adolescent, Burglar"),
        listOf("花人局", "Flower and Badger Game"),
        listOf("朱夏期、音楽泥棒", "Middle Age, Plagiarist"),
        listOf("思想犯", "Thoughtcrime", "shisouhan"),
        listOf("逃亡", "Escape", "逃亡者"),
        listOf("幼年期、思い出の中", "Childhood, in Memories"),
        listOf("夜行", "Night Journey", "yakou"),
        listOf("花に亡霊", "Ghost in a Flower", "花之亡灵", "花中的亡灵", "花中亡灵", "hana ni bourei"),
        listOf("車窓", "Train Window"),
        listOf("憂一乗", "Melancholy, One Passenger"),
        listOf("夕凪、某、花惑い", "Evening Calm, Somewhere, Fireworks"),
        listOf("雨とカプチーノ", "Rain with Cappuccino", "雨与卡布奇诺", "Rain and Cappuccino", "ame to cappuccino"),
        listOf("湖の街", "Lakeside Town"),
        listOf("神様のダンス", "Dance of You"),
        listOf("雨晴るる", "After the Rain"),
        listOf("歩く", "Walk"),
        listOf("心に穴が空いた", "Hole in the Heart"),
        listOf("森の教会", "Church in the Forest"),
        listOf("海底、月明かり", "Seabed, Moonlight"),
        listOf("藍二乗", "Blur", "蓝二乘", "Deep Indigo", "ai nijou"),
        listOf("八月、某、月明かり", "August, a Certain Place, Moonlight"),
        listOf("詩書きとコーヒー", "Songwriting and Coffee", "Poetry and Coffee", "utakaki to coffee"),
        listOf("踊ろうぜ", "Let's Dance"),
        listOf("六月は雨上がりの街を書く", "In June, I'll Write About the Town After the Rain"),
        listOf("五月は花緑青の窓辺から", "In May, from the Emerald-Green by the Window"),
        listOf("夜紛い", "False Night"),
        listOf("負け犬にアンコールはいらない", "A Loser Doesn't Need an Encore"),
        listOf("前世", "Previous Life"),
        listOf("落下", "Falling"),
        listOf("準透明少年", "Semi-Transparent Boy"),
        listOf("冬眠", "Hibernation"),
        listOf("夏、バス停、君を待つ", "Summer, Bus Stop, Waiting for You"),
        listOf("夏陰、ピアノを弾く", "Playing Piano in the Shadow of Summer"),
        listOf("言って。", "Say It.", "Say It", "itte"),
        listOf("飛行", "Flying Free"),
        listOf("雲と幽霊", "The Clouds and the Ghost", "Clouds and the Ghost", "kumo to yuurei"),
        listOf("三月と狼少年", "March and the Boy Who Cried Wolf"),
        listOf("歌う睡蓮", "Singing Water Lily"),
        listOf("花降らし", "Raining Flowers"),
        listOf("落花", "Falling Flowers"),
        listOf("泣いた振りをした", "I Pretended to Cry"),
        listOf("白ゆき", "Snow White"),
        listOf("落陽", "Sunset"),
        listOf("白ゆきの独白", "Snow White's Monologue"),
        listOf("花と水飴、最終電車", "Flowers and Syrup, the Final Train"),
        listOf("無人駅", "Unmanned Station"),
        listOf("始発カフカ", "First Train and Kafka", "始発とカフカ"),
        listOf("昼青", "Afternoon Blue"),
        listOf("拝啓、夏に溺れる", "Dear, Drowning in Summer"),
        listOf("透明エレジー", "Transparent Elegy", "toumei elegy"),
        listOf("夜祭前に", "Before the Night Festival"),
        listOf("着火、カウントダウン", "Ignition, Countdown"),
        listOf("敬具", "Sincerely Yours"),
        listOf("夜明けと蛍", "Daybreak and Fireflies", "Dawn and Fireflies", "yoake to hotaru"),
        listOf("一人きりロックショー", "Lonely Rock Show"),
        listOf("七月、影法師、藍色、ロッカー", "July, Silhouettes, Indigo, Locker"),
        listOf("背景、夏に溺れる", "Background, Drowning in Summer"),
        listOf("夜に染まるまで", "Until the Night Paints Me"),
        listOf("劇場愛歌", "Theater Love Song"),
        listOf("時をめくる指", "#時をめくる指"),
        listOf("だから僕は音楽を辞めた", "所以我放弃了音乐", "所以我放弃音乐", "That Is Why I Gave Up on Music", "That's Why I Gave Up on Music"),
        listOf("ただ君に晴れ", "只为你放晴", "Just a Sunny Day for You", "tada kimi ni hare"),
        listOf("8/31", "8i31"),
        listOf("7/13", "7i13"),
        listOf("5/6", "5i6"),
        listOf("4/10", "4i10"),
        listOf("アルジャーノン", "Algernon"),
        listOf("ヒッチコック", "Hitchcock"),
        listOf("ノーチラス", "Nautilus"),
        listOf("エイミー", "Amy"),
        listOf("エルマ", "Elma"),
        listOf("パレード", "Parade"),
        listOf("ウミユリ海底譚", "Tale of the Deep-Sea Lily", "umiyuri kaiteitan"),
    )

    private val allAliasGroups: List<List<String>> by lazy {
        songAliasGroups + VerifiedEnglishTitles.titleGroups
    }

    // An alias is usable only when every matching group points to the same
    // Japanese catalog title. This keeps repeated titles such as Hitchcock
    // and Bomber edition-safe.
    private val aliasLookup: Map<String, Set<String>> by lazy {
        val groupsByKey = mutableMapOf<String, MutableList<List<String>>>()
        for (group in allAliasGroups) {
            val keys = group.map(::normalizeKey).filter { it.isNotEmpty() }.toSet()
            for (key in keys) groupsByKey.getOrPut(key) { mutableListOf() }.add(group)
        }
        buildMap {
            for ((key, matches) in groupsByKey) {
                val roots = matches.map { normalizeKey(it.first()) }.toSet()
                if (roots.size == 1) put(key, matches.flatten().map(::normalizeKey).toSet())
            }
        }
    }

    private val captionRegex = Regex("""^(.+?)\s*[（(]([^()（）]+)[)）]\s*$""")
    private val leadingTrackNoRegex = Regex("""^\s*\d{1,3}\s*[.\-_\s]+\s*""")
    private val stripPunctRegex = Regex("""[\s\p{P}\p{S}]+""")

    fun stripTrackDecorations(rawTitle: String): String {
        var title = rawTitle.trim()
        val sepIdx = title.indexOf(" - ")
        if (sepIdx in 1..48) {
            val prefix = title.substring(0, sepIdx).trim()
            if (prefix.all { it.isDigit() } || isYorushikaFamilyArtist(prefix)) {
                title = title.substring(sepIdx + 3).trim()
            }
        }
        title = leadingTrackNoRegex.replace(title, "").trim()
        captionRegex.matchEntire(title)?.let { match ->
            val (base, caption) = match.destructured
            if (aliasLookup[normalizeKey(base)]?.contains(normalizeKey(caption)) == true) return base.trim()
        }
        return title
    }

    fun normalizeKey(value: String): String {
        val nfkc = Normalizer.normalize(value, Normalizer.Form.NFKC)
        val sb = StringBuilder(nfkc.length)
        for (ch in nfkc) {
            sb.append(simplifiedToJpKanji[ch] ?: ch)
        }
        return stripPunctRegex.replace(sb.toString().lowercase(), "")
    }

    fun localizedSongTitle(name:String, setting:Int, language:AppLanguage):String {
        val mode=if(setting==0) when(language){AppLanguage.EN->3;AppLanguage.JA->1;else->2} else setting
        val group=allAliasGroups.firstOrNull{items->items.any{normalizeKey(it)==normalizeKey(name)}} ?: return name
        val translated=when(mode){
            1->displayCatalogTitle(group.first())
            2->group.drop(1).firstOrNull{it.matches(Regex("[\\p{IsHan}\\s]+"))}
            3->group.drop(1).firstOrNull{it.matches(Regex("[A-Za-z0-9 ,.'!?&:/–-]+"))}
            else->null
        }
        return translated ?: displayCatalogTitle(group.first())
    }

    internal fun titleKeys(title: String): Set<String> {
        val key = normalizeKey(stripTrackDecorations(title))
        if (key.isEmpty()) return emptySet()
        return aliasLookup[key] ?: setOf(key)
    }

    fun sameSongTitle(a: String, b: String): Boolean {
        val ka = normalizeKey(stripTrackDecorations(a))
        val kb = normalizeKey(stripTrackDecorations(b))
        if (ka.isEmpty() || kb.isEmpty()) return false
        if (ka == kb) return true
        val aliasesA = aliasLookup[ka]
        if (aliasesA != null && kb in aliasesA) return true
        val aliasesB = aliasLookup[kb]
        if (aliasesB != null && ka in aliasesB) return true
        return false
    }

    private fun isYorushikaFamilyArtist(artist: String): Boolean {
        val low = artist.lowercase()
        return low.contains("ヨルシカ") || low.contains("yorushika") || low.contains("夜鹿") ||
            low.contains("n-buna") || low.contains("nbuna") || low.contains("ナブナ") || low.contains("suis")
    }

    private fun artistMatchesCategory(artist: String, release: YorushikaRelease): Boolean {
        val trimmed = artist.trim()
        if (trimmed.isEmpty()) return true
        val credits = OnlineTrackMatcher.splitArtists(trimmed)
        val expected = OnlineTrackMatcher.splitArtists(release.artist)
        if (expected.any { it in credits }) return true
        return when (release.category) {
            ReleaseCategory.BAND -> "ヨルシカ" in credits
            ReleaseCategory.NBUNA, ReleaseCategory.COLLAB_N -> "nbuna" in credits
            ReleaseCategory.SUIS, ReleaseCategory.COLLAB_S -> "suis" in credits
            else -> expected.isEmpty()
        }
    }

    fun assignmentKey(releaseId: String, trackTitle: String): String = "$releaseId::$trackTitle"

    fun exclusionKey(trackId: String, releaseId: String, trackTitle: String): String = "$trackId::$releaseId::$trackTitle"

    fun matchingTracks(
        tracks: List<MediaTrack>,
        release: YorushikaRelease,
        trackTitle: String,
        manualAssignments: Map<String, String> = emptyMap(),
        exclusions: Set<String> = emptySet(),
    ): List<MediaTrack> {
        val slotKey = assignmentKey(release.id, trackTitle)
        return tracks.filter { track ->
            val manualTarget = manualAssignments[track.id]
            if (manualTarget != null) {
                manualTarget == slotKey
            } else {
                val exKey = exclusionKey(track.id, release.id, trackTitle)
                if (exKey in exclusions) {
                    false
                } else {
                    val key = normalizeKey(stripTrackDecorations(track.title))
                    val edition = track.releaseId ?: if (track.album.isNotBlank())
                        matchReleaseId(track.title, track.album, track.artist) else null
                    if (edition != null) edition == release.id && key in slotKeys(release.id, trackTitle)
                    else !release.id.startsWith("band-advance-") && track.album.isBlank() && key in titleKeys(trackTitle) && artistMatchesCategory(track.artist, release)
                }
            }
        }
    }

    fun matchedReleaseTrackCount(
        tracks: List<MediaTrack>,
        release: YorushikaRelease,
        manualAssignments: Map<String, String> = emptyMap(),
        exclusions: Set<String> = emptySet(),
    ): Int = release.tracks.count { slot ->
        matchingTracks(tracks, release, slot, manualAssignments, exclusions).isNotEmpty()
    }

    fun unmatchedLocalTracks(
        tracks: List<MediaTrack>,
        manualAssignments: Map<String, String> = emptyMap(),
        exclusions: Set<String> = emptySet(),
    ): List<MediaTrack> = tracks.filter { track ->
        if (track.uri.startsWith("online://")) return@filter false
        if (manualAssignments.containsKey(track.id)) return@filter false
        releases.none { release ->
            release.tracks.any { slot ->
                matchingTracks(listOf(track), release, slot, manualAssignments, exclusions).isNotEmpty()
            }
        }
    }

    private val albumAliases = mapOf(
        "collab-band-shadow" to listOf("井上陽水トリビュート"),
        "collab-band-unravel" to listOf("Tribute to Khaos", "unravel - Single"),
        "suis-少年時代 (あの夏のルカ ver.)" to listOf("あの夏のルカ (オリジナル・サウンドトラック)"),
    )

    internal fun albumKeys(release: YorushikaRelease): Set<String> =
        (listOf(release.title, release.romaji) + VerifiedEnglishTitles.albums[release.id]?.albums.orEmpty() +
            albumAliases[release.id].orEmpty()).map(::normalizeKey).filter(String::isNotEmpty).toSet()

    // Provider-specific local spellings from desktop catalog-local-variants.ts.
    private val localVariants = mapOf(
        "dakara-boku-wa::8/31" to listOf("8I31"),
        "dakara-boku-wa::7/13" to listOf("7I13"),
        "dakara-boku-wa::5/6" to listOf("5I6"),
        "dakara-boku-wa::4/10" to listOf("4I10"),
        "dakara-boku-wa::詩書きとコーヒー" to listOf("詩書きとコーヒー (作诗和饮咖啡)"),
        "dakara-boku-wa::五月は花緑青の窓辺から" to listOf("五月は花緑青の窓辺から (五月始于花绿青的窗边)"),
        "dakara-boku-wa::踊ろうぜ" to listOf("踊ろうぜ (来一起跳舞吧)"),
        "dakara-boku-wa::パレード" to listOf("パレード (盛装游行)"),
        "dakara-boku-wa::エルマ" to listOf("エルマ (Elma)"),
        "dakara-boku-wa::六月は雨上がりの街を書く" to listOf("六月は雨上がりの街を書く (六月写下雨后的街道)"),
        "elma::エイミー" to listOf("エイミー (Eimy)"),
        "elma::夕凪、某、花惑い" to listOf("夕凪、某、花惑い (傍晚风平浪静、某处、烟火)"),
        "elma::海底、月明かり" to listOf("海底、月明かり (海底，月光)"),
    )

    internal fun slotKeys(releaseId: String, slot: String): Set<String> {
        val extras = when (releaseId) {
            "collab-n-unravel" -> listOf("unravel")
            "suis-少年時代 (あの夏のルカ ver.)" -> listOf("少年時代")
            else -> VerifiedEnglishTitles.recordings[releaseId]?.get(slot).orEmpty()
        }
        return titleKeys(slot) + (extras + localVariants[assignmentKey(releaseId, slot)].orEmpty()).map(::normalizeKey)
    }

    fun matchReleaseId(trackTitle: String, album: String = "", artist: String = ""): String? {
        val key = normalizeKey(stripTrackDecorations(trackTitle))
        if (key.isEmpty()) return null
        val albumKey = normalizeKey(album)
        val matches = releases.filter { release ->
            if (albumKey.isEmpty() && release.id.startsWith("band-advance-")) return@filter false
            if (albumKey.isNotEmpty() && albumKey !in albumKeys(release) &&
                !(albumKey.endsWith("single") && albumKey.removeSuffix("single") in titleKeys(release.title))) return@filter false
            if (!artistMatchesCategory(artist, release)) return@filter false
            release.tracks.any { slot ->
                if (albumKey.isEmpty()) key in titleKeys(slot) else key in slotKeys(release.id, slot)
            }
        }
        return matches.singleOrNull()?.id
    }
}
