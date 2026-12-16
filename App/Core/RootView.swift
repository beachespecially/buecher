import SwiftUI

struct RootView: View {
    var body: some View {
        TabView {
            BookListView(status: .owned)
                .tabItem { Label("Bibliothek", systemImage: "books.vertical") }

            BookListView(status: .wishlist)
                .tabItem { Label("Wunschliste", systemImage: "heart") }
        }
    }
}

#Preview {
    RootView()
        .modelContainer(for: Book.self, inMemory: true)
}
