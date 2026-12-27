package com.yorushika.player.core

/** Verified 0.1.8 English metadata aliases shared by catalog matching and search. */
object VerifiedEnglishTitles {
    data class AlbumAliases(val albums: List<String>, val tracks: Map<String, List<String>>)
    val albums: Map<String, AlbumAliases> = mapOf(
        "elma" to AlbumAliases(listOf("Elma"), mapOf("車窓" to listOf("Train Window"), "憂一乗" to listOf("Only Sorrow"), "夕凪、某、花惑い" to listOf("Evening Calm, Somewhere, Fireworks"), "雨とカプチーノ" to listOf("Rain with Cappuccino"), "湖の街" to listOf("Lakeside Town"), "神様のダンス" to listOf("Dance of You"), "雨晴るる" to listOf("After the Rain"), "歩く" to listOf("Walk"), "心に穴が空いた" to listOf("Hole in the Heart"), "森の教会" to listOf("Church in the Forest"), "声" to listOf("Voice"), "エイミー" to listOf("Amy"), "海底、月明かり" to listOf("Seabed,Moonlight"), "ノーチラス" to listOf("Nautilus"))),
        "dakara-boku-wa" to AlbumAliases(listOf("That's Why I Gave Up on Music", "That's why I quit music", "Dakara Boku Wa Ongaku Wo Yameta"), mapOf("8/31" to listOf("8/31"), "藍二乗" to listOf("Deep Indigo"), "八月、某、月明かり" to listOf("August, A Certain Person, Moonlight"), "詩書きとコーヒー" to listOf("Songwriting and Coffee"), "7/13" to listOf("7/13"), "踊ろうぜ" to listOf("Let's Dance"), "六月は雨上がりの街を書く" to listOf("In June, I Write About the Town After the Rain"), "五月は花緑青の窓辺から" to listOf("In May, From the Emerald-Green Window"), "夜紛い" to listOf("False Night"), "5/6" to listOf("5/6"), "パレード" to listOf("Parade"), "エルマ" to listOf("Elma"), "4/10" to listOf("4/10"), "だから僕は音楽を辞めた" to listOf("That's Why I Gave Up on Music"))),
        "makeinu" to AlbumAliases(listOf("A Loser Doesn't Need an Encore", "Makeinu Ni Encore Wa Iranai"), mapOf("前世" to listOf("Past Life"), "負け犬にアンコールはいらない" to listOf("A Loser Doesn't Need an Encore"), "爆弾魔" to listOf("Compulsive Bomber"), "ヒッチコック" to listOf("Hitchcock"), "落下" to listOf("Falling"), "準透明少年" to listOf("Semi-Transparent Boy"), "ただ君に晴れ" to listOf("Just a Sunny Day for You", "Tada Kimi Ni Hare"), "冬眠" to listOf("Hibernation", "Tomin"), "夏、バス停、君を待つ" to listOf("Summer, Bus Stop, Waiting for You"))),
        "natsukusa" to AlbumAliases(listOf("Summer Grass Gets in the Way", "The Summer Grass Is Getting in My Way", "Natsukusa ga Jama wo Suru"), mapOf("夏陰、ピアノを弾く" to listOf("Summer Shadows Playing the Piano"), "カトレア" to listOf("Cattleya"), "言って。" to listOf("Say it."), "あの夏に咲け" to listOf("Bloom in That Summer", "Blooming in That Summer"), "飛行" to listOf("Flying"), "靴の花火" to listOf("Shoe Fireworks"), "雲と幽霊" to listOf("Clouds and Ghosts"))),
        "tsuki-wo-aruiteiru" to AlbumAliases(listOf("Walking on the Moon"), mapOf("モノローグ" to listOf("Monologue"), "ルラ" to listOf("Lula"), "三月と狼少年" to listOf("March and the Wolf Boy"), "歌う睡蓮" to listOf("Singing lotus"), "花降らし" to listOf("Flowers falling"), "落花" to listOf("Falling Blossoms"), "泣いた振りをした" to listOf("I pretended to cry"), "白ゆき" to listOf("White Snow"), "ラプンツェル" to listOf("Rapunzel"), "落陽" to listOf("Sunset"), "白ゆきの独白" to listOf("Shiroyuki's Monologue"), "セロ弾き群青" to listOf("Cello Player Ultramarine"), "それでもいいよ。" to listOf("That's fine."), "かぐや" to listOf("Kaguya"), "エピローグ" to listOf("Epilogue"))),
        "hana-to-mizuame" to AlbumAliases(listOf("Flowers and Starch Candy, Last Train"), mapOf("もうじき夏が終わるから" to listOf("Summer is almost over"), "無人駅" to listOf("Unmanned Station"), "始発カフカ" to listOf("First Train Kafka"), "ウミユリ海底譚" to listOf("Sea Lily Tales"), "昼青" to listOf("Day Blue"), "拝啓、夏に溺れる" to listOf("Dear, Drowning in Summer"), "ヒグレギ" to listOf("Higuregi"), "透明エレジー" to listOf("Transparent Elegy"), "夜祭前に" to listOf("Before the Night Festival"), "メリュー" to listOf("Merieux"), "着火、カウントダウン" to listOf("Ignition, countdown"), "敬具" to listOf("Sincerely yours"), "ずっと空を見ていた" to listOf("I was always looking at the sky"), "夜明けと蛍" to listOf("Dawn and Fireflies"), "花と水飴、最終電車" to listOf("Flowers and Candy, Last Train"))),
        "curtain-call" to AlbumAliases(listOf("Before the Curtain Call Stops"), mapOf("一人きりロックショー" to listOf("Solo Rock Show"), "スロイド" to listOf("Sloyd"), "透明エレジー" to listOf("Transparent Elegy"), "アイラ" to listOf("Isla"), "また雨が降ったら" to listOf("If it rains again"), "七月、影法師、藍色、ロッカー" to listOf("July, Shadow, Indigo, Locker"), "夕立ち(inst)" to listOf("Shower (instrumental)"), "背景、夏に溺れる" to listOf("Background, drowning in summer"), "カーテンコールが止む前に" to listOf("Before the curtain call stops"), "ウミユリ海底譚" to listOf("Tale of the Sea Lilies"), "ハイカラ色の" to listOf("Stylish"), "夜に染まるまで" to listOf("Until the Night Falls"), "劇場愛歌" to listOf("Theater Love Song"), "さよならワンダーノイズ" to listOf("Goodbye Wonder Noise"))),
        "plagiarism" to AlbumAliases(listOf("Plagiarism"), mapOf("音楽泥棒の自白" to listOf("Confession Of Plagiarist"), "昼鳶" to listOf("Burglar"), "春ひさぎ" to listOf("Prostitution"), "爆弾魔" to listOf("Bomber (Re-Recording)"), "青年期、空き巣" to listOf("Adolescent, Burglar"), "レプリカント" to listOf("Replicant"), "花人局" to listOf("Flower And Badger Game"), "朱夏期、音楽泥棒" to listOf("Middle Age, Plagiarist"), "盗作" to listOf("Plagiarism"), "思想犯" to listOf("Thoughtcrime"), "逃亡" to listOf("Escape"), "幼年期、思い出の中" to listOf("Childhood, In Memories"), "夜行" to listOf("Night Journey"), "花に亡霊" to listOf("Ghost In A Flower"))),
        "creation" to AlbumAliases(listOf("Creation", "Creation - EP"), mapOf("強盗と花束" to listOf("Robber And Bouquet"), "春泥棒" to listOf("Spring Thief"), "創作" to listOf("Creation"), "風を食む" to listOf("Eat the wind"), "嘘月" to listOf("Liar"))),
        "magic-lantern" to AlbumAliases(listOf("Magic Lantern"), mapOf("夏の肖像" to listOf("Portrait of Summer"), "都落ち" to listOf("Miyakoochi"), "ブレーメン" to listOf("Bremen"), "チノカテ" to listOf("Chinokate"), "雪国" to listOf("Snow Country"), "月に吠える" to listOf("Howl At The Moon"), "451" to listOf("451"), "パドドゥ" to listOf("Pas de Deux"), "又三郎" to listOf("Matasaburo"), "靴の花火" to listOf("Fireworks of shoes (Re-Recording)"), "老人と海" to listOf("The Old Man and the Sea"), "さよならモルテン" to listOf("Goodbye Molten"), "いさな" to listOf("Whale"), "左右盲" to listOf("Left-Right Confusion"), "アルジャーノン" to listOf("Algernon"), "第一夜" to listOf("The First Night"), "第ニ夜" to listOf("The Second Night"), "第三夜" to listOf("The Third Night"), "第四夜" to listOf("The Fourth Night"), "第五夜" to listOf("The Fifth Night"), "第六夜" to listOf("The Sixth Night"), "第七夜" to listOf("The Seventh Night"), "第八夜" to listOf("The Eighth Night"), "第九夜" to listOf("The Ninth Night"), "第十夜" to listOf("The Tenth Night"))),
        "second-person" to AlbumAliases(listOf("Second Person"), mapOf("早朝、郵便受け" to listOf("Early morning, mailbox"), "雲になる" to listOf("Become a cloud"), "花も騒めく" to listOf("The flowers are also noisy"), "魔性" to listOf("Devilishness"), "プレイシック" to listOf("Play Sick"), "ポスト春" to listOf("Post spring"), "太陽" to listOf("Sun"), "晴る" to listOf("Sunny"), "忘れてください" to listOf("Forget it"), "修羅" to listOf("Shura"), "火星人" to listOf("Martian"), "ルバート" to listOf("Rubato"), "火葬" to listOf("Cremation"), "アポリア" to listOf("Aporia"), "へび" to listOf("Snake"), "うめき" to listOf("Groan"), "啄木鳥" to listOf("Woodpecker"), "ヒッチコック" to listOf("Hitchcock (Re-Recording)"), "月光浴" to listOf("Moonbath"), "千鳥" to listOf("Plover"), "櫂" to listOf("Paddle"), "海へ" to listOf("To the sea")))
    )
    val singles: List<List<String>> = listOf(
        listOf("雲を抜け風下へ私だけ", "Beyond the Clouds, Only Me Downwind"),
        listOf("あぶく", "Bubble"),
        listOf("茜", "Madder"),
        listOf("斜陽", "Setting Sun"),
        listOf("テレパス", "Telepath"),
        listOf("猫日", "Catdays"),
        listOf("紙ひこうき", "Paper Airplane"),
        listOf("若者のすべて", "Wakamonono Subete"),
        listOf("星めぐる詩", "Around The Stars"),
        listOf("Travelers", "Travelers"),
        listOf("サンサーラ", "Sansaara"),
        listOf("少年時代 (あの夏のルカ ver.)", "Shounen Jidai (LUCA ver.)"),
        listOf("平行線", "Heikousen"),
        listOf("先日はロマンス", "Romance, the Other Day"),
        listOf("最後の心臓", "LAST HEART"),
        listOf("風のアンセム", "Wind's Anthem"),
        listOf("ソウルズ", "Souls"),
        listOf("ナイトルーティーン", "Night Routine"),
        listOf("灯星", "TOMOSHIBOSHI"),
        listOf("宇宙の季節", "Uchuno Kisetsu", "Uchu No Kisetsu")
    )
    val recordings: Map<String, Map<String, List<String>>> = mapOf(
        "second-person" to mapOf("ヒッチコック" to listOf("Hitchcock (Re-Recording)", "ヒッチコック (Re-Recording)")),
        "magic-lantern" to mapOf("靴の花火" to listOf("Fireworks of shoes (Re-Recording)", "靴の花火 (Re-Recording)")),
        "plagiarism" to mapOf("爆弾魔" to listOf("Bomber (Re-Recording)", "爆弾魔 (Re-Recording)"))
    )
    val titleGroups: List<List<String>> = albums.values.flatMap { album -> album.tracks.map { listOf(it.key) + it.value }.filter { row -> row.drop(1).none { it.contains("(Re-Recording)", ignoreCase = true) } } } + singles
}
