package com.yorushika.player.core

object CatalogData {
    val releases: List<YorushikaRelease> = listOf(
        YorushikaRelease(
            id = "second-person",
            title = "二人称",
            romaji = "Nininshou",
            year = "2026",
            kind = "Concept Album",
            category = ReleaseCategory.BAND,
            description = "以书信与第二人称叙事串联的新篇章，收录《晴る》《太陽》《火星人》《修羅》等。",
            coverKey = "second_person",
            tracks = listOf(
                "早朝、郵便受け", "雲になる", "花も騒めく", "魔性", "プレイシック",
                "ポスト春", "太陽", "晴る", "忘れてください", "修羅", "火星人",
                "ルバート", "火葬", "アポリア", "へび", "うめき", "啄木鳥",
                "ヒッチコック", "月光浴", "千鳥", "櫂", "海へ",
            ),
        ),
        YorushikaRelease(
            id = "magic-lantern",
            title = "幻燈",
            romaji = "Gentou",
            year = "2023",
            kind = "Music Art Book",
            category = ReleaseCategory.BAND,
            description = "以文学名篇为灵感的音乐画集，收录《左右盲》《アルジャーノン》《451》《又三郎》。",
            coverKey = "magic_lantern",
            tracks = listOf(
                "夏の肖像", "都落ち", "ブレーメン", "チノカテ", "雪国",
                "月に吠える", "451", "パドドゥ", "又三郎", "靴の花火",
                "老人と海", "さよならモルテン", "いさな", "左右盲", "アルジャーノン",
            ),
        ),
        YorushikaRelease(
            id = "creation",
            title = "創作",
            romaji = "Sousaku",
            year = "2021",
            kind = "EP",
            category = ReleaseCategory.BAND,
            description = "以春风与创作为题的五曲短篇集，收录《春泥棒》《風を食む》《嘘月》。",
            coverKey = "creation",
            tracks = listOf("強盗と花束", "春泥棒", "創作", "風を食む", "嘘月"),
        ),
        YorushikaRelease(
            id = "plagiarism",
            title = "盗作",
            romaji = "Tousaku",
            year = "2020",
            kind = "3rd Full Album",
            category = ReleaseCategory.BAND,
            description = "关于「破坏冲动」与音乐盗窃者的长篇概念专辑，收录《思想犯》《夜行》《花に亡霊》。",
            coverKey = "plagiarism",
            tracks = listOf(
                "音楽泥棒の自白", "昼鳶", "春ひさぎ", "爆弾魔", "青年期、空き巣",
                "レプリカント", "花人局", "朱夏期、音楽泥棒", "盗作", "思想犯",
                "逃亡", "幼年期、思い出の中", "夜行", "花に亡霊",
            ),
        ),
        YorushikaRelease(
            id = "elma",
            title = "エルマ",
            romaji = "Elma",
            year = "2019",
            kind = "2nd Full Album",
            category = ReleaseCategory.BAND,
            description = "沿着艾米的足迹，在瑞典旅途中写下的回信与日记，收录《雨とカプチーノ》《ノーチラス》。",
            coverKey = "elma",
            tracks = listOf(
                "車窓", "憂一乗", "夕凪、某、花惑い", "雨とカプチーノ", "湖の街",
                "神様のダンス", "雨晴るる", "歩く", "心に穴が空いた", "森の教会",
                "声", "エイミー", "海底、月明かり", "ノーチラス",
            ),
        ),
        YorushikaRelease(
            id = "dakara-boku-wa",
            title = "だから僕は音楽を辞めた",
            romaji = "Dakara Boku wa Ongaku wo Yameta",
            year = "2019",
            kind = "1st Full Album",
            category = ReleaseCategory.BAND,
            description = "艾米写给艾尔玛的告别信与十四首旅途记录，收录《藍二乗》《パレード》。",
            coverKey = "music",
            tracks = listOf(
                "8/31", "藍二乗", "八月、某、月明かり", "詩書きとコーヒー", "7/13",
                "踊ろうぜ", "六月は雨上がりの街を書く", "五月は花緑青の窓辺から",
                "夜紛い", "5/6", "パレード", "エルマ", "4/10", "だから僕は音楽を辞めた",
            ),
        ),
        YorushikaRelease(
            id = "makeinu",
            title = "負け犬にアンコールはいらない",
            romaji = "Makeinu ni Encore wa Iranai",
            year = "2018",
            kind = "2nd Mini Album",
            category = ReleaseCategory.BAND,
            description = "夜鹿第二张迷你专辑，收录《ヒッチコック》《ただ君に晴れ》《冬眠》。",
            coverKey = "music",
            tracks = listOf(
                "前世", "負け犬にアンコールはいらない", "爆弾魔", "ヒッチコック",
                "落下", "準透明少年", "ただ君に晴れ", "冬眠", "夏、バス停、君を待つ",
            ),
        ),
        YorushikaRelease(
            id = "natsukusa",
            title = "夏草が邪魔をする",
            romaji = "Natsukusa ga Jama wo Suru",
            year = "2017",
            kind = "1st Mini Album",
            category = ReleaseCategory.BAND,
            description = "夜鹿出道首张迷你专辑，收录《言って。》《雲と幽霊》《靴の花火》。",
            coverKey = "elma",
            tracks = listOf("夏陰、ピアノを弾く", "カトレア", "言って。", "あの夏に咲け", "飛行", "靴の花火", "雲と幽霊"),
        ),
        YorushikaRelease(
            id = "tsuki-wo-aruiteiru",
            title = "月を歩いている",
            romaji = "Tsuki wo Aruiteiru",
            year = "2016",
            kind = "n-buna 2nd Album",
            category = ReleaseCategory.NBUNA,
            description = "n-buna 以童话为题材的个人概念专辑，收录《白ゆき》《ラプンツェル》《花降らし》。",
            coverKey = "magic_lantern",
            tracks = listOf(
                "モノローグ", "ルラ", "三月と狼少年", "歌う睡蓮", "花降らし", "落花",
                "泣いた振りをした", "白ゆき", "ラプンツェル", "落陽", "白ゆきの独白",
                "セロ弾き群青", "それでもいいよ。", "かぐや", "エピローグ",
            ),
        ),
        YorushikaRelease(
            id = "hana-to-mizuame",
            title = "花と水飴、最終電車",
            romaji = "Hana to Mizuame, Saishuu Densha",
            year = "2015",
            kind = "n-buna 1st Album",
            category = ReleaseCategory.NBUNA,
            description = "n-buna 个人首张正式专辑，收录《ウミユリ海底譚》《透明エレジー》《夜明けと蛍》。",
            coverKey = "creation",
            tracks = listOf(
                "もうじき夏が終わるから", "無人駅", "始発カフカ", "ウミユリ海底譚", "昼青",
                "拝啓、夏に溺れる", "ヒグレギ", "透明エレジー", "夜祭前に", "メリュー",
                "着火、カウントダウン", "敬具", "ずっと空を見ていた", "夜明けと蛍", "花と水飴、最終電車",
            ),
        ),
        YorushikaRelease(
            id = "suis-solo",
            title = "suis 个人单曲选",
            romaji = "suis Solo Works",
            year = "2021–2026",
            kind = "suis Solo",
            category = ReleaseCategory.SUIS,
            description = "suis 个人演唱单曲与翻唱合集，收录《若者のすべて》《星めぐる詩》《少年時代》。",
            coverKey = "second_person",
            tracks = listOf("猫日", "紙ひこうき", "若者のすべて", "星めぐる詩", "Travelers", "サンサーラ", "少年時代"),
        ),
        YorushikaRelease(
            id = "collab-works",
            title = "合作与联动作品",
            romaji = "Collaborations",
            year = "2016–2026",
            kind = "Collaborations",
            category = ReleaseCategory.COLLAB,
            description = "n-buna / suis 参与创作、Remix 与客座演唱的代表合作曲目。",
            coverKey = "plagiarism",
            tracks = listOf(
                "花に夕景", "青春なんていらないわ", "永遠はきらい", "unravel",
                "風のアンセム", "Synchrome", "ソウルズ", "vous", "ナイトルーティーン", "宇宙の季節",
            ),
        ),
    )

    fun releasesByCategory(category: ReleaseCategory): List<YorushikaRelease> {
        if (category == ReleaseCategory.ALL) return releases
        return releases.filter { it.category == category }
    }

    private val englishAndRomajiAliases: Map<String, List<String>> = mapOf(
        "second-person" to listOf(
            "nininshou", "second person", "sunny", "haru", "taiyou", "sun",
            "martian", "kaseijin", "shura", "aporia", "rubato", "forget it", "wasurete kudasai",
            "hebi", "snake", "moonbath", "gekkouyoku", "post spring",
        ),
        "magic-lantern" to listOf(
            "gentou", "magic lantern", "algernon", "sayuumou", "left-right confusion", "left right confusion",
            "matasaburo", "451", "bremen", "chinokate", "howl at the moon", "tsuki ni hoeru",
            "old man and the sea", "roujin to umi", "snow country", "yukiguni", "miyako ochi",
            "pas de deux", "summer portrait", "natsu no shouzou",
        ),
        "creation" to listOf(
            "sousaku", "creation", "robber and bouquet", "goutou to hanataba",
            "spring thief", "haru dorobou", "eat the wind", "kaze wo hamu",
            "liar moon", "usotsuki", "hollow moon",
        ),
        "plagiarism" to listOf(
            "tousaku", "plagiarism", "thoughtcrime", "shisouhan",
            "ghost in a flower", "hana ni bourei", "night journey", "yakou",
            "prostitution", "haru hisagi", "bomber", "bakudanma", "replicant",
            "flower and badger game", "hanamotase", "escape", "toubou", "burglar", "hirutonbi",
        ),
        "elma" to listOf(
            "elma", "rain with cappuccino", "ame to cappuccino", "nautilus",
            "hole in the heart", "kokoro ni ana ga aita", "amy", "eimii",
            "train window", "shasou", "only sorrow", "yuu ichijou", "walk", "aruku",
            "dance of you", "kami-sama no dance", "after the rain", "ame haruru",
            "church in the forest", "mori no kyoukai", "voice", "koe",
        ),
        "dakara-boku-wa" to listOf(
            "dakara boku wa", "that's why i gave up on music", "thats why i gave up on music",
            "deep indigo", "ai nijou", "parade", "august, a certain, moonlight",
            "hachigatsu", "poetry and coffee", "utakaki to coffee", "dance", "odorouze",
            "may from the emerald green window", "june i write about the town after the rain",
        ),
        "makeinu" to listOf(
            "makeinu", "a loser doesn't need an encore", "loser doesn't need an encore",
            "just a sunny day for you", "tada kimi ni hare", "hitchcock",
            "hibernation", "toumin", "semi-transparent boy", "juntoumei shounen",
            "summer, bus stop, waiting for you",
        ),
        "natsukusa" to listOf(
            "natsukusa", "the summer grass is getting in my way",
            "say it", "itte", "clouds and the ghost", "kumo to yuurei",
            "fireworks beneath my shoes", "kutsu no hanabi", "cattleya",
            "bloom in that summer", "ano natsu ni sake",
        ),
        "tsuki-wo-aruiteiru" to listOf(
            "tsuki wo aruiteiru", "walking on the moon", "shirayuki", "rapunzel",
            "hanafurashi", "kaguya", "lula", "merry",
        ),
        "hana-to-mizuame" to listOf(
            "hana to mizuame", "umiyuri kaiteitan", "tale of the deep-sea lily",
            "toumei elegy", "yoake to hotaru", "dawn and fireflies", "meryuu",
        ),
    )

    fun matchReleaseId(trackTitle: String, album: String = ""): String? {
        val normalizedTitle = trackTitle.lowercase().replace('_', ' ').replace('-', ' ')
        val normalizedAlbum = album.lowercase().replace('_', ' ').replace('-', ' ')
        val combined = "$normalizedTitle $normalizedAlbum".trim()

        // 1. Direct match against album titles / romaji and Japanese track titles
        for (release in releases) {
            if (normalizedAlbum.isNotEmpty() &&
                (normalizedAlbum.contains(release.title.lowercase()) || normalizedAlbum.contains(release.romaji.lowercase()))
            ) {
                return release.id
            }
            if (release.tracks.any { candidate -> normalizedTitle.contains(candidate.lowercase()) }) {
                return release.id
            }
        }

        // 2. English / Romaji alias match (handles files like "01 - Robber And Bouquet")
        for ((releaseId, aliases) in englishAndRomajiAliases) {
            if (aliases.any { alias -> combined.contains(alias) }) {
                return releaseId
            }
        }
        return null
    }
}
