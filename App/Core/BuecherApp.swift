import SwiftData
import SwiftUI

@main
struct BuecherApp: App {
    var body: some Scene {
        WindowGroup {
            RootView()
        }
        .modelContainer(for: Book.self)
    }
}
