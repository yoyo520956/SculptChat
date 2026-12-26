import SwiftUI

struct SettingsView: View {
    @Binding var settings: AppSettings
    @Environment(\.dismiss) private var dismiss

    @State private var draft: AppSettings = AppSettings()
    @State private var testResult: String?
    @State private var testing = false

    private let presets: [(String, String, String)] = [
        ("OpenAI", "https://api.openai.com/v1", "gpt-4o"),
        ("DeepSeek", "https://api.deepseek.com/v1", "deepseek-chat"),
        ("通义千问", "https://dashscope.aliyuncs.com/compatible-mode/v1", "qwen-plus"),
        ("Kimi", "https://api.moonshot.cn/v1", "moonshot-v1-8k"),
        ("智谱 GLM", "https://open.bigmodel.cn/api/paas/v4", "glm-4-plus"),
        ("本地 Ollama", "http://127.0.0.1:11434/v1", "llama3.1"),
        ("Anthropic", "https://api.anthropic.com/v1", "claude-sonnet-4-5")
    ]

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("协议", selection: $draft.protocolType) {
                        Text("OpenAI 兼容").tag("openai")
                        Text("Anthropic").tag("anthropic")
                    }
                    .pickerStyle(.segmented)
                } footer: {
                    Text("绝大多数服务商（DeepSeek、通义、Kimi、Ollama 等）都选 OpenAI 兼容。")
                }

                Section("接口") {
                    TextField("Base URL", text: $draft.baseURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                    SecureField("API Key", text: $draft.apiKey)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    TextField("模型名", text: $draft.model)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }

                Section("快捷填入") {
                    ForEach(presets, id: \.0) { item in
                        Button {
                            draft.protocolType = item.0 == "Anthropic" ? "anthropic" : "openai"
                            draft.baseURL = item.1
                            draft.model = item.2
                        } label: {
                            HStack {
                                Text(item.0)
                                Spacer()
                                Text(item.2)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                }

                Section("参数") {
                    VStack(alignment: .leading) {
                        Text("温度 \(String(format: "%.2f", draft.temperature))")
                            .font(.caption)
                        Slider(value: $draft.temperature, in: 0...1.5, step: 0.05)
                    }
                    Stepper("最大输出 \(draft.maxTokens)", value: $draft.maxTokens, in: 1000...16000, step: 1000)
                }

                Section {
                    Button {
                        Task { await test() }
                    } label: {
                        HStack {
                            Text(testing ? "测试中…" : "测试连接")
                            Spacer()
                            if testing { ProgressView() }
                        }
                    }
                    if let r = testResult {
                        Text(r)
                            .font(.caption)
                            .foregroundStyle(r.hasPrefix("成功") ? .green : .red)
                    }
                }
            }
            .navigationTitle("API 设置")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("保存") {
                        settings = draft
                        settings.save()
                        dismiss()
                    }
                    .bold()
                }
            }
            .onAppear { draft = settings }
        }
    }

    private func test() async {
        testing = true
        testResult = nil
        let client = LLMClient(settings: draft)
        do {
            let reply = try await client.stream(
                messages: [.init(role: "user", content: "只回复：ok")]
            ) { _ in }
            testResult = "成功：" + reply.prefix(40)
        } catch {
            testResult = "失败：" + error.localizedDescription
        }
        testing = false
    }
}
