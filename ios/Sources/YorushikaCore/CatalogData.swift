import Foundation

public enum CatalogData {
    public static let releases: [YorushikaRelease] = [
        YorushikaRelease(
            id: "second-person",
            title: "二人称",
            romaji: "Nininshou",
            year: "2026",
            kind: "Concept Album",
            category: .band,
            description: "以书信与第二人称叙事串联的新篇章，收录《晴る》《太陽》《火星人》《修羅》等。",
            coverAssetName: "cover_second_person",
            tracks: [
                "早朝、郵便受け", "雲になる", "花も騒めく", "魔性", "プレイシック",
                "ポスト春", "太陽", "晴る", "忘れてください", "修羅", "火星人",
                "ルバート", "火葬", "アポリア", "へび", "うめき", "啄木鳥",
                "ヒッチコック", "月光浴", "千鳥", "櫂", "海へ"
            ]
        ),
        YorushikaRelease(
            id: "magic-lantern",
            title: "幻燈",
            romaji: "Gentou",
            year: "2023",
            kind: "Music Art Book",
            category: .band,
            description: "以文学名篇为灵感的音乐画集，收录《左右盲》《アルジャーノン》《451》《又三郎》。",
            coverAssetName: "cover_magic_lantern",
            tracks: [
                "夏の肖像", "都落ち", "ブレーメン", "チノカテ", "雪国",
                "月に吠える", "451", "パドドゥ", "又三郎", "靴の花火",
                "老人と海", "さよならモルテン", "いさな", "左右盲", "アルジャーノン"
            ]
        ),
        YorushikaRelease(
            id: "creation",
            title: "創作",
            romaji: "Sousaku",
            year: "2021",
            kind: "EP",
            category: .band,
            description: "以春风与创作为题的五曲短篇集，收录《春泥棒》《風を食む》《嘘月》。",
            coverAssetName: "cover_creation",
            tracks: ["強盗と花束", "春泥棒", "創作", "風を食む", "嘘月"]
        ),
        YorushikaRelease(
            id: "plagiarism",
            title: "盗作",
            romaji: "Tousaku",
            year: "2020",
            kind: "3rd Full Album",
            category: .band,
            description: "关于「破坏冲动」与音乐盗窃者的长篇概念专辑，收录《思想犯》《夜行》《花に亡霊》。",
            coverAssetName: "cover_plagiarism",
            tracks: [
                "音楽泥棒の自白", "昼鳶", "春ひさぎ", "爆弾魔", "青年期、空き巣",
                "レプリカント", "花人局", "朱夏期、音楽泥棒", "盗作", "思想犯",
                "逃亡", "幼年期、思い出の中", "夜行", "花に亡霊"
            ]
        ),
        YorushikaRelease(
            id: "elma",
            title: "エルマ",
            romaji: "Elma",
            year: "2019",
            kind: "2nd Full Album",
            category: .band,
            description: "沿着艾米的足迹，在瑞典旅途中写下的回信与日记，收录《雨とカプチーノ》《ノーチラス》。",
            coverAssetName: "cover_elma",
            tracks: [
                "車窓", "憂一乗", "夕凪、某、花惑い", "雨とカプチーノ", "湖の街",
                "神様のダンス", "雨晴るる", "歩く", "心に穴が空いた", "森の教会",
                "声", "エイミー", "海底、月明かり", "ノーチラス"
            ]
        ),
        YorushikaRelease(
            id: "dakara-boku-wa",
            title: "だから僕は音楽を辞めた",
            romaji: "Dakara Boku wa Ongaku wo Yameta",
            year: "2019",
            kind: "1st Full Album",
            category: .band,
            description: "艾米写给艾尔玛的告别信与十四首旅途记录，收录《藍二乗》《パレード》。",
            coverAssetName: "cover_music",
            tracks: [
                "8/31", "藍二乗", "八月、某、月明かり", "詩書きとコーヒー", "7/13",
                "踊ろうぜ", "六月は雨上がりの街を書く", "五月は花緑青の窓辺から",
                "夜紛い", "5/6", "パレード", "エルマ", "4/10", "だから僕は音楽を辞めた"
            ]
        ),
        YorushikaRelease(
            id: "makeinu",
            title: "負け犬にアンコールはいらない",
            romaji: "Makeinu ni Encore wa Iranai",
            year: "2018",
            kind: "2nd Mini Album",
            category: .band,
            description: "夜鹿第二张迷你专辑，收录《ヒッチコック》《ただ君に晴れ》《冬眠》。",
            coverAssetName: "cover_music",
            tracks: [
                "前世", "負け犬にアンコールはいらない", "爆弾魔", "ヒッチコック",
                "落下", "準透明少年", "ただ君に晴れ", "冬眠", "夏、バス停、君を待つ"
            ]
        ),
        YorushikaRelease(
            id: "natsukusa",
            title: "夏草が邪魔をする",
            romaji: "Natsukusa ga Jama wo Suru",
            year: "2017",
            kind: "1st Mini Album",
            category: .band,
            description: "夜鹿出道首张迷你专辑，收录《言って。》《雲と幽霊》《靴の花火》。",
            coverAssetName: "cover_elma",
            tracks: ["夏陰、ピアノを弾く", "カトレア", "言って。", "あの夏に咲け", "飛行", "靴の花火", "雲と幽霊"]
        ),
        YorushikaRelease(
            id: "tsuki-wo-aruiteiru",
            title: "月を歩いている",
            romaji: "Tsuki wo Aruiteiru",
            year: "2016",
            kind: "n-buna 2nd Album",
            category: .nbuna,
            description: "n-buna 以童话为题材的个人概念专辑，收录《白ゆき》《ラプンツェル》《花降らし》。",
            coverAssetName: "cover_magic_lantern",
            tracks: [
                "モノローグ", "ルラ", "三月と狼少年", "歌う睡蓮", "花降らし", "落花",
                "泣いた振りをした", "白ゆき", "ラプンツェル", "落陽", "白ゆきの独白",
                "セロ弾き群青", "それでもいいよ。", "かぐや", "エピローグ"
            ]
        ),
        YorushikaRelease(
            id: "hana-to-mizuame",
            title: "花と水飴、最終電車",
            romaji: "Hana to Mizuame, Saishuu Densha",
            year: "2015",
            kind: "n-buna 1st Album",
            category: .nbuna,
            description: "n-buna 个人首张正式专辑，收录《ウミユリ海底譚》《透明エレジー》《夜明けと蛍》。",
            coverAssetName: "cover_creation",
            tracks: [
                "もうじき夏が終わるから", "無人駅", "始発カフカ", "ウミユリ海底譚", "昼青",
                "拝啓、夏に溺れる", "ヒグレギ", "透明エレジー", "夜祭前に", "メリュー",
                "着火、カウントダウン", "敬具", "ずっと空を見ていた", "夜明けと蛍", "花と水飴、最終電車"
            ]
        ),
        YorushikaRelease(
            id: "suis-solo",
            title: "suis 个人单曲选",
            romaji: "suis Solo Works",
            year: "2021–2026",
            kind: "suis Solo",
            category: .suis,
            description: "suis 个人演唱单曲与翻唱合集，收录《若者のすべて》《星めぐる詩》《少年時代》。",
            coverAssetName: "cover_second_person",
            tracks: ["猫日", "紙ひこうき", "若者のすべて", "星めぐる詩", "Travelers", "サンサーラ", "少年時代"]
        ),
        YorushikaRelease(
            id: "collab-works",
            title: "合作与联动作品",
            romaji: "Collaborations",
            year: "2016–2026",
            kind: "Collaborations",
            category: .collab,
            description: "n-buna / suis 参与创作、Remix 与客座演唱的代表合作曲目。",
            coverAssetName: "cover_plagiarism",
            tracks: [
                "花に夕景", "青春なんていらないわ", "永遠はきらい", "unravel",
                "風のアンセム", "Synchrome", "ソウルズ", "vous", "ナイトルーティーン", "宇宙の季節"
            ]
        )
    ]

    private static let englishAndRomajiAliases: [String: [String]] = [
        "second-person": ["nininshou", "second person", "sunny", "haru", "taiyou", "martian", "kaseijin", "shura", "aporia", "rubato", "forget it", "moonbath"],
        "magic-lantern": ["gentou", "magic lantern", "algernon", "sayuumou", "left-right confusion", "left right confusion", "matasaburo", "451", "bremen", "chinokate", "howl at the moon", "old man and the sea", "snow country"],
        "creation": ["sousaku", "creation", "robber and bouquet", "goutou to hanataba", "spring thief", "haru dorobou", "eat the wind", "liar moon", "usotsuki"],
        "plagiarism": ["tousaku", "plagiarism", "thoughtcrime", "shisouhan", "ghost in a flower", "hana ni bourei", "night journey", "yakou", "bomber", "replicant", "escape"],
        "elma": ["elma", "rain with cappuccino", "ame to cappuccino", "nautilus", "hole in the heart", "amy", "train window", "only sorrow", "walk"],
        "dakara-boku-wa": ["dakara boku wa", "that's why i gave up on music", "deep indigo", "ai nijou", "parade", "poetry and coffee"],
        "makeinu": ["makeinu", "just a sunny day for you", "tada kimi ni hare", "hitchcock", "hibernation"],
        "natsukusa": ["natsukusa", "say it", "itte", "clouds and the ghost", "fireworks beneath my shoes", "cattleya"],
        "tsuki-wo-aruiteiru": ["tsuki wo aruiteiru", "walking on the moon", "shirayuki", "rapunzel", "hanafurashi", "kaguya"],
        "hana-to-mizuame": ["hana to mizuame", "umiyuri kaiteitan", "toumei elegy", "yoake to hotaru", "dawn and fireflies"]
    ]

    public static func releases(for category: ReleaseCategory) -> [YorushikaRelease] {
        if category == .all { return releases }
        return releases.filter { $0.category == category }
    }

    public static func release(for id: String?) -> YorushikaRelease? {
        guard let id else { return nil }
        return releases.first { $0.id == id }
    }

    public static func matchReleaseId(for trackTitle: String) -> String? {
        matchReleaseId(trackTitle: trackTitle, album: "")
    }

    public static func matchReleaseId(trackTitle: String, album: String = "") -> String? {
        let normTitle = trackTitle.lowercased().replacingOccurrences(of: "_", with: " ").replacingOccurrences(of: "-", with: " ")
        let normAlbum = album.lowercased().replacingOccurrences(of: "_", with: " ").replacingOccurrences(of: "-", with: " ")
        let combined = "\(normTitle) \(normAlbum)".trimmingCharacters(in: .whitespaces)

        for release in releases {
            if !normAlbum.isEmpty && (normAlbum.contains(release.title.lowercased()) || normAlbum.contains(release.romaji.lowercased())) {
                return release.id
            }
            if release.tracks.contains(where: { normTitle.contains($0.lowercased()) }) {
                return release.id
            }
        }
        for (releaseId, aliases) in englishAndRomajiAliases {
            if aliases.contains(where: { combined.contains($0) }) {
                return releaseId
            }
        }
        return nil
    }
}
