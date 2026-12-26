import Foundation
import SwiftUI
import Observation

@Observable
final class ChatStore {

    var messages: [ChatMessage] = []
    var model: CharModel = .empty
    var settings: AppSettings
    var isBusy: Bool = false
    var errorText: String?

    private let engine: ModelerEngine

    init() {
        self.settings = AppSettings.load()
        self.engine = ModelerEngine()
        self.messages = [
            ChatMessage(role: .assistant, text: Prompts.greeting)
        ]
    }

    // MARK: - 发送

    func send(_ text: String) async {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !isBusy else { return }

        guard settings.isConfigured else {
            errorText = "先在「API 设置」里填好接口地址、Key 和模型名"
            return
        }

        messages.append(ChatMessage(role: .user, text: trimmed))
        let placeholderID = UUID()
        messages.append(ChatMessage(id: placeholderID, role: .assistant, text: "", isStreaming: true))
        isBusy = true
        errorText = nil

        let client = LLMClient(settings: settings)
        var history: [LLMClient.Message] = [.init(role: "system", content: Prompts.system)]

        for m in messages.suffix(8) where !m.text.isEmpty && m.id != placeholderID {
            history.append(.init(role: m.role.rawValue, content: m.text))
        }

        do {
            let full = try await client.stream(messages: history) { delta in
                DispatchQueue.main.async {
                    if let i = self.messages.firstIndex(where: { $0.id == placeholderID }) {
                        self.messages[i].text += delta
                    }
                }
            }

            var script: String? = nil
            if let i = messages.firstIndex(where: { $0.id == placeholderID }) {
                messages[i].text = full
                messages[i].isStreaming = false
                script = ModelerEngine.extractScript(from: full)
                messages[i].script = script
            }

            if let s = script {
                apply(script: s)
            }
        } catch {
            if let i = messages.firstIndex(where: { $0.id == placeholderID }) {
                messages[i].isStreaming = false
                messages[i].error = error.localizedDescription
            }
            errorText = error.localizedDescription
        }

        isBusy = false
    }

    // MARK: - 执行脚本

    func apply(script: String) {
        do {
            let result = try engine.run(script: script)
            let verts = result.parts.reduce(0) { $0 + $1.positions.count }
            let tris = result.parts.reduce(0) { $0 + $1.triangleCount }
            let summary = "\(result.parts.count) 个部件 · \(verts) 顶点 · \(tris) 三角面"
            model = CharModel(parts: result.parts, script: script, summary: summary)
            errorText = nil
        } catch {
            errorText = error.localizedDescription
        }
    }

    // MARK: - 重置

    func clearChat() {
        messages = [ChatMessage(role: .assistant, text: Prompts.greeting)]
        model = .empty
        errorText = nil
    }

    // MARK: - 导出

    func exportURL(kind: ExportKind) -> URL? {
        guard !model.parts.isEmpty else { return nil }
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let url = dir.appendingPathComponent("言塑角色.\(kind.ext)")
        do {
            switch kind {
            case .obj:
                try Exporters.obj(parts: model.parts).write(to: url)
            case .stl:
                try Exporters.stl(parts: model.parts).write(to: url)
            case .glb:
                guard let data = Exporters.glb(parts: model.parts) else { return nil }
                try data.write(to: url)
            case .usdz:
                try? FileManager.default.removeItem(at: url)
                try Exporters.usdz(parts: model.parts, to: url)
            }
            return url
        } catch {
            errorText = "导出失败：\(error.localizedDescription)"
            return nil
        }
    }
    /// 离屏渲染 PNG 截图
    func snapshotURL() -> URL? {
        guard !model.parts.isEmpty else { return nil }
        guard let image = Snapshot.render(parts: model.parts),
              let data = image.pngData() else { return nil }
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let url = dir.appendingPathComponent("言塑角色.png")
        do {
            try data.write(to: url)
            return url
        } catch {
            errorText = "截图失败：\(error.localizedDescription)"
            return nil
        }
    }
}

enum ExportKind: String, CaseIterable, Identifiable {
    case glb, obj, stl, usdz
    var id: String { rawValue }
    var ext: String { rawValue }
    var title: String { rawValue.uppercased() }
}
