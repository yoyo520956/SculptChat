import SwiftUI
import SceneKit

struct ContentView: View {

    @State private var store = ChatStore()
    @State private var input: String = ""
    @State private var showSettings = false
    @State private var showExport = false
    @State private var exportedURL: URL?

    private let quickPrompts = [
        "做个精灵女战士，尖耳朵，长辫子，皮甲配短剑",
        "做个穿黑色风衣的男法师，银发，手持法杖",
        "做个赛博朋克风格的短发女机械师，戴护目镜",
        "把她的头发换成金色，加一件披风"
    ]

    var body: some View {
        VStack(spacing: 0) {
            header

            // 3D 预览
            ZStack(alignment: .topLeading) {
                ScenePreview(parts: store.model.parts)
                if store.model.parts.isEmpty {
                    VStack(spacing: 8) {
                        Image(systemName: "cube.transparent")
                            .font(.system(size: 42, weight: .light))
                        Text("说一句想要的角色，我在本机给你捏出来")
                            .font(.footnote)
                    }
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }

                Text(store.model.summary)
                    .font(.caption2)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(.ultraThinMaterial, in: Capsule())
                    .padding(8)
            }
            .frame(maxHeight: .infinity)

            // 聊天记录
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        ForEach(store.messages) { msg in
                            bubble(msg).id(msg.id)
                        }
                        if let err = store.errorText {
                            Text(err)
                                .font(.caption)
                                .foregroundStyle(.red)
                                .padding(8)
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                }
                .frame(height: 190)
                .background(Color(.secondarySystemBackground))
                .onChange(of: store.messages.count) { _, _ in
                    if let last = store.messages.last {
                        withAnimation { proxy.scrollTo(last.id, anchor: .bottom) }
                    }
                }
            }

            quickChips
            inputBar
        }
        .background(Color(.systemBackground))
        .sheet(isPresented: $showSettings) {
            SettingsView(settings: $store.settings)
        }
        .sheet(isPresented: $showExport) {
            exportSheet
        }
    }

    // MARK: - 头部

    private var header: some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 1) {
                Text("言塑")
                    .font(.headline)
                Text("自然语言 · 本地建模")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
            }
            Spacer()

            Button {
                showExport = true
            } label: {
                Label("导出", systemImage: "square.and.arrow.up")
                    .labelStyle(.titleAndIcon)
                    .font(.footnote)
            }
            .disabled(store.model.parts.isEmpty)

            Button {
                showSettings = true
            } label: {
                Image(systemName: "gearshape.fill")
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color(.secondarySystemBackground))
    }

    // MARK: - 气泡

    @ViewBuilder
    private func bubble(_ msg: ChatMessage) -> some View {
        HStack {
            if msg.role == .user { Spacer(minLength: 40) }
            VStack(alignment: .leading, spacing: 4) {
                if msg.text.isEmpty && msg.isStreaming {
                    Text("正在建模…")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                } else {
                    Text(msg.text.isEmpty ? " " : msg.text)
                        .font(.footnote)
                        .textSelection(.enabled)
                }
                if let script = msg.script {
                    Text("已生成本地建模脚本 \(script.count) 字符")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
                if let err = msg.error {
                    Text(err)
                        .font(.caption2)
                        .foregroundStyle(.red)
                }
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
            .background(
                msg.role == .user
                ? AnyShapeStyle(Color.accentColor.opacity(0.85))
                : AnyShapeStyle(Color(.tertiarySystemBackground)),
                in: RoundedRectangle(cornerRadius: 12)
            )
            .foregroundStyle(msg.role == .user ? Color.white : Color.primary)
            if msg.role != .user { Spacer(minLength: 40) }
        }
    }

    // MARK: - 快捷提示

    private var quickChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(quickPrompts, id: \.self) { p in
                    Button {
                        input = p
                    } label: {
                        Text(p)
                            .font(.caption2)
                            .lineLimit(1)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(Color(.tertiarySystemBackground), in: Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
        }
    }

    // MARK: - 输入

    private var inputBar: some View {
        HStack(spacing: 8) {
            TextField("描述你想要的角色…", text: $input, axis: .vertical)
                .lineLimit(1...4)
                .textFieldStyle(.plain)
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(Color(.tertiarySystemBackground), in: RoundedRectangle(cornerRadius: 10))

            Button {
                let text = input
                input = ""
                Task { await store.send(text) }
            } label: {
                Image(systemName: store.isBusy ? "hourglass" : "arrow.up.circle.fill")
                    .font(.system(size: 28))
            }
            .disabled(store.isBusy || input.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .padding(.horizontal, 12)
        .padding(.bottom, 8)
    }

    // MARK: - 导出面板

    private var exportSheet: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(ExportKind.allCases) { kind in
                        Button {
                            if let url = store.exportURL(kind: kind) {
                                exportedURL = url
                            }
                        } label: {
                            HStack {
                                Text(kind.title)
                                Spacer()
                                Image(systemName: "arrow.down.doc")
                            }
                        }
                    }
                    Button {
                        if let url = store.snapshotURL() { exportedURL = url }
                    } label: {
                        HStack {
                            Text("角色截图 PNG")
                            Spacer()
                            Image(systemName: "photo")
                        }
                    }
                } footer: {
                    Text("GLB 适合 Unity / Unreal / Blender；OBJ 通用；STL 适合 3D 打印；USDZ 适合 iOS 与 AR。")
                }

                if let url = exportedURL {
                    Section("已导出") {
                        ShareLink(item: url) {
                            Label(url.lastPathComponent, systemImage: "doc")
                        }
                    }
                }
            }
            .navigationTitle("导出模型")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("完成") { showExport = false }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}

#Preview {
    ContentView()
}
