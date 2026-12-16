import SwiftUI
import YorushikaCore

struct StoryView: View {
    @Environment(\.yorushikaPalette) private var palette
    @Bindable var store: YorushikaAppStore
    let onBack: () -> Void
    let onOpenRelease: (String) -> Void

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
                    Text("故事时间线")
                        .font(.system(.title3).weight(.bold))
                        .foregroundStyle(palette.text)
                    Spacer()
                    Button(store.skipStoryLock ? "已全部解锁" : "直接阅读") {
                        store.skipStoryLock.toggle()
                    }
                    .font(.caption.weight(.medium))
                    .foregroundStyle(palette.primary)
                }

                ForEach(StoryData.chapters) { chapter in
                    let unlocked = store.skipStoryLock || store.unlockedChapterIds.contains(chapter.id)
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(chapter.era)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.primary)
                            Spacer()
                            Text(unlocked ? "已解锁" : "播放对应专辑解锁")
                                .font(.caption2)
                                .foregroundStyle(unlocked ? palette.primary : palette.muted)
                        }
                        Text(chapter.title)
                            .font(.system(.headline).weight(.semibold))
                            .foregroundStyle(palette.text)
                        Text(chapter.subtitle)
                            .font(.caption)
                            .foregroundStyle(palette.muted)

                        if unlocked {
                            Text(chapter.summary)
                                .font(.subheadline)
                                .foregroundStyle(palette.text.opacity(0.84))
                            Text(chapter.letterExcerpt)
                                .font(.system(.subheadline, design: .serif))
                                .foregroundStyle(palette.primary)
                                .padding(10)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(palette.background)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                            Button("前往对应作品 →") {
                                onOpenRelease(chapter.releaseId)
                            }
                            .font(.caption.weight(.medium))
                            .foregroundStyle(palette.primary)
                        }
                    }
                    .padding(14)
                    .background(palette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
            }
            .padding(18)
        }
    }
}
