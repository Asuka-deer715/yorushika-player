<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="src/desktop/assets/handwritten-wordmark-light.png">
    <source media="(prefers-color-scheme: light)" srcset="src/desktop/assets/handwritten-wordmark-ink.png">
    <img src="src/desktop/assets/handwritten-wordmark-ink.png" width="560" alt="Yorushika Player">
  </picture>
</h1>

**A place for the sounds you love.**<br>
A cross-platform music player centered on ヨルシカ and your own collection.

[![GitHub Release](https://img.shields.io/github/v/release/Asuka-deer715/yorushika-player?label=release)](https://github.com/Asuka-deer715/yorushika-player/releases) ![Desktop](https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-356d8b) ![Mobile testing](https://img.shields.io/badge/Android%20%7C%20iOS%20%7C%20iPadOS-testing-65717b) [![License GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-65717b)](LICENSE)

QQ community: 671581324 · Feedback is welcome
[简体中文](README.md) · [English](README.en.md)

[Download for Windows](https://github.com/Asuka-deer715/yorushika-player/releases) · [macOS installation](docs/install-macos.en.md) · [Getting started](#getting-started) · [Features](#features) · [User guide (Chinese)](docs/user-guide.zh-CN.md) · [Developer docs](docs/developer/README.md) · [Development](#development) · [Report an issue](https://github.com/Asuka-deer715/yorushika-player/issues)

</div>

![Player home screen](docs/player-home-20261210.png)

## Features

These are the project's main features. Availability varies by version and platform; see [Releases](https://github.com/Asuka-deer715/yorushika-player/releases) for published installers and release notes.

<table>
<tr><td width="50%" valign="top"><h3>🎵 Local library</h3><p>Import audio and video, monitor music folders for new or moved files, associate MVs and relink unavailable files.</p></td><td width="50%" valign="top"><h3>☁️ Online playback</h3><p>Connect NetEase Cloud Music, QQ Music or Kugou, search tracks your account can play and set source priority. Desktop playback offers standard, high and lossless quality options, subject to provider and account availability.</p></td></tr>
<tr><td valign="top"><h3>🔎 Search and discovery</h3><p>Search by title, alias, artist or album. Press Enter for full results, browse artist tracks and albums across providers, and revisit recent searches.</p></td><td valign="top"><h3>📦 Backup and migration</h3><p>Desktop backups preserve playlists, favorites, lyric bookmarks, timing and themes. Remap music folders when moving devices; media and credentials are excluded.</p></td></tr>
<tr><td valign="top"><h3>📝 Playlists and favorites</h3><p>Mix local and online tracks in playlists, save favorites, browse connected accounts' playlists and import public playlist links.</p></td><td valign="top"><h3>▶️ Playback and compact player</h3><p>Control the queue, shuffle, repeat and resume playback; use the compact player, desktop lyrics and system tray.</p></td></tr>
<tr><td valign="top"><h3>💬 Lyrics and bookmarks</h3><p>View available original lyrics, translations and readings, calibrate timing, seek by line, save a lyric and create a share card.</p></td><td valign="top"><h3>🎧 Listen together</h3><p>Use NetEase accounts to synchronize tracks, playback and explicit seeks with friends, each using their own authorized source.</p></td></tr>
<tr><td valign="top"><h3>💿 Releases and editions</h3><p>Explore Yorushika, n-buna, suis and collaborations in timelines or cards, including pre-release singles, re-recordings, covers and other editions.</p></td><td valign="top"><h3>📖 Song atlas, stories and literature</h3><p>Explore illustrations, notes, references and story timelines, and discover literary sources on n-buna's bookshelf.</p></td></tr>
<tr><td valign="top"><h3>🌙 Themes and immersive scenes</h3><p>Customize colors, lyrics and playback scenes. Selected themes include record exhibits, ink flow, train windows, film backgrounds or typographic scenes.</p></td><td valign="top"><h3>🎬 Music videos and live performances</h3><p>Play local videos and available online MVs from the three music providers. Desktop supports Bilibili collections, queues, classification and lyric association. Some formats and exports require optional components.</p></td></tr>
<tr><td valign="top"><h3>🖼️ Gallery and film library</h3><p>Save or import images, manage film backgrounds and install supported local themes, image packs and lyric timing files.</p></td><td valign="top"><h3>⚙️ Settings and updates</h3><p>Configure language, intro, typography and window behavior, reopen onboarding and check for available updates.</p></td></tr>
</table>

## Getting started

1. Download the Windows x64 installer from [Releases](https://github.com/Asuka-deer715/yorushika-player/releases). Quit older versions before upgrading. The source version is 0.1.8. Check the release page for the installer version and signing status.
2. Open the player and import audio files or a music folder. Importing links your existing files without copying them.
3. Select a song to play, then select the current track at the bottom to open the full player. Reopen onboarding in Settings.

## User guide

- **🎵 Local music:** Import & Organize → select files or a folder → play a track.
- **☁️ Online playback:** Profile → connected accounts → sign in, then search and press Enter for full results. Change online quality from the desktop playback bar.
- **📝 Import playlists:** My Playlists → import a playlist link. Importing tracks does not guarantee playback rights.
- **📦 Backup & migration:** Desktop Settings → Backup & migration → Export or Restore.

Provider availability, permissions and networks may vary. Switching sources does not unlock restricted music. See the [complete user guide (Chinese)](docs/user-guide.zh-CN.md) for source selection, lyric timing, themes and video playback.

## Platforms and releases

Use **Check for Updates** in Settings to find compatible releases. Downloads require confirmation and include SHA-256 verification.

- **Windows:** Published x64 installer via [Releases](https://github.com/Asuka-deer715/yorushika-player/releases).
- **Linux:** Source development and Debian package build support; published installers are listed in Releases.
- **macOS:** Apple Silicon and Intel source builds. See the [Apple Silicon CI preview guide](docs/install-macos.en.md).
- **Android:** Native Kotlin client in `android/`, currently in testing, not officially released.
- **iOS / iPadOS:** Native SwiftUI client in `ios/`, currently in testing, not officially released. CI can build an unsigned IPA that requires signing before installation on a device. See the [mobile development notes](docs/developer/ios-ipados-swiftui.md).

Mobile and desktop features and release readiness are verified separately. Mobile packages will be released after testing.

**International providers:** Apple Music, YouTube Music and Spotify are still undergoing technical investigation and testing. These integrations are not available to users yet.

## Development

Desktop development requires Node.js 24+. On Windows, `start.cmd` is the source-development entry point, not the regular installer.

```sh
npm ci
npm start
npm test
```

See [developer documentation](docs/developer/README.md) and the [contribution guide](CONTRIBUTING.md) for repository structure, platform limitations, checks and packaging. Some local assets and fonts are not distributed in the public repository; package only appropriately licensed assets.

[Changelog](CHANGELOG.md) · [Issues](https://github.com/Asuka-deer715/yorushika-player/issues)

## Assets and licensing

The project as a whole is licensed under [GNU GPL v3.0 only (GPL-3.0-only)](LICENSE). Distributing modified versions requires compliance with the corresponding-source and notice obligations. Music, video, lyrics, artwork, trademarks, fonts and third-party components retain their respective licenses. Lyric cards integrate Lyrics 4U; its AGPL-3.0 text and separate authorization notice are retained in the [component notices](src/desktop/lyrics/card-generator/THIRD_PARTY_NOTICES.txt). See the [licensing notice](docs/licenses/notice.md) for details. This is an unofficial fan project, not affiliated with Yorushika or the music providers.

## Acknowledgments

Thank you to everyone who has contributed to development, testing, feedback and discussion, and to every listener using Yorushika Player.
