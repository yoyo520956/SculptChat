import Foundation

/// 通用大模型客户端：OpenAI 兼容（含 DeepSeek/Qwen/Kimi/本地 Ollama 等）与 Anthropic
struct LLMClient {

    struct Message {
        var role: String     // system / user / assistant
        var content: String
    }

    enum ClientError: LocalizedError {
        case badURL
        case http(Int, String)
        case empty

        var errorDescription: String? {
            switch self {
            case .badURL: return "接口地址无效，请在设置里检查 Base URL"
            case .http(let code, let body):
                return "请求失败 HTTP \(code)：\(body.prefix(300))"
            case .empty: return "模型没有返回内容"
            }
        }
    }

    let settings: AppSettings

    private func endpoint(_ path: String) -> URL? {
        var base = settings.baseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        if base.hasSuffix("/") { base.removeLast() }
        return URL(string: base + path)
    }

    /// 流式对话，逐段回调文本
    func stream(messages: [Message],
                onDelta: @escaping (String) -> Void) async throws -> String {

        if settings.protocolType == "anthropic" {
            return try await streamAnthropic(messages: messages, onDelta: onDelta)
        }
        return try await streamOpenAI(messages: messages, onDelta: onDelta)
    }

    // MARK: - OpenAI 兼容

    private func streamOpenAI(messages: [Message],
                              onDelta: @escaping (String) -> Void) async throws -> String {
        guard let url = endpoint("/chat/completions") else { throw ClientError.badURL }

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.timeoutInterval = 180
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        if !settings.apiKey.isEmpty {
            req.setValue("Bearer \(settings.apiKey)", forHTTPHeaderField: "Authorization")
        }

        let body: [String: Any] = [
            "model": settings.model,
            "messages": messages.map { ["role": $0.role, "content": $0.content] },
            "temperature": settings.temperature,
            "max_tokens": settings.maxTokens,
            "stream": true
        ]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)

        let (bytes, response) = try await URLSession.shared.bytes(for: req)
        if let http = response as? HTTPURLResponse, http.statusCode >= 400 {
            var text = ""
            for try await line in bytes.lines { text += line }
            throw ClientError.http(http.statusCode, text)
        }

        var full = ""
        for try await line in bytes.lines {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            guard trimmed.hasPrefix("data:") else { continue }
            let payload = trimmed.dropFirst(5).trimmingCharacters(in: .whitespaces)
            if payload == "[DONE]" { break }
            guard let data = payload.data(using: .utf8),
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let choices = obj["choices"] as? [[String: Any]],
                  let delta = choices.first?["delta"] as? [String: Any],
                  let content = delta["content"] as? String else { continue }
            full += content
            onDelta(content)
        }
        if full.isEmpty { throw ClientError.empty }
        return full
    }

    // MARK: - Anthropic

    private func streamAnthropic(messages: [Message],
                                 onDelta: @escaping (String) -> Void) async throws -> String {
        guard let url = endpoint("/messages") else { throw ClientError.badURL }

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.timeoutInterval = 180
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        req.setValue(settings.apiKey, forHTTPHeaderField: "x-api-key")
        req.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")

        let system = messages.filter { $0.role == "system" }.map { $0.content }.joined(separator: "\n")
        let dialog = messages.filter { $0.role != "system" }
            .map { ["role": $0.role, "content": $0.content] }

        let body: [String: Any] = [
            "model": settings.model,
            "max_tokens": settings.maxTokens,
            "temperature": settings.temperature,
            "system": system,
            "messages": dialog,
            "stream": true
        ]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)

        let (bytes, response) = try await URLSession.shared.bytes(for: req)
        if let http = response as? HTTPURLResponse, http.statusCode >= 400 {
            var text = ""
            for try await line in bytes.lines { text += line }
            throw ClientError.http(http.statusCode, text)
        }

        var full = ""
        for try await line in bytes.lines {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            guard trimmed.hasPrefix("data:") else { continue }
            let payload = trimmed.dropFirst(5).trimmingCharacters(in: .whitespaces)
            guard let data = payload.data(using: .utf8),
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { continue }
            if let type = obj["type"] as? String, type == "content_block_delta",
               let delta = obj["delta"] as? [String: Any],
               let text = delta["text"] as? String {
                full += text
                onDelta(text)
            }
        }
        if full.isEmpty { throw ClientError.empty }
        return full
    }
}
