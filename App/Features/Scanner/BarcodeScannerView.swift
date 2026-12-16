import AVFoundation
import SwiftUI
import UIKit

/// SwiftUI wrapper around an AVFoundation EAN-13 barcode scanner.
/// Calls `onScan` once with the first valid ISBN it detects.
struct BarcodeScannerView: UIViewControllerRepresentable {
    let onScan: (String) -> Void

    func makeUIViewController(context: Context) -> BarcodeScannerViewController {
        let controller = BarcodeScannerViewController()
        controller.onScan = onScan
        return controller
    }

    func updateUIViewController(_ uiViewController: BarcodeScannerViewController, context: Context) {
        uiViewController.onScan = onScan
    }
}

final class BarcodeScannerViewController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    var onScan: ((String) -> Void)?

    // Only touched on `sessionQueue` after setup, as recommended by Apple.
    private nonisolated(unsafe) let session = AVCaptureSession()
    private let sessionQueue = DispatchQueue(label: "de.kaimueller.buecher.scanner")
    private let previewLayer = AVCaptureVideoPreviewLayer()
    private var hasReportedScan = false
    private var isConfigured = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        previewLayer.session = session
        previewLayer.videoGravity = .resizeAspectFill
        view.layer.addSublayer(previewLayer)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        previewLayer.frame = view.bounds
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        hasReportedScan = false
        configureSessionIfNeeded()
        sessionQueue.async { [self] in
            if !session.isRunning { session.startRunning() }
        }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        sessionQueue.async { [self] in
            if session.isRunning { session.stopRunning() }
        }
    }

    private func configureSessionIfNeeded() {
        guard !isConfigured,
              let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device)
        else { return }
        isConfigured = true

        let output = AVCaptureMetadataOutput()
        session.beginConfiguration()
        if session.canAddInput(input) { session.addInput(input) }
        if session.canAddOutput(output) {
            session.addOutput(output)
            output.setMetadataObjectsDelegate(self, queue: .main)
            // ISBNs are encoded as EAN-13 barcodes; must be set after the output was added to the session.
            output.metadataObjectTypes = [.ean13]
        }
        session.commitConfiguration()
    }

    // MARK: - AVCaptureMetadataOutputObjectsDelegate

    nonisolated func metadataOutput(
        _ output: AVCaptureMetadataOutput,
        didOutput metadataObjects: [AVMetadataObject],
        from connection: AVCaptureConnection
    ) {
        let codes = metadataObjects
            .compactMap { ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue }

        // The delegate queue is `.main`, so this is safe.
        MainActor.assumeIsolated {
            guard !hasReportedScan,
                  let isbn = codes.lazy.compactMap({ ISBN($0) }).first
            else { return }

            hasReportedScan = true
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            onScan?(isbn.value)
        }
    }
}
