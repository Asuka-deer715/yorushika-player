import Foundation

public enum StoryData {
    public static let chapters: [StoryChapter] = [
        StoryChapter(
            id: "amy-letters",
            era: "2019 · Chapter I",
            title: "艾米的告别信",
            subtitle: "だから僕は音楽を辞めた",
            summary: "青年艾米在前往瑞典哥特兰岛的旅途中写下十四封信与歌，试图在放弃音乐之前将所见之海与夏末的蓝留给艾尔玛。",
            letterExcerpt: "「如果语言终究无法抵达，那就把八月的月光与咖啡的苦味一起装进信封里。」",
            releaseId: "dakara-boku-wa",
            keyTracks: ["藍二乗", "パレード", "エルマ", "だから僕は音楽を辞めた"]
        ),
        StoryChapter(
            id: "elma-diary",
            era: "2019 · Chapter II",
            title: "艾尔玛的旅途日记",
            subtitle: "エルマ",
            summary: "收到木箱与书信的艾尔玛踏上相同的北方旅程，在雨后的维斯比咖啡馆、湖畔与森林教堂写下回信。",
            letterExcerpt: "「杯沿的奶泡渐渐散开，窗外又下起了雨。你走过的街道，我也正一步步经过。」",
            releaseId: "elma",
            keyTracks: ["雨とカプチーノ", "心に穴が空いた", "エイミー", "ノーチラス"]
        ),
        StoryChapter(
            id: "plagiarism-manuscript",
            era: "2020 · Chapter III",
            title: "音乐盗窃者的独白",
            subtitle: "盗作",
            summary: "失去妻子的中年音乐家以盗窃他人旋律为生，在破坏冲动与回忆的缝隙间写下关于「模仿与真心」的长篇独白。",
            letterExcerpt: "「我偷走了别人的夏夜与花影，却唯独偷不回那个听我弹琴的人。」",
            releaseId: "plagiarism",
            keyTracks: ["盗作", "思想犯", "夜行", "花に亡霊"]
        ),
        StoryChapter(
            id: "creation-spring",
            era: "2021 · Chapter IV",
            title: "春风与创作",
            subtitle: "創作",
            summary: "将盗作之后的余韵化作春风与花瓣，在五首短篇中凝视「创作」本身如何掠走时间与记忆。",
            letterExcerpt: "「花びらを盗むように、春はいつも静かに僕らを通り過ぎていく。」",
            releaseId: "creation",
            keyTracks: ["強盗と花束", "春泥棒", "風を食む", "嘘月"]
        ),
        StoryChapter(
            id: "magic-lantern-book",
            era: "2023 · Chapter V",
            title: "幻燈 · 文学画集",
            subtitle: "幻燈",
            summary: "以《献给阿尔吉侬的花束》《老人与海》《华氏451》《雪国》等经典文学为画框，用十五幅画作与旋律映照人间。",
            letterExcerpt: "「翻开画集时，文字化作光影，在记忆的暗房里缓缓显影。」",
            releaseId: "magic-lantern",
            keyTracks: ["左右盲", "アルジャーノン", "451", "又三郎"]
        ),
        StoryChapter(
            id: "second-person-letters",
            era: "2026 · Chapter VI",
            title: "二人称 · 往复书简",
            subtitle: "二人称",
            summary: "回到书信体与「你」的视角，从清晨邮筒到晴空、太阳与海风，写给未曾寄出却始终在场的第二人称。",
            letterExcerpt: "「清晨拉开信箱，里面装着还未放晴的云，以及写给你的下一段旋律。」",
            releaseId: "second-person",
            keyTracks: ["晴る", "太陽", "火星人", "修羅"]
        ),
        StoryChapter(
            id: "early-summer-grass",
            era: "2017–2018 · Prologue",
            title: "夏草与未完的安可",
            subtitle: "夏草が邪魔をする / 負け犬にアンコールはいらない",
            summary: "在艾米与艾尔玛之前，盛夏的公交站、云与幽灵、以及那句没来得及说出口的「言って。」。",
            letterExcerpt: "「あのね、もっと話したいことがあるんだ。」",
            releaseId: "natsukusa",
            keyTracks: ["言って。", "ただ君に晴れ", "ヒッチコック", "雲と幽霊"]
        )
    ]

    public static let defaultOfficialGallery: [GalleryItem] = [
        GalleryItem(id: "gal-second-person", title: "二人称", subtitle: "2026 · Concept Album Visual", category: "专辑视觉", coverAssetName: "cover_second_person", releaseId: "second-person"),
        GalleryItem(id: "gal-magic-lantern", title: "幻燈", subtitle: "2023 · Music Art Book", category: "画集", coverAssetName: "cover_magic_lantern", releaseId: "magic-lantern"),
        GalleryItem(id: "gal-creation", title: "創作", subtitle: "2021 · Spring EP", category: "专辑视觉", coverAssetName: "cover_creation", releaseId: "creation"),
        GalleryItem(id: "gal-plagiarism", title: "盗作", subtitle: "2020 · 3rd Full Album", category: "专辑视觉", coverAssetName: "cover_plagiarism", releaseId: "plagiarism"),
        GalleryItem(id: "gal-elma", title: "エルマ", subtitle: "2019 · Visby Diary", category: "旅途视觉", coverAssetName: "cover_elma", releaseId: "elma"),
        GalleryItem(id: "gal-music", title: "だから僕は音楽を辞めた", subtitle: "2019 · Amy's Letters", category: "旅途视觉", coverAssetName: "cover_music", releaseId: "dakara-boku-wa")
    ]
}
