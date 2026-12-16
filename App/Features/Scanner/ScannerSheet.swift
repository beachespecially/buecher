import AVFoundation
import SwiftUI

/// Presents the camera to scan an ISBN barcode and reports the scanned ISBN once.
struct ScannerSheet: View {
    let onScan: (String) -> Void

    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    private enum Availability {
        case checking
        case ready
        case denied
        case unavailable
    }

    @State private var availability = Availability.checking

    var body: some View {
        NavigationStack {
            Group {
                switch availability {
                case .checking:
                    ProgressView()
                case .ready:
                    scanner
                case .denied:
                    ContentUnavailableView {
                        Label("Kein Kamerazugriff", systemImage: "camera.fill")
                    } description: {
                        Text("Erlaube den Kamerazugriff in den Einstellungen, um ISBN-Barcodes zu scannen.")
                    } actions: {
                        Button("Einstellungen öffnen") {
                            if let url = URL(string: UIApplication.openSettingsURLString) {
                                openURL(url)
                            }
                        }
                    }
                case .unavailable:
                    ContentUnavailableView(
                        "Kamera nicht verfügbar",
                        systemImage: "camera.fill",
                        description: Text("Auf diesem Gerät kann nicht gescannt werden. Gib die ISBN stattdessen in die Suche ein.")
                    )
                }
            }
            .navigationTitle("ISBN scannen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Abbrechen") { dismiss() }
                }
            }
        }
        .task { availability = await Self.resolveAvailability() }
    }

    private var scanner: some View {
        BarcodeScannerView { isbn in
            onScan(isbn)
            dismiss()
        }
        .ignoresSafeArea(edges: .bottom)
        .overlay {
            RoundedRectangle(cornerRadius: 12)
                .strokeBorder(.white, lineWidth: 3)
                .frame(width: 280, height: 140)
                .shadow(radius: 4)
                .accessibilityHidden(true)
        }
        .overlay(alignment: .bottom) {
            Text("Halte den Barcode auf der Buchrückseite in den Rahmen.")
                .font(.footnote)
                .padding(8)
                .background(.regularMaterial, in: Capsule())
                .padding(.bottom, 32)
        }
    }

    private static func resolveAvailability() async -> Availability {
        guard AVCaptureDevice.default(for: .video) != nil else { return .unavailable }

        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            return .ready
        case .notDetermined:
            return await AVCaptureDevice.requestAccess(for: .video) ? .ready : .denied
        default:
            return .denied
        }
    }
}
