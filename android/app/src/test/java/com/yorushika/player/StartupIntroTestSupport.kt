package com.yorushika.player

import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick

/**
 * App navigation tests start after the user dismisses the startup animation.
 * The real overlay is clicked if it hasn't already finished; no production
 * animation is disabled and subsequent business assertions remain unchanged.
 */
internal fun ComposeContentTestRule.dismissStartupIntro() {
    val tag = "startup_intro_overlay"
    if (onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()) {
        onNodeWithTag(tag).performClick()
    }
    onNodeWithTag(tag).assertDoesNotExist()
}
