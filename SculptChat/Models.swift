import Foundation
import SwiftUI

// MARK: - 网格部件

struct MeshPart: Codable {
    var name: String
    var color: String
    var opacity: Double
    var metalness: Double
    var roughness: Double
    var positions: [[Double]]
    var normals: [[Double]]
    var indices: [[Int]]

    var triangleCount: Int { indices.count }
}

// MARK: - 模型文档

struct CharModel {
    var parts: [MeshPart]
    var script: String
    var summary: String

    static let empty = CharModel(parts: [], script: "", summary: "还没有模型，跟助手说一句就开始建")

    var vertexCount: Int { parts.reduce(0) { $0 + $1.positions.count } }
    var triangleCount: Int { parts.reduce(0) { $0 + $1.indices.count } }
}

// MARK: - 聊天

struct ChatMessage: Identifiable, Equatable {
    enum Role: String {
        case user, assistant, system
    }
    var id = UUID()
    var role: Role
    var text: String
    var script: String? = nil
    var error: String? = nil
    var isStreaming: Bool = false
}

// MARK: - 设置

struct AppSettings: Codable, Equatable {
    var baseURL: String = "https://api.openai.com/v1"
    var apiKey: String = ""
    var model: String = "gpt-4o"
    var temperature: Double = 0.7
    var maxTokens: Int = 4000
    var protocolType: String = "openai"   // openai | anthropic

    static let key = "sculptchat.settings.v1"

    static func load() -> AppSettings {
        guard let data = UserDefaults.standard.data(forKey: key),
              let s = try? JSONDecoder().decode(AppSettings.self, from: data) else {
            return AppSettings()
        }
        return s
    }

    func save() {
        if let data = try? JSONEncoder().encode(self) {
            UserDefaults.standard.set(data, forKey: AppSettings.key)
        }
    }

    var isConfigured: Bool {
        !apiKey.trimmingCharacters(in: .whitespaces).isEmpty
            && !baseURL.trimmingCharacters(in: .whitespaces).isEmpty
            && !model.trimmingCharacters(in: .whitespaces).isEmpty
    }
}

// MARK: - 颜色工具

extension Color {
    init(hexString: String) {
        var s = hexString.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        if s.count == 3 {
            s = s.map { "\($0)\($0)" }.joined()
        }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        let r = Double((v >> 16) & 0xFF) / 255.0
        let g = Double((v >> 8) & 0xFF) / 255.0
        let b = Double(v & 0xFF) / 255.0
        self = Color(red: r, green: g, blue: b)
    }
}
