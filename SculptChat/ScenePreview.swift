import SwiftUI
import SceneKit

/// SceneKit 预览（可旋转缩放）
struct ScenePreview: UIViewRepresentable {

    var parts: [MeshPart]

    func makeUIView(context: Context) -> SCNView {
        let view = SCNView()
        view.scene = makeScene()
        view.backgroundColor = UIColor(red: 0.13, green: 0.15, blue: 0.17, alpha: 1)
        view.allowsCameraControl = true
        view.autoenablesDefaultLighting = false
        view.antialiasingMode = .multisampling4X
        view.isPlaying = true
        return view
    }

    func updateUIView(_ view: SCNView, context: Context) {
        view.scene = makeScene()
    }

    private func makeScene() -> SCNScene {
        let scene = SCNScene()

        // 环境光 + 主光 + 补光
        let ambient = SCNNode()
        ambient.light = SCNLight()
        ambient.light?.type = .ambient
        ambient.light?.intensity = 420
        ambient.light?.color = UIColor(white: 0.85, alpha: 1)
        scene.rootNode.addChildNode(ambient)

        let key = SCNNode()
        key.light = SCNLight()
        key.light?.type = .directional
        key.light?.intensity = 950
        key.light?.castsShadow = true
        key.light?.shadowRadius = 4
        key.light?.shadowSampleCount = 8
        key.eulerAngles = SCNVector3(-0.9, 0.7, 0)
        scene.rootNode.addChildNode(key)

        let rim = SCNNode()
        rim.light = SCNLight()
        rim.light?.type = .directional
        rim.light?.intensity = 480
        rim.eulerAngles = SCNVector3(-0.4, -2.4, 0)
        scene.rootNode.addChildNode(rim)

        // 地面
        let floor = SCNFloor()
        floor.reflectivity = 0.06
        let floorNode = SCNNode(geometry: floor)
        floorNode.geometry?.firstMaterial?.diffuse.contents = UIColor(white: 0.18, alpha: 1)
        scene.rootNode.addChildNode(floorNode)

        // 相机
        let camera = SCNCamera()
        camera.fieldOfView = 38
        camera.zNear = 0.01
        camera.zFar = 200
        let cameraNode = SCNNode()
        cameraNode.camera = camera
        cameraNode.position = SCNVector3(0, 1.15, 4.2)
        cameraNode.eulerAngles = SCNVector3(-0.06, 0, 0)
        scene.rootNode.addChildNode(cameraNode)

        // 模型
        let root = SCNNode()
        for part in parts {
            if let n = ScenePreview.node(for: part) {
                root.addChildNode(n)
            }
        }
        scene.rootNode.addChildNode(root)

        return scene
    }

    /// 单个部件转 SCNNode
    static func node(for part: MeshPart) -> SCNNode? {
        guard !part.positions.isEmpty, !part.indices.isEmpty else { return nil }

        var verts = [SCNVector3]()
        verts.reserveCapacity(part.positions.count)
        for p in part.positions {
            verts.append(SCNVector3(Float(p[0]), Float(p[1]), Float(p[2])))
        }

        var norms = [SCNVector3]()
        norms.reserveCapacity(part.normals.count)
        for n in part.normals {
            norms.append(SCNVector3(Float(n[0]), Float(n[1]), Float(n[2])))
        }

        var idx = [Int32]()
        idx.reserveCapacity(part.indices.count * 3)
        for f in part.indices {
            idx.append(Int32(f[0]))
            idx.append(Int32(f[1]))
            idx.append(Int32(f[2]))
        }

        let vertSource = SCNGeometrySource(vertices: verts)
        let normSource = SCNGeometrySource(normals: norms)
        let element = SCNGeometryElement(indices: idx, primitiveType: .triangles)
        let geo = SCNGeometry(sources: [vertSource, normSource], elements: [element])

        let mat = SCNMaterial()
        mat.lightingModel = .physicallyBased
        mat.diffuse.contents = UIColor(Color(hexString: part.color))
        mat.roughness.contents = NSNumber(value: part.roughness)
        mat.metalness.contents = NSNumber(value: part.metalness)
        mat.isDoubleSided = true
        if part.opacity < 0.999 {
            mat.transparency = part.opacity
            mat.blendMode = .alpha
        }
        geo.materials = [mat]

        let node = SCNNode(geometry: geo)
        node.name = part.name
        return node
    }
}
