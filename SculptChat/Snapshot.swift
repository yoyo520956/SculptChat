import Foundation
import SceneKit
import UIKit
import Metal

/// 离屏渲染角色为 PNG（分享 / 存相册用）
enum Snapshot {

    static func render(parts: [MeshPart], size: CGSize = CGSize(width: 900, height: 1200)) -> UIImage? {
        let scene = SCNScene()

        let ambient = SCNNode()
        ambient.light = SCNLight()
        ambient.light?.type = .ambient
        ambient.light?.intensity = 500
        scene.rootNode.addChildNode(ambient)

        let key = SCNNode()
        key.light = SCNLight()
        key.light?.type = .directional
        key.light?.intensity = 1000
        key.eulerAngles = SCNVector3(-0.8, 0.6, 0)
        scene.rootNode.addChildNode(key)

        let rim = SCNNode()
        rim.light = SCNLight()
        rim.light?.type = .directional
        rim.light?.intensity = 520
        rim.eulerAngles = SCNVector3(-0.3, -2.2, 0)
        scene.rootNode.addChildNode(rim)

        var minY: Float = 0
        var maxY: Float = 1.8
        var maxX: Float = 0.3
        for part in parts {
            if let node = ScenePreview.node(for: part) {
                scene.rootNode.addChildNode(node)
            }
            for p in part.positions {
                let y = Float(p[1])
                if y > maxY { maxY = y }
                if y < minY { minY = y }
                let ax = Float(abs(p[0]))
                if ax > maxX { maxX = ax }
            }
        }

        let height = max(0.5, maxY - minY)
        let camera = SCNCamera()
        camera.fieldOfView = 34
        camera.zNear = 0.01
        camera.zFar = 200
        let camNode = SCNNode()
        camNode.camera = camera
        let dist = Float(height) * 1.85 + 1.0
        camNode.position = SCNVector3(0, (minY + maxY) / 2, dist)
        scene.rootNode.addChildNode(camNode)

        let renderer = SCNRenderer(device: MTLCreateSystemDefaultDevice(), options: nil)
        renderer.scene = scene
        renderer.pointOfView = camNode
        renderer.autoenablesDefaultLighting = false
        let image = renderer.snapshot(atTime: 0,
                                      with: size,
                                      antialiasingMode: .multisampling4X)
        return image
    }
}
