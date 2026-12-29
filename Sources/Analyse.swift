import AppKit
import Vision
import CoreImage

/// Finds the cat in a photo using Apple's on-device Vision framework. Nothing leaves the Mac.
enum PhotoAnalyser {
    struct Failure: LocalizedError { let errorDescription: String? }

    static func analyse(data: Data) throws -> [String: Any] {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
              let raw = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,   // honours phone rotation
                kCGImageSourceThumbnailMaxPixelSize: 1600] as CFDictionary)
        else { throw Failure(errorDescription: "That file could not be opened as a photo.") }

        // Small photos are enlarged first: the pose model misses joints on tiny inputs.
        let image = enlarge(raw, minimumSide: 900)
        let W = Double(image.width), H = Double(image.height)
        let handler = VNImageRequestHandler(cgImage: image)
        let animals = VNRecognizeAnimalsRequest()
        let mask = VNGenerateForegroundInstanceMaskRequest()
        try handler.perform([animals, mask])

        let found = (animals.results ?? []).compactMap { r -> (String, Float, CGRect)? in
            guard let l = r.labels.first else { return nil }
            return (l.identifier.lowercased(), l.confidence, r.boundingBox)
        }.sorted { $0.2.width * $0.2.height > $1.2.width * $1.2.height }

        // The pose model sometimes misses close-ups, so try again with more room around the cat.
        let box = found.first.map { CGRect(x: $0.2.minX * W, y: (1 - $0.2.maxY) * H, width: $0.2.width * W, height: $0.2.height * H) }
        let whole = CGRect(x: 0, y: 0, width: W, height: H)
        var tries = [whole, whole.insetBy(dx: -W * 0.35, dy: -H * 0.35)]
        if let b = box {
            tries.append(b.insetBy(dx: -b.width * 0.15, dy: -b.height * 0.15))
            tries.append(b.insetBy(dx: -b.width * 0.8, dy: -b.height * 0.8))
            tries.append(CGRect(x: b.minX, y: b.minY, width: b.width, height: b.height * 0.65))
        }
        var joints: [String: [Double]] = [:]
        for t in tries {
            let j = try pose(in: image, region: t, box: box)
            if j.filter({ $0.value[2] > 0.25 }).count > joints.filter({ $0.value[2] > 0.25 }).count { joints = j }
            if hasFace(joints) { break }
        }

        var out: [String: Any] = ["width": W, "height": H, "joints": joints,
                                  "image": try png(image), "count": found.count]
        if let a = found.first {
            out["species"] = a.0
            out["confidence"] = Double(a.1)
            out["box"] = [a.2.minX * W, (1 - a.2.maxY) * H, a.2.width * W, a.2.height * H]
        }
        if let m = mask.results?.first, let ids = instances(m, near: found.first?.2) {
            let buf = try m.generateScaledMaskForImage(forInstances: ids, from: handler)
            let ci = CIImage(cvPixelBuffer: buf)
            if let cg = CIContext().createCGImage(ci, from: ci.extent, format: .L8,
                                                 colorSpace: CGColorSpaceCreateDeviceGray()) {
                out["mask"] = try png(cg)
            }
        }
        return out
    }

    private static func hasFace(_ j: [String: [Double]]) -> Bool {
        ["left_eye", "right_eye", "nose"].allSatisfy { (j["animal_joint_" + $0]?[2] ?? 0) > 0.25 }
    }

    /// Joints in photo pixels, looking only at `region` (which may extend past the photo's edges).
    private static func pose(in image: CGImage, region: CGRect, box: CGRect?) throws -> [String: [Double]] {
        let k = min(1, 1400 / max(region.width, region.height))
        let w = Int(region.width * k), h = Int(region.height * k)
        guard w > 32, h > 32, let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return [:] }
        c.setFillColor(gray: 0.5, alpha: 1); c.fill(CGRect(x: 0, y: 0, width: w, height: h))
        c.interpolationQuality = .high
        c.draw(image, in: CGRect(x: -region.minX * k, y: Double(h) - (Double(image.height) - region.minY) * k,
                                 width: Double(image.width) * k, height: Double(image.height) * k))
        guard let view = c.makeImage() else { return [:] }
        let request = VNDetectAnimalBodyPoseRequest()
        try VNImageRequestHandler(cgImage: view).perform([request])
        var joints: [String: [Double]] = [:], best = -1.0
        for p in request.results ?? [] {
            guard let pts = try? p.recognizedPoints(.all) else { continue }
            var score = 0.0, found: [String: [Double]] = [:]
            for (name, v) in pts where v.confidence > 0.05 {
                let at = CGPoint(x: region.minX + v.location.x * region.width, y: region.minY + (1 - v.location.y) * region.height)
                let inside = box.map { $0.insetBy(dx: -$0.width * 0.05, dy: -$0.height * 0.05).contains(at) } ?? true
                score += inside ? Double(v.confidence) : -Double(v.confidence)
                found[name.rawValue.rawValue] = [at.x, at.y, Double(v.confidence)]
            }
            if score > best { best = score; joints = found }
        }
        return joints
    }

    /// Only the cut-out pieces that overlap the animal, so a person or toy beside it is ignored.
    private static func instances(_ m: VNInstanceMaskObservation, near box: CGRect?) -> IndexSet? {
        guard let box else { return m.allInstances.isEmpty ? nil : m.allInstances }
        let b = m.instanceMask
        CVPixelBufferLockBaseAddress(b, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(b, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(b) else { return m.allInstances }
        let w = CVPixelBufferGetWidth(b), h = CVPixelBufferGetHeight(b), row = CVPixelBufferGetBytesPerRow(b)
        var inside: [Int: Int] = [:], total: [Int: Int] = [:]
        for y in 0..<h {
            let line = base.advanced(by: y * row).assumingMemoryBound(to: UInt8.self)
            for x in 0..<w where line[x] > 0 {
                let id = Int(line[x])
                total[id, default: 0] += 1
                if box.contains(CGPoint(x: (Double(x) + 0.5) / Double(w), y: 1 - (Double(y) + 0.5) / Double(h))) {
                    inside[id, default: 0] += 1
                }
            }
        }
        guard let top = inside.max(by: { $0.value < $1.value }), top.value > 0 else { return nil }
        return IndexSet(integer: top.key)
    }

    private static func enlarge(_ i: CGImage, minimumSide: Int) -> CGImage {
        let side = max(i.width, i.height)
        guard side < minimumSide else { return i }
        let k = Double(minimumSide) / Double(side)
        let w = Int(Double(i.width) * k), h = Int(Double(i.height) * k)
        guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return i }
        c.interpolationQuality = .high
        c.draw(i, in: CGRect(x: 0, y: 0, width: w, height: h))
        return c.makeImage() ?? i
    }

    private static func png(_ i: CGImage) throws -> String {
        guard let d = NSBitmapImageRep(cgImage: i).representation(using: .png, properties: [:])
        else { throw Failure(errorDescription: "The photo could not be converted.") }
        return "data:image/png;base64," + d.base64EncodedString()
    }
}
