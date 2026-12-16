import SwiftUI
import YorushikaCore

struct OnlineView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void

    @State private var playlistIdInput = ""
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
                    Text("在线三平台")
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { showRoutingPanel.toggle() }
                    } label: {
                        Label("顺位与凭据", systemImage: "arrow.left.arrow.right")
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
                            Text(connected ? "\(platform.shortLabel) · 已连" : platform.shortLabel)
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

                if showRoutingPanel {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("多音源顺位与自动容灾切源")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(palette.text)
                        Text("当前顺位：\(store.sourcePriority.map(\.shortLabel).joined(separator: " → "))")
                            .font(.caption)
                            .foregroundStyle(palette.muted)
                        Toggle("严格按手动顺位优先", isOn: Binding(
                            get: { store.respectUserSourceOrder },
                            set: { store.setRespectUserSourceOrder($0) }
                        ))
                        .font(.caption)
                        .tint(palette.primary)

                        Divider().overlay(palette.outline.opacity(0.4))

                        ForEach(Array(store.sourcePriority.enumerated()), id: \.element) { idx, platform in
                            let acc = store.onlineAccounts[platform]
                            HStack {
                                Text("\(idx + 1). \(platform.label)")
                                    .font(.subheadline)
                                    .foregroundStyle(palette.text)
                                Spacer()
                                Text(acc?.connected == true ? (acc?.nickname.isEmpty == false ? acc!.nickname : "已连") : "游客")
                                    .font(.caption)
                                    .foregroundStyle(acc?.connected == true ? palette.primary : palette.muted)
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
                    TextField("在 \(store.onlineActivePlatform.shortLabel) 搜索歌曲", text: $store.onlineQuery)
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

                // Playlist import
                VStack(alignment: .leading, spacing: 8) {
                    Text("在线歌单导入")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(palette.text)
                    HStack(spacing: 8) {
                        TextField("输入\(store.onlineActivePlatform.shortLabel)歌单 ID", text: $playlistIdInput)
                            .padding(10)
                            .background(palette.background)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                        Button("加载") {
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
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("\(pl.name) (\(pl.platform.shortLabel))")
                                    .font(.subheadline.weight(.medium))
                                    .lineLimit(1)
                                Text("\(pl.tracks.count) 首曲目")
                                    .font(.caption)
                                    .foregroundStyle(palette.muted)
                            }
                            Spacer()
                            Button("导入本地") {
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

                // Search results
                if !store.onlineSearchResults.isEmpty {
                    Text("搜索结果 (\(store.onlineSearchResults.count))")
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)

                    ForEach(store.onlineSearchResults) { track in
                        Button {
                            Task { await store.playOnlineTrackWithFailover(track) }
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    HStack(spacing: 6) {
                                        Text(track.title)
                                            .font(.subheadline.weight(.medium))
                                            .foregroundStyle(palette.text.opacity(0.86))
                                            .lineLimit(1)
                                        if track.feeLimited {
                                            Text("受限·可切源")
                                                .font(.caption2)
                                                .foregroundStyle(palette.primary)
                                        }
                                    }
                                    Text("\(track.artist) · \(track.platform.shortLabel)" + (track.album.isEmpty ? "" : " · \(track.album)"))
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
            }
            .padding(18)
        }
        .sheet(item: $editingPlatform) { platform in
            NavigationStack {
                Form {
                    Section("通过 iOS Keychain 加密保存") {
                        TextField("账号备注（可选）", text: $credNickname)
                        SecureField("Cookie / Token", text: $credCookie)
                        TextField("自建 API 地址（可选）", text: $credApiUrl)
                    }
                    Section {
                        Button("加密保存") {
                            store.saveOnlineCredential(platform: platform, cookie: credCookie, nickname: credNickname, customApiBaseUrl: credApiUrl)
                            editingPlatform = nil
                        }
                        Button("清除凭据", role: .destructive) {
                            store.clearOnlineCredential(platform: platform)
                            editingPlatform = nil
                        }
                    }
                }
                .navigationTitle("\(platform.label) 凭据")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("取消") { editingPlatform = nil }
                    }
                }
            }
        }
    }
}
