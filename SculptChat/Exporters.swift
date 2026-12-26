import Foundation
import SceneKit
import UIKit

/// 导出：OBJ / STL / GLB / USDZ
enum Exporters {

    // MARK: - OBJ

    static func obj(parts: [MeshPart]) -> Data {
        var s = "# 言塑 SculptChat export\n"
        var offset = 1
        for p in parts {
            s += "o \(sanitize(p.name))\n"
            for v in p.positions {
                s += "v \(f(v[0])) \(f(v[1])) \(f(v[2]))\n"
            }
            for n in p.normals {
                s += "vn \(f(n[0])) \(f(n[1])) \(f(n[2]))\n"
            }
            for f3 in p.indices {
                let a = f3[0] + offset, b = f3[1] + offset, c = f3[2] + offset
                s += "f \(a)//\(a) \(b)//\(b) \(c)//\(c)\n"
            }
            offset += p.positions.count
        }
        return Data(s.utf8)
    }

    // MARK: - STL（ASCII）

    static func stl(parts: [MeshPart]) -> Data {
        var s = "solid sculptchat\n"
        for p in parts {
            for f3 in p.indices {
                let a = p.positions[f3[0]]
                let b = p.positions[f3[1]]
                let c = p.positions[f3[2]]
                let n = normal(a, b, c)
                s += "  facet normal \(f(n[0])) \(f(n[1])) \(f(n[2]))\n"
                s += "    outer loop\n"
                s += "      vertex \(f(a[0])) \(f(a[1])) \(f(a[2]))\n"
                s += "      vertex \(f(b[0])) \(f(b[1])) \(f(b[2]))\n"
                s += "      vertex \(f(c[0])) \(f(c[1])) \(f(c[2]))\n"
                s += "    endloop\n"
                s += "  endfacet\n"
            }
        }
        s += "endsolid sculptchat\n"
        return Data(s.utf8)
    }

    // MARK: - GLB（glTF 2.0 二进制）

    static func glb(parts: [MeshPart]) -> Data? {
        var bin = Data()
        var accessors: [[String: Any]] = []
        var bufferViews: [[String: Any]] = []
        var meshes: [[String: Any]] = []
        var nodes: [[String: Any]] = []
        var materials: [[String: Any]] = []

        func pad4(_ d: inout Data) {
            while d.count % 4 != 0 { d.append(0) }
        }

        for p in parts {
            guard !p.positions.isEmpty, !p.indices.isEmpty else { continue }

            // 顶点
            var posData = Data()
            for v in p.positions {
                var x = Float(v[0]), y = Float(v[1]), z = Float(v[2])
                withUnsafeBytes(of: &x) { posData.append(contentsOf: $0) }
                withUnsafeBytes(of: &y) { posData.append(contentsOf: $0) }
                withUnsafeBytes(of: &z) { posData.append(contentsOf: $0) }
            }
            pad4(&posData)
            let posOffset = bin.count
            bin.append(posData)
            let posViewIndex = bufferViews.count
            bufferViews.append([
                "buffer": 0, "byteOffset": posOffset,
                "byteLength": posData.count, "target": 34962
            ])
            let posAccessor = accessors.count
            accessors.append([
                "bufferView": posViewIndex, "componentType": 5126,
                "count": p.positions.count, "type": "VEC3",
                "min": [minAxis(p.positions, 0), minAxis(p.positions, 1), minAxis(p.positions, 2)],
                "max": [maxAxis(p.positions, 0), maxAxis(p.positions, 1), maxAxis(p.positions, 2)]
            ])

            // 法线
            var nrmData = Data()
            for n in p.normals {
                var x = Float(n[0]), y = Float(n[1]), z = Float(n[2])
                withUnsafeBytes(of: &x) { nrmData.append(contentsOf: $0) }
                withUnsafeBytes(of: &y) { nrmData.append(contentsOf: $0) }
                withUnsafeBytes(of: &z) { nrmData.append(contentsOf: $0) }
            }
            pad4(&nrmData)
            let nrmOffset = bin.count
            bin.append(nrmData)
            let nrmViewIndex = bufferViews.count
            bufferViews.append([
                "buffer": 0, "byteOffset": nrmOffset,
                "byteLength": nrmData.count, "target": 34962
            ])
            let nrmAccessor = accessors.count
            accessors.append([
                "bufferView": nrmViewIndex, "componentType": 5126,
                "count": p.normals.count, "type": "VEC3"
            ])

            // 索引
            var idxData = Data()
            for f3 in p.indices {
                for i in f3 {
                    var v = UInt32(i)
                    withUnsafeBytes(of: &v) { idxData.append(contentsOf: $0) }
                }
            }
            pad4(&idxData)
            let idxOffset = bin.count
            bin.append(idxData)
            let idxViewIndex = bufferViews.count
            bufferViews.append([
                "buffer": 0, "byteOffset": idxOffset,
                "byteLength": idxData.count, "target": 34963
            ])
            let idxAccessor = accessors.count
            accessors.append([
                "bufferView": idxViewIndex, "componentType": 5125,
                "count": p.indices.count * 3, "type": "SCALAR"
            ])

            // 材质
            let rgb = hexToRGB(p.color)
            materials.append([
                "name": p.name,
                "pbrMetallicRoughness": [
                    "baseColorFactor": [rgb.0, rgb.1, rgb.2, p.opacity],
                    "metallicFactor": p.metalness,
                    "roughnessFactor": p.roughness
                ]
            ])
            let matIndex = materials.count - 1

            meshes.append([
                "name": p.name,
                "primitives": [[
                    "attributes": ["POSITION": posAccessor, "NORMAL": nrmAccessor],
                    "indices": idxAccessor,
                    "material": matIndex,
                    "mode": 4
                ]]
            ])
            nodes.append([
                "name": p.name,
                "mesh": meshes.count - 1
            ])
        }

        if meshes.isEmpty { return nil }

        // 修正 posView 缺 buffer 键
        for i in 0..<bufferViews.count {
            if bufferViews[i]["buffer"] == nil { bufferViews[i]["buffer"] = 0 }
        }

        let gltf: [String: Any] = [
            "asset": ["version": "2.0", "generator": "SculptChat"],
            "scene": 0,
            "scenes": [["nodes": Array(0..<nodes.count)]],
            "nodes": nodes,
            "meshes": meshes,
            "materials": materials,
            "accessors": accessors,
            "bufferViews": bufferViews,
            "buffers": [["byteLength": bin.count]]
        ]

        guard let jsonData = try? JSONSerialization.data(withJSONObject: gltf, options: []) else {
            return nil
        }
        var jsonChunk = jsonData
        while jsonChunk.count % 4 != 0 { jsonChunk.append(0x20) }   // 空格补齐
        var binChunk = bin
        while binChunk.count % 4 != 0 { binChunk.append(0) }

        let total = 12 + 8 + jsonChunk.count + 8 + binChunk.count
        var out = Data()
        out.append(contentsOf: [0x67, 0x6C, 0x54, 0x46])            // "glTF"
        out.append(uint32: 2)
        out.append(uint32: UInt32(total))
        out.append(uint32: UInt32(jsonChunk.count))
        out.append(contentsOf: [0x4A, 0x53, 0x4F, 0x4E])            // "JSON"
        out.append(jsonChunk)
        out.append(uint32: UInt32(binChunk.count))
        out.append(contentsOf: [0x42, 0x49, 0x4E, 0x00])            // "BIN\0"
        out.append(binChunk)
        return out
    }

    // MARK: - USDZ（走 SceneKit）

    static func usdz(parts: [MeshPart], to url: URL) throws {
        let scene = SCNScene()
        for p in parts {
            guard let node = ScenePreview.node(for: p) else { continue }
            scene.rootNode.addChildNode(node)
        }
        try scene.write(to: url, options: nil, delegate: nil, progressHandler: nil)
    }

    // MARK: - 工具

    private static func f(_ v: Double) -> String {
        String(format: "%.6f", v)
    }

    private static func sanitize(_ s: String) -> String {
        s.replacingOccurrences(of: " ", with: "_")
    }

    private static func normal(_ a: [Double], _ b: [Double], _ c: [Double]) -> [Double] {
        let u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
        let v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
        let n = [u[1] * v[2] - u[2] * v[1],
                 u[2] * v[0] - u[0] * v[2],
                 u[0] * v[1] - u[1] * v[0]]
        let len = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2])
        if len < 1e-12 { return [0, 1, 0] }
        return [n[0] / len, n[1] / len, n[2] / len]
    }

    private static func minAxis(_ v: [[Double]], _ i: Int) -> Double {
        v.reduce(Double.greatestFiniteMagnitude) { min($0, $1[i]) }
    }

    private static func maxAxis(_ v: [[Double]], _ i: Int) -> Double {
        v.reduce(-Double.greatestFiniteMagnitude) { max($0, $1[i]) }
    }

    private static func hexToRGB(_ hex: String) -> (Double, Double, Double) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        return (Double((v >> 16) & 0xFF) / 255.0,
                Double((v >> 8) & 0xFF) / 255.0,
                Double(v & 0xFF) / 255.0)
    }
}

extension Data {
    mutating func append(uint32 value: UInt32) {
        var v = value.littleEndian
        let bytes = Swift.withUnsafeBytes(of: &v) { Array($0) }
        append(contentsOf: bytes)
    }
}
