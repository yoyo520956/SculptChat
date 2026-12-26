import Foundation
import JavaScriptCore

/// 建模内核：加载 4 个 JS 文件，执行 LLM 生成的建模脚本，取回网格。
final class ModelerEngine {

    private let context: JSContext
    private let jsSource: String

    init() {
        context = JSContext() ?? JSContext()
        context.exceptionHandler = { _, value in
            NSLog("[Modeler] JS exception: \(value?.toString() ?? "nil")")
        }
        var parts: [String] = []
        for name in ["modeler", "modeler_prims", "modeler_hair", "modeler_char", "modeler_api"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "js"),
               let src = try? String(contentsOf: url, encoding: .utf8) {
                parts.append(src)
            }
        }
        self.jsSource = parts.joined(separator: "\n;\n")

        // 预置 console.log 以便调试
        let consoleLog: @convention(block) (String) -> Void = { s in
            NSLog("[Modeler] \(s)")
        }
        context.setObject(consoleLog, forKeyedSubscript: "__log" as NSString)
        context.evaluateScript("var console = { log: function(s){ __log(String(s)); } };")
        context.evaluateScript(jsSource)
    }

    struct Result {
        var parts: [MeshPart]
        var log: String
    }

    enum ModelerError: LocalizedError {
        case syntax(String)
        case runtime(String)
        case emptyOutput

        var errorDescription: String? {
            switch self {
            case .syntax(let s): return "建模脚本语法错误：\(s)"
            case .runtime(let s): return "建模执行失败：\(s)"
            case .emptyOutput: return "脚本没有产出任何网格（确认调用了 M.human(...) / M.xxx 并 finish）"
            }
        }
    }

    /// 执行脚本，返回网格。
    func run(script: String) throws -> Result {
        // 重置场景
        context.evaluateScript("M.reset();")
        context.exception = nil

        context.evaluateScript(script)

        if let ex = context.exception {
            let msg = ex.toString() ?? "未知错误"
            throw ModelerError.runtime(msg)
        }

        // 取回 JSON
        guard let json = context.evaluateScript("JSON.stringify(M.__parts())")?.toString(),
              let data = json.data(using: .utf8) else {
            throw ModelerError.emptyOutput
        }
        let parts = (try? JSONDecoder().decode([MeshPart].self, from: data)) ?? []
        if parts.isEmpty { throw ModelerError.emptyOutput }
        return Result(parts: parts, log: "部件 \(parts.count)")
    }

    /// 取出脚本里第一段 ```js ... ``` 代码块
    static func extractScript(from text: String) -> String? {
        let pattern = "```(?:js|javascript)?\\s*([\\s\\S]*?)```"
        guard let regex = try? NSRegularExpression(pattern: pattern, options: []) else { return nil }
        let ns = text as NSString
        let matches = regex.matches(in: text, options: [], range: NSRange(location: 0, length: ns.length))
        for m in matches.reversed() {
            let s = ns.substring(with: m.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
            if s.contains("M.") { return s }
        }
        return nil
    }
}
