# Download and install Yorushika on macOS

[简体中文](install-macos.md)

## Download the DMG

Look for a compatible `.dmg` under **Assets** on [GitHub Releases](https://github.com/Asuka-deer715/yorushika-player/releases). If there is no Mac release asset, download the Apple Silicon preview from GitHub Actions.

1. Open **Apple menu → About This Mac**. Choose `arm64` for a Mac with an Apple chip, such as M1, M2, or M3. The preview requires macOS 13 or later. For Intel Macs, see the [x64 build instructions](developer/platforms-and-release.md#macos-本地试用).
2. Sign into GitHub and open the [CI runs for main](https://github.com/Asuka-deer715/yorushika-player/actions/workflows/ci.yml?query=branch%3Amain). Open a run with a successful **Apple Silicon DMG and playback** job and an **Artifacts** section.
3. Download **Yorushika-macOS-arm64-preview** and unzip it. The archive contains the DMG and its SHA-256 checksum and is normally retained for 30 days. To check integrity, run `shasum -a 256 -c *.dmg.sha256` from the extracted folder.

The preview is ready to install. Subtitle extraction and Bilibili cache merging require a separate [FFmpeg installation](developer/platforms-and-release.md#macos-本地试用).

## Install and open the app

1. Open the DMG and drag **Yorushika** to **Applications**. Before upgrading, quit the old version with **Command-Q**.
2. Launch Yorushika from Applications. The preview is ad hoc signed and has not been notarized. If macOS blocks it because it cannot verify the developer, confirm you trust the download, then open **System Settings → Privacy & Security**. Find the Yorushika entry, select **Open Anyway**, and follow the prompts.
3. Import a local song to start listening.

![The Yorushika installer with the Applications shortcut](images/macos-dmg.png)

See [Apple’s guidance on opening an app](https://support.apple.com/en-us/102445).

## Keychain prompt when connecting a music account

macOS may ask Yorushika for permission to use its own **Safe Storage** keychain item. Confirm the app and item names. If prompted for a password, enter your keychain password in the macOS dialog. This is usually your Mac login password. **Allow Once** grants access for the current request. **Always Allow** remembers permission for this item. macOS may ask again after you install a different build.

Denying access may prevent saving or restoring a music login. To retry, quit Yorushika with **Command-Q**, reopen it, and return to the account page. Local playback works without granting access. See [Apple’s Keychain guidance](https://support.apple.com/en-gb/guide/mac-help/kychn002/26/mac/26).
