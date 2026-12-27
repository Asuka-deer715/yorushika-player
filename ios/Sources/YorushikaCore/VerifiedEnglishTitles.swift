import Foundation

/// Verified 0.1.8 English metadata aliases shared by catalog matching and search.
public enum VerifiedEnglishTitles {
    public struct AlbumAliases: Sendable { public let albums: [String]; public let tracks: [String: [String]] }
    public static let albums: [String: AlbumAliases] = [
        "elma": AlbumAliases(albums: ["Elma"], tracks: ["車窓": ["Train Window"], "憂一乗": ["Only Sorrow"], "夕凪、某、花惑い": ["Evening Calm, Somewhere, Fireworks"], "雨とカプチーノ": ["Rain with Cappuccino"], "湖の街": ["Lakeside Town"], "神様のダンス": ["Dance of You"], "雨晴るる": ["After the Rain"], "歩く": ["Walk"], "心に穴が空いた": ["Hole in the Heart"], "森の教会": ["Church in the Forest"], "声": ["Voice"], "エイミー": ["Amy"], "海底、月明かり": ["Seabed,Moonlight"], "ノーチラス": ["Nautilus"]]),
        "dakara-boku-wa": AlbumAliases(albums: ["That's Why I Gave Up on Music", "That's why I quit music", "Dakara Boku Wa Ongaku Wo Yameta"], tracks: ["8/31": ["8/31"], "藍二乗": ["Deep Indigo"], "八月、某、月明かり": ["August, A Certain Person, Moonlight"], "詩書きとコーヒー": ["Songwriting and Coffee"], "7/13": ["7/13"], "踊ろうぜ": ["Let's Dance"], "六月は雨上がりの街を書く": ["In June, I Write About the Town After the Rain"], "五月は花緑青の窓辺から": ["In May, From the Emerald-Green Window"], "夜紛い": ["False Night"], "5/6": ["5/6"], "パレード": ["Parade"], "エルマ": ["Elma"], "4/10": ["4/10"], "だから僕は音楽を辞めた": ["That's Why I Gave Up on Music"]]),
        "makeinu": AlbumAliases(albums: ["A Loser Doesn't Need an Encore", "Makeinu Ni Encore Wa Iranai"], tracks: ["前世": ["Past Life"], "負け犬にアンコールはいらない": ["A Loser Doesn't Need an Encore"], "爆弾魔": ["Compulsive Bomber"], "ヒッチコック": ["Hitchcock"], "落下": ["Falling"], "準透明少年": ["Semi-Transparent Boy"], "ただ君に晴れ": ["Just a Sunny Day for You", "Tada Kimi Ni Hare"], "冬眠": ["Hibernation", "Tomin"], "夏、バス停、君を待つ": ["Summer, Bus Stop, Waiting for You"]]),
        "natsukusa": AlbumAliases(albums: ["Summer Grass Gets in the Way", "The Summer Grass Is Getting in My Way", "Natsukusa ga Jama wo Suru"], tracks: ["夏陰、ピアノを弾く": ["Summer Shadows Playing the Piano"], "カトレア": ["Cattleya"], "言って。": ["Say it."], "あの夏に咲け": ["Bloom in That Summer", "Blooming in That Summer"], "飛行": ["Flying"], "靴の花火": ["Shoe Fireworks"], "雲と幽霊": ["Clouds and Ghosts"]]),
        "tsuki-wo-aruiteiru": AlbumAliases(albums: ["Walking on the Moon"], tracks: ["モノローグ": ["Monologue"], "ルラ": ["Lula"], "三月と狼少年": ["March and the Wolf Boy"], "歌う睡蓮": ["Singing lotus"], "花降らし": ["Flowers falling"], "落花": ["Falling Blossoms"], "泣いた振りをした": ["I pretended to cry"], "白ゆき": ["White Snow"], "ラプンツェル": ["Rapunzel"], "落陽": ["Sunset"], "白ゆきの独白": ["Shiroyuki's Monologue"], "セロ弾き群青": ["Cello Player Ultramarine"], "それでもいいよ。": ["That's fine."], "かぐや": ["Kaguya"], "エピローグ": ["Epilogue"]]),
        "hana-to-mizuame": AlbumAliases(albums: ["Flowers and Starch Candy, Last Train"], tracks: ["もうじき夏が終わるから": ["Summer is almost over"], "無人駅": ["Unmanned Station"], "始発カフカ": ["First Train Kafka"], "ウミユリ海底譚": ["Sea Lily Tales"], "昼青": ["Day Blue"], "拝啓、夏に溺れる": ["Dear, Drowning in Summer"], "ヒグレギ": ["Higuregi"], "透明エレジー": ["Transparent Elegy"], "夜祭前に": ["Before the Night Festival"], "メリュー": ["Merieux"], "着火、カウントダウン": ["Ignition, countdown"], "敬具": ["Sincerely yours"], "ずっと空を見ていた": ["I was always looking at the sky"], "夜明けと蛍": ["Dawn and Fireflies"], "花と水飴、最終電車": ["Flowers and Candy, Last Train"]]),
        "curtain-call": AlbumAliases(albums: ["Before the Curtain Call Stops"], tracks: ["一人きりロックショー": ["Solo Rock Show"], "スロイド": ["Sloyd"], "透明エレジー": ["Transparent Elegy"], "アイラ": ["Isla"], "また雨が降ったら": ["If it rains again"], "七月、影法師、藍色、ロッカー": ["July, Shadow, Indigo, Locker"], "夕立ち(inst)": ["Shower (instrumental)"], "背景、夏に溺れる": ["Background, drowning in summer"], "カーテンコールが止む前に": ["Before the curtain call stops"], "ウミユリ海底譚": ["Tale of the Sea Lilies"], "ハイカラ色の": ["Stylish"], "夜に染まるまで": ["Until the Night Falls"], "劇場愛歌": ["Theater Love Song"], "さよならワンダーノイズ": ["Goodbye Wonder Noise"]]),
        "plagiarism": AlbumAliases(albums: ["Plagiarism"], tracks: ["音楽泥棒の自白": ["Confession Of Plagiarist"], "昼鳶": ["Burglar"], "春ひさぎ": ["Prostitution"], "爆弾魔": ["Bomber (Re-Recording)"], "青年期、空き巣": ["Adolescent, Burglar"], "レプリカント": ["Replicant"], "花人局": ["Flower And Badger Game"], "朱夏期、音楽泥棒": ["Middle Age, Plagiarist"], "盗作": ["Plagiarism"], "思想犯": ["Thoughtcrime"], "逃亡": ["Escape"], "幼年期、思い出の中": ["Childhood, In Memories"], "夜行": ["Night Journey"], "花に亡霊": ["Ghost In A Flower"]]),
        "creation": AlbumAliases(albums: ["Creation", "Creation - EP"], tracks: ["強盗と花束": ["Robber And Bouquet"], "春泥棒": ["Spring Thief"], "創作": ["Creation"], "風を食む": ["Eat the wind"], "嘘月": ["Liar"]]),
        "magic-lantern": AlbumAliases(albums: ["Magic Lantern"], tracks: ["夏の肖像": ["Portrait of Summer"], "都落ち": ["Miyakoochi"], "ブレーメン": ["Bremen"], "チノカテ": ["Chinokate"], "雪国": ["Snow Country"], "月に吠える": ["Howl At The Moon"], "451": ["451"], "パドドゥ": ["Pas de Deux"], "又三郎": ["Matasaburo"], "靴の花火": ["Fireworks of shoes (Re-Recording)"], "老人と海": ["The Old Man and the Sea"], "さよならモルテン": ["Goodbye Molten"], "いさな": ["Whale"], "左右盲": ["Left-Right Confusion"], "アルジャーノン": ["Algernon"], "第一夜": ["The First Night"], "第ニ夜": ["The Second Night"], "第三夜": ["The Third Night"], "第四夜": ["The Fourth Night"], "第五夜": ["The Fifth Night"], "第六夜": ["The Sixth Night"], "第七夜": ["The Seventh Night"], "第八夜": ["The Eighth Night"], "第九夜": ["The Ninth Night"], "第十夜": ["The Tenth Night"]]),
        "second-person": AlbumAliases(albums: ["Second Person"], tracks: ["早朝、郵便受け": ["Early morning, mailbox"], "雲になる": ["Become a cloud"], "花も騒めく": ["The flowers are also noisy"], "魔性": ["Devilishness"], "プレイシック": ["Play Sick"], "ポスト春": ["Post spring"], "太陽": ["Sun"], "晴る": ["Sunny"], "忘れてください": ["Forget it"], "修羅": ["Shura"], "火星人": ["Martian"], "ルバート": ["Rubato"], "火葬": ["Cremation"], "アポリア": ["Aporia"], "へび": ["Snake"], "うめき": ["Groan"], "啄木鳥": ["Woodpecker"], "ヒッチコック": ["Hitchcock (Re-Recording)"], "月光浴": ["Moonbath"], "千鳥": ["Plover"], "櫂": ["Paddle"], "海へ": ["To the sea"]])
    ]
    public static let singles: [[String]] = [
        ["雲を抜け風下へ私だけ", "Beyond the Clouds, Only Me Downwind"],
        ["あぶく", "Bubble"],
        ["茜", "Madder"],
        ["斜陽", "Setting Sun"],
        ["テレパス", "Telepath"],
        ["猫日", "Catdays"],
        ["紙ひこうき", "Paper Airplane"],
        ["若者のすべて", "Wakamonono Subete"],
        ["星めぐる詩", "Around The Stars"],
        ["Travelers", "Travelers"],
        ["サンサーラ", "Sansaara"],
        ["少年時代 (あの夏のルカ ver.)", "Shounen Jidai (LUCA ver.)"],
        ["平行線", "Heikousen"],
        ["先日はロマンス", "Romance, the Other Day"],
        ["最後の心臓", "LAST HEART"],
        ["風のアンセム", "Wind's Anthem"],
        ["ソウルズ", "Souls"],
        ["ナイトルーティーン", "Night Routine"],
        ["灯星", "TOMOSHIBOSHI"],
        ["宇宙の季節", "Uchuno Kisetsu", "Uchu No Kisetsu"]
    ]
    public static let recordings: [String: [String: [String]]] = [
        "second-person": ["ヒッチコック": ["Hitchcock (Re-Recording)", "ヒッチコック (Re-Recording)"]],
        "magic-lantern": ["靴の花火": ["Fireworks of shoes (Re-Recording)", "靴の花火 (Re-Recording)"]],
        "plagiarism": ["爆弾魔": ["Bomber (Re-Recording)", "爆弾魔 (Re-Recording)"]]
    ]
    public static let titleGroups: [[String]] = albums.values.flatMap { album in album.tracks.map { [$0.key] + $0.value }.filter { row in !row.dropFirst().contains(where: { $0.localizedCaseInsensitiveContains("(Re-Recording)") }) } } + singles
}
