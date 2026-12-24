package com.yorushika.player.online

import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform

object SourceRouting {
    val defaultOrder: List<OnlinePlatform> = listOf(
        OnlinePlatform.NETEASE,
        OnlinePlatform.QQ,
        OnlinePlatform.KUGOU,
    )

    fun normalizeOrder(input: List<OnlinePlatform>): List<OnlinePlatform> {
        val result = mutableListOf<OnlinePlatform>()
        for (platform in input) {
            if (platform !in result) result += platform
        }
        for (platform in defaultOrder) {
            if (platform !in result) result += platform
        }
        return result
    }

    fun moveOrder(order: List<OnlinePlatform>, platform: OnlinePlatform, delta: Int): List<OnlinePlatform> {
        val list = normalizeOrder(order).toMutableList()
        val idx = list.indexOf(platform)
        val next = idx + delta
        if (idx < 0 || next !in list.indices) return list
        val tmp = list[idx]
        list[idx] = list[next]
        list[next] = tmp
        return list
    }

    fun rankPlatforms(
        accounts: Map<OnlinePlatform, OnlineAccountState>,
        preferredOrder: List<OnlinePlatform> = defaultOrder,
        respectUserOrder: Boolean = true,
    ): List<OnlinePlatform> {
        val normalized = normalizeOrder(preferredOrder)
        return normalized.sortedWith(
            compareBy<OnlinePlatform> { platform ->
                if (respectUserOrder) {
                    normalized.indexOf(platform)
                } else {
                    val acc = accounts[platform]
                    when {
                        acc?.connected == true && acc.hasMemberHint -> 0
                        acc?.connected == true -> 1
                        else -> 2
                    }
                }
            }.thenBy { platform ->
                normalized.indexOf(platform)
            },
        )
    }
}
