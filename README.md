# 言塑 SculptChat

开源、免费、无广告、全中文的 iPhone 本地 3D 人物建模 App。
用一句自然语言让**你自己配置的大模型**在本机把游戏角色捏出来。

## 它怎么工作

1. 你在「API 设置」里填 Base URL / API Key / 模型名（任意 OpenAI 兼容服务：DeepSeek、通义、Kimi、深度求索、Ollama 本地模型等，也支持 Anthropic 协议）。
2. 你说「做个尖耳朵精灵女战士，长辫子，皮甲配短剑」。
3. 大模型返回一段建模脚本（JS DSL：`M.human(...)` / `M.cloth(...)` / `M.prop(...)`）。
4. **JavaScriptCore 在 iPhone 本地执行脚本**，生成真实网格（当前默认角色：46 个部件 / 10774 顶点 / 20464 三角面）。
5. SceneKit 实时预览，可旋转缩放；不满意继续说，模型重写脚本。

> 除大模型 API 调用外，建模、渲染、导出全部在本机完成，不经过任何第三方服务器。

## 功能

- 自定义 API：OpenAI 兼容 / Anthropic 双协议，7 个服务商一键填入
- 自然语言建模：人体比例、五官（眼白/虹膜/瞳孔/眼睑/眉/鼻/唇/耳/尖耳）、发型（长/短/波波/马尾/辫子/秃，**分缕细管 100+ 束**）、服装（衬衫/护甲/长袍/连衣裙/裤子/靴子/**披风/腰带/胸甲**）、装备（**右手握剑 / 法杖+宝珠**）
- 本地网格内核：球 / 胶囊 / 圆柱 / 圆环 / 车削 / 挤出 / 盒 + 变换 + 镜像 + 合并 + 法线 + 顶点焊接 + **Loop 细分平滑（M.subdivide / M.smoothAll）**
- 导出：**GLB**（Unity / Unreal / Blender）、**OBJ**、**STL**（3D 打印）、**USDZ**（iOS / AR），另有角色 PNG 截图
- 全中文界面、深色 UI

## 安装（未签名 IPA）

GitHub Releases / Actions 产物里的 `SculptChat-unsigned.ipa` 未签名，需要用你自己的证书签名：
- 越狱设备：直接装
- 普通设备：用 AltStore / SideStore / TrollStore / 自签工具签名后安装

## 自己编译

```bash
brew install xcodegen
xcodegen generate
open SculptChat.xcodeproj
```

CI：推 main 自动用 macOS runner 出未签名 IPA。

## 目录

```
SculptChat/Resources/   建模内核（JS，可在 node 里直接测）
SculptChat/*.swift      SwiftUI 界面 / JavaScriptCore 桥 / SceneKit / 导出器
test_modeler.js         本地测试：生成角色并导出 OBJ
render2d.py             深度排序渲染预览图（验证形体用）
```

## 许可

MIT
