import CoreImage
import CoreImage.CIFilterBuiltins
import SwiftUI
import UIKit
import YorushikaCore

struct OnlineView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Environment(\.yorushikaStrings) private var strings
    @Environment(\.openURL) private var openURL
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void

    @State private var playlistIdInput = ""
    @State private var onlineLinkInput = ""
    @State private var onlineLinkTitleInput = ""
    @State private var editingOnlineLink: SavedOnlineLink?
    @State private var onlineLinkRenameInput = ""
    @State private var showRoutingPanel = false
    @State private var editingPlatform: OnlinePlatform?
    @State private var credNickname = ""
    @State private var credCookie = ""
    @State private var credApiUrl = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Button(action: onBack) {
                        Image(systemName: "chevron.left")
                            .font(.headline)
                            .foregroundStyle(palette.text)
                            .frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    Text(strings.onlineSources)
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { showRoutingPanel.toggle() }
                    } label: {
                        Label(strings.routingAndCredentials, systemImage: "arrow.left.arrow.right")
                            .font(.caption.weight(.medium))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                            .foregroundStyle(palette.text)
                    }
                    .buttonStyle(.plain)
                }

                // Platform switcher
                HStack(spacing: 8) {
                    ForEach(OnlinePlatform.allCases) { platform in
                        let selected = store.onlineActivePlatform == platform
                        let connected = store.onlineAccounts[platform]?.connected == true
                        Button {
                            store.onlineActivePlatform = platform
                        } label: {
                            Text(connected ? "\(strings.shortLabel(for: platform)) · \(strings.connectedBadge)" : strings.shortLabel(for: platform))
                                .font(.caption.weight(.medium))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(selected ? palette.primary : palette.surface)
                                .foregroundStyle(selected ? palette.onPrimary : palette.text)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }

                // Active platform quick QR login & credential bar
                let activePlat = store.onlineActivePlatform
                let activeAcc = store.onlineAccounts[activePlat]
                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 6) {
                            Text(strings.label(for: activePlat))
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(palette.text)
                            if activeAcc?.connected == true {
                                let vipText: String = {
                                    switch activeAcc?.memberStatus ?? .unknown {
                                    case .yes: return strings.vipBadgeYes
                                    case .no: return strings.vipBadgeNo
                                    case .unknown: return strings.vipBadgeUnknown
                                    }
                                }()
                                Text(vipText)
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(activeAcc?.memberStatus == .yes ? palette.primary : palette.muted)
                            }
                        }
                        Text(activeAcc?.connected == true ? (activeAcc?.nickname.isEmpty == false ? activeAcc!.nickname : strings.connectedBadge) : strings.guestBadge)
                            .font(.caption)
                            .foregroundStyle(activeAcc?.connected == true ? palette.primary : palette.muted)
                            .lineLimit(1)
                        if let err = activeAcc?.statusError, !err.isEmpty {
                            Text(err)
                                .font(.caption2)
                                .foregroundStyle(.red)
                                .lineLimit(2)
                        }
                    }
                    Spacer()
                    Button {
                        Task { await store.checkAllOnlineAccountStatuses() }
                    } label: {
                        Image(systemName: "checkmark.shield")
                            .font(.subheadline)
                            .foregroundStyle(palette.primary)
                            .frame(width: 34, height: 34)
                            .background(palette.background)
                            .clipShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .disabled(store.checkingOnlineStatus)
                    .accessibilityLabel(strings.checkAllStatusAction)

                    Button {
                        store.startQrLogin(platform: activePlat, mode: .default)
                    } label: {
                        Label(strings.qrLoginAction, systemImage: "qrcode")
                            .font(.caption.weight(.semibold))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                    Button {
                        credNickname = activeAcc?.nickname ?? ""
                        credCookie = ""
                        credApiUrl = activeAcc?.customApiBaseUrl ?? ""
                        editingPlatform = activePlat
                    } label: {
                        Image(systemName: "key")
                            .font(.subheadline)
                            .foregroundStyle(palette.primary)
                            .frame(width: 34, height: 34)
                            .background(palette.background)
                            .clipShape(Circle())
                    }
                    .buttonStyle(.plain)
                }
                .padding(12)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 14))

                if showRoutingPanel {
                    VStack(alignment: .leading, spacing: 10) {
                        Text(strings.routingTitle)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(palette.text)
                        Text("\(strings.currentOrderPrefix)\(store.sourcePriority.map { strings.shortLabel(for: $0) }.joined(separator: " → "))")
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                        Toggle(strings.strictManualOrder, isOn: Binding(
                            get: { store.respectUserSourceOrder },
                            set: { store.setRespectUserSourceOrder($0) }
                        ))
                        .font(.caption)
                        .tint(palette.primary)

                        Divider().overlay(palette.outline.opacity(0.4))

                        ForEach(Array(store.sourcePriority.enumerated()), id: \.element) { idx, platform in
                            let acc = store.onlineAccounts[platform]
                            HStack {
                                Text("\(idx + 1). \(strings.label(for: platform))")
                                    .font(.subheadline)
                                    .foregroundStyle(palette.text)
                                Spacer()
                                Text(acc?.connected == true ? (acc?.nickname.isEmpty == false ? acc!.nickname : strings.connectedBadge) : strings.guestBadge)
                                    .font(.caption)
                                    .foregroundStyle(acc?.connected == true ? palette.primary : palette.muted)
                                Button {
                                    store.startQrLogin(platform: platform)
                                } label: {
                                    Image(systemName: "qrcode")
                                        .foregroundStyle(palette.primary)
                                }
                                .buttonStyle(.plain)
                                Button {
                                    credNickname = acc?.nickname ?? ""
                                    credCookie = ""
                                    credApiUrl = acc?.customApiBaseUrl ?? ""
                                    editingPlatform = platform
                                } label: {
                                    Image(systemName: "key")
                                        .foregroundStyle(palette.primary)
                                }
                                .buttonStyle(.plain)
                                Button { store.moveSourcePriority(platform, delta: -1) } label: {
                                    Image(systemName: "arrow.up")
                                }
                                .disabled(idx == 0)
                                Button { store.moveSourcePriority(platform, delta: 1) } label: {
                                    Image(systemName: "arrow.down")
                                }
                                .disabled(idx == store.sourcePriority.count - 1)
                            }
                        }
                    }
                    .padding(14)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                }

                // Search bar
                HStack(spacing: 8) {
                    TextField("\(strings.searchPlatformPrefix)\(strings.shortLabel(for: store.onlineActivePlatform))\(strings.searchPlatformSuffix)", text: $store.onlineQuery)
                        .padding(10)
                        .background(palette.surface)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    Button {
                        Task { await store.searchOnlineTracks() }
                    } label: {
                        Image(systemName: "magnifyingglass")
                            .padding(11)
                            .background(palette.primary)
                            .foregroundStyle(palette.onPrimary)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                    .disabled(store.onlineLoading)
                }

                // Search results directly under search bar
                if !store.onlineSearchResults.isEmpty {
                    Text("\(strings.searchResultsTitle) (\(store.onlineSearchResults.count))")
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)

                    ForEach(store.onlineSearchResults) { track in
                        Button {
                            Task { await store.playOnlineTrackWithFailover(track) }
                        } label: {
                            HStack(spacing: 12) {
                                SquareCoverImage(assetName: nil, size: 48, coverUrl: track.coverUrl)
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(spacing: 6) {
                                        Text(track.title)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(palette.text.opacity(0.86))
                                            .lineLimit(1)
                                        if track.feeLimited {
                                            Text(strings.feeLimitedHint)
                                                .font(.caption2)
                                                .foregroundStyle(palette.primary)
                                        }
                                    }
                                    Text("\(track.artist) · \(strings.shortLabel(for: track.platform))" + (track.album.isEmpty ? "" : " · \(track.album)"))
                                        .font(.caption)
                                        .foregroundStyle(palette.muted)
                                        .lineLimit(1)
                                }
                                Spacer()
                                Image(systemName: "play.fill")
                                    .foregroundStyle(palette.primary)
                            }
                            .padding(12)
                            .background(palette.surface)
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                        }
                        .buttonStyle(.plain)
                    }
                }

                // Playlist import + account playlists
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text(strings.onlinePlaylistImport)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(palette.text)
                        Spacer()
                        Button {
                            Task { await store.refreshAccountPlaylists(platform: store.onlineActivePlatform) }
                        } label: {
                            Label(strings.refreshPlaylistsAction, systemImage: "arrow.clockwise")
                                .font(.caption)
                                .foregroundStyle(palette.primary)
                        }
                        .buttonStyle(.plain)
                        .disabled(store.onlineLoading)
                    }
                    HStack(spacing: 8) {
                        TextField("\(strings.playlistIdPlaceholderPrefix)\(strings.shortLabel(for: store.onlineActivePlatform))\(strings.playlistIdPlaceholderSuffix) / URL", text: $playlistIdInput)
                            .padding(10)
                            .background(palette.background)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        Button(strings.loadAction) {
                            Task { await store.fetchOnlinePlaylist(playlistId: playlistIdInput) }
                        }
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(palette.primary)
                        .foregroundStyle(palette.onPrimary)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        .buttonStyle(.plain)
                        .disabled(playlistIdInput.trimmingCharacters(in: .whitespaces).isEmpty || store.onlineLoading)
                    }
                    ForEach(store.onlinePlaylists) { pl in
                        Divider().overlay(palette.outline.opacity(0.35))
                        HStack(spacing: 10) {
                            SquareCoverImage(assetName: nil, size: 48, coverUrl: pl.coverUrl)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(pl.name + " (" + (pl.id.hasPrefix("external:") ? pl.creator : strings.shortLabel(for: pl.platform)) + ")")
                                    .font(.subheadline.weight(.medium))
                                    .lineLimit(1)
                                let catLabel: String = {
                                    switch pl.category {
                                    case .liked: return strings.playlistCatLiked
                                    case .created: return strings.playlistCatCreated
                                    case .collected: return strings.playlistCatCollected
                                    }
                                }()
                                Text("\(catLabel) · \(max(pl.tracks.count, pl.trackCount))\(strings.tracksCountSuffix)")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            Spacer()
                            Button(strings.importToLocal) {
                                store.importOnlinePlaylistToLocal(pl)
                            }
                            .font(.caption.weight(.medium))
                            .foregroundStyle(palette.primary)
                        }
                    }
                }
                .padding(14)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 16))

                // Wave 3B-5: Saved Online Links Library (NetEase / QQ songmid / Bilibili BV + P)
                VStack(alignment: .leading, spacing: 8) {
                    Label("\(strings.onlineLinksTitle) (\(store.savedOnlineLinks.count))", systemImage: "link")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(palette.text)
                    TextField(strings.onlineLinkPlaceholder, text: $onlineLinkInput)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .padding(10)
                        .background(palette.background)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    HStack(spacing: 8) {
                        TextField(strings.onlineLinkTitleHint, text: $onlineLinkTitleInput)
                            .padding(10)
                            .background(palette.background)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        Button(strings.saveOnlineLinkAction) {
                            if store.addOnlineLink(onlineLinkInput, customTitle: onlineLinkTitleInput) {
                                onlineLinkInput = ""
                                onlineLinkTitleInput = ""
                            }
                        }
                        .font(.caption.weight(.semibold))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(palette.primary)
                        .foregroundStyle(palette.onPrimary)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        .buttonStyle(.plain)
                        .disabled(onlineLinkInput.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                    if store.savedOnlineLinks.isEmpty {
                        Text(strings.onlineLinksEmptyHint)
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                    } else {
                        ForEach(store.savedOnlineLinks) { link in
                            Divider().overlay(palette.outline.opacity(0.35))
                            HStack(spacing: 8) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(link.title)
                                        .font(.subheadline.weight(.medium))
                                        .foregroundStyle(palette.text)
                                        .lineLimit(1)
                                    Text("\(link.platform.rawValue.uppercased()) · \(link.remoteId)" + (link.part > 1 ? " · P\(link.part)" : ""))
                                        .font(.caption2)
                                        .foregroundStyle(palette.muted)
                                        .lineLimit(1)
                                }
                                Spacer()
                                if link.platform == .bilibili {
                                    Button {
                                        // B 站内嵌播放已取消，保留的历史 B 站链接交由系统浏览器打开
                                        if let url = URL(string: link.url) { openURL(url) }
                                    } label: {
                                        Image(systemName: "arrow.up.right.square")
                                            .foregroundStyle(palette.primary)
                                    }
                                    .buttonStyle(.plain)
                                } else {
                                    Button {
                                        Task { _ = await store.playSavedOnlineLink(link) }
                                    } label: {
                                        Image(systemName: "play.fill")
                                            .foregroundStyle(palette.primary)
                                    }
                                    .buttonStyle(.plain)
                                    if store.currentTrack != nil {
                                        Button {
                                            Task { _ = await store.applyLyricsFromSavedLink(link) }
                                        } label: {
                                            Image(systemName: "quote.bubble")
                                                .foregroundStyle(palette.primary)
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                                Button {
                                    onlineLinkRenameInput = link.title
                                    editingOnlineLink = link
                                } label: {
                                    Image(systemName: "pencil")
                                        .foregroundStyle(palette.primary)
                                }
                                .buttonStyle(.plain)
                                Button(role: .destructive) {
                                    store.removeOnlineLink(link.key)
                                } label: {
                                    Image(systemName: "trash")
                                        .font(.caption)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                .padding(14)
                .background(palette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 16))
            }
            .padding(18)
        }
        .alert(strings.studio.rename, isPresented: Binding(
            get: { editingOnlineLink != nil },
            set: { if !$0 { editingOnlineLink = nil } }
        ), presenting: editingOnlineLink) { link in
            TextField(strings.onlineLinkTitleHint, text: $onlineLinkRenameInput)
            Button(strings.saveAction) {
                store.renameOnlineLink(link.key, newTitle: onlineLinkRenameInput)
                editingOnlineLink = nil
            }.disabled(onlineLinkRenameInput.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || onlineLinkRenameInput.count > 200)
            Button(strings.cancel, role: .cancel) { editingOnlineLink = nil }
        } message: { _ in
            Text("1–200 个字符")
        }
        .sheet(item: $editingPlatform) { platform in
            NavigationStack {
                Form {
                    Section(strings.keychainSectionTitle) {
                        TextField(strings.accountNicknamePlaceholder, text: $credNickname)
                        SecureField(strings.cookieTokenPlaceholder, text: $credCookie)
                        TextField(strings.customApiUrlPlaceholder, text: $credApiUrl)
                    }
                    Section {
                        Button(strings.saveEncrypted) {
                            store.saveOnlineCredential(platform: platform, cookie: credCookie, nickname: credNickname, customApiBaseUrl: credApiUrl)
                            editingPlatform = nil
                        }
                        Button(strings.clearCredential, role: .destructive) {
                            store.clearOnlineCredential(platform: platform)
                            editingPlatform = nil
                        }
                    }
                }
                .navigationTitle("\(strings.label(for: platform))\(strings.credentialSheetSuffix)")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(strings.cancel) { editingPlatform = nil }
                    }
                }
            }
        }
        .sheet(
            isPresented: Binding(
                get: { store.qrLoginSession != nil },
                set: { if !$0 { store.cancelQrLogin() } }
            )
        ) {
            if let session = store.qrLoginSession {
                NavigationStack {
                    VStack(spacing: 16) {
                        if session.platform == .qq || session.platform == .kugou {
                            HStack(spacing: 8) {
                                Button(strings.qrModeNative) {
                                    store.startQrLogin(platform: session.platform, mode: .default)
                                }
                                .font(.caption.weight(.semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(session.mode == .default ? palette.primary : palette.surface)
                                .foregroundStyle(session.mode == .default ? palette.onPrimary : palette.text)
                                .clipShape(Capsule())
                                .buttonStyle(.plain)

                                Button(strings.qrModeWechat) {
                                    store.startQrLogin(platform: session.platform, mode: .wechat)
                                }
                                .font(.caption.weight(.semibold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(session.mode == .wechat ? palette.primary : palette.surface)
                                .foregroundStyle(session.mode == .wechat ? palette.onPrimary : palette.text)
                                .clipShape(Capsule())
                                .buttonStyle(.plain)
                            }
                        }
                        let qrUiImage = Self.renderQrImage(base64: session.qrImageBase64, qrUrl: session.qrUrl)
                        ZStack {
                            RoundedRectangle(cornerRadius: 14)
                                .fill(Color.white)
                                .frame(width: 224, height: 224)
                            if session.status == .loading {
                                ProgressView()
                            } else if let qrUiImage {
                                Image(uiImage: qrUiImage)
                                    .interpolation(.none)
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 204, height: 204)
                            } else {
                                Image(systemName: "qrcode")
                                    .font(.system(size: 64))
                                    .foregroundStyle(.gray)
                            }
                        }
                        .shadow(color: .black.opacity(0.08), radius: 8, y: 2)

                        Text(qrStatusText(for: session))
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(session.status == .scannedConfirm ? palette.primary : palette.text)
                            .multilineTextAlignment(.center)

                        Text(strings.qrSinglePhoneTip)
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 16)

                        if let qrUiImage {
                            Button {
                                saveQrAndOpenOfficialApp(image: qrUiImage, platform: session.platform)
                            } label: {
                                Label("\(strings.qrSaveAndOpenApp) \(strings.shortLabel(for: session.platform))", systemImage: "arrow.up.forward.app")
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 11)
                                    .background(palette.primary)
                                    .foregroundStyle(palette.onPrimary)
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }

                        HStack(spacing: 12) {
                            Button {
                                store.startQrLogin(platform: session.platform, mode: session.mode)
                            } label: {
                                Label(strings.qrRefresh, systemImage: "arrow.clockwise")
                                    .font(.subheadline.weight(.medium))
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                    .foregroundStyle(palette.text)
                            }
                            .buttonStyle(.plain)

                            Button {
                                let p = session.platform
                                store.cancelQrLogin()
                                let acc = store.onlineAccounts[p]
                                credNickname = acc?.nickname ?? ""
                                credCookie = ""
                                credApiUrl = acc?.customApiBaseUrl ?? ""
                                editingPlatform = p
                            } label: {
                                Text(strings.qrUseCookieFallback)
                                    .font(.subheadline.weight(.medium))
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 9)
                                    .overlay(Capsule().stroke(palette.outline, lineWidth: 1))
                                    .foregroundStyle(palette.text)
                            }
                            .buttonStyle(.plain)
                        }

                        Spacer()
                    }
                    .padding(24)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(palette.background.ignoresSafeArea())
                    .navigationTitle("\(strings.label(for: session.platform))\(strings.qrLoginTitleSuffix)")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button(strings.cancel) { store.cancelQrLogin() }
                        }
                    }
                }
            }
        }
    }

    private func saveQrAndOpenOfficialApp(image: UIImage, platform: OnlinePlatform) {
        UIImageWriteToSavedPhotosAlbum(image, nil, nil, nil)
        let candidateSchemes: [String]
        switch platform {
        case .netease:
            candidateSchemes = ["orpheus://"]
        case .qq:
            candidateSchemes = ["mqqapi://qrcode/scan_qrcode?version=1&src_type=app", "mqq://"]
        case .kugou:
            candidateSchemes = ["kugouURL://"]
        }
        for raw in candidateSchemes {
            if let url = URL(string: raw), UIApplication.shared.canOpenURL(url) {
                store.statusMessage = strings.qrSavedToGallery
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
                return
            }
        }
        store.statusMessage = strings.qrSavedAppNotFound
    }

    private func qrStatusText(for session: QrLoginSession) -> String {
        switch session.status {
        case .loading: return strings.qrLoading
        case .waitingScan:
            if session.mode == .wechat { return strings.qrWaitScanWechat }
            switch session.platform {
            case .netease: return strings.qrWaitScanNetease
            case .qq: return strings.qrWaitScanQq
            case .kugou: return strings.qrWaitScanKugou
            }
        case .scannedConfirm:
            return session.nickname.isEmpty ? strings.qrScannedConfirm : "\(session.nickname) · \(strings.qrScannedConfirm)"
        case .expired: return strings.qrExpiredHint
        case .error: return strings.qrErrorHint
        case .confirmed: return strings.connectedBadge
        }
    }

    private static func renderQrImage(base64: String, qrUrl: String) -> UIImage? {
        if !base64.isEmpty {
            let clean: String
            if let r = base64.range(of: "base64,") {
                clean = String(base64[r.upperBound...])
            } else {
                clean = base64
            }
            if let data = Data(base64Encoded: clean.trimmingCharacters(in: .whitespacesAndNewlines)),
               let img = UIImage(data: data) {
                return img
            }
        }
        guard !qrUrl.isEmpty else { return nil }
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(qrUrl.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage else { return nil }
        let scaled = output.transformed(by: CGAffineTransform(scaleX: 10, y: 10))
        let context = CIContext()
        guard let cg = context.createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
