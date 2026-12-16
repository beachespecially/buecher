import SwiftData
import SwiftUI

/// Lists all books with the given status (library or wishlist).
struct BookListView: View {
    let status: BookStatus

    @Environment(\.modelContext) private var modelContext
    @Query private var books: [Book]

    @State private var searchText = ""
    @State private var isShowingAddBook = false

    init(status: BookStatus) {
        self.status = status
        let rawValue = status.rawValue
        _books = Query(
            filter: #Predicate<Book> { $0.statusRawValue == rawValue },
            sort: \.addedAt,
            order: .reverse
        )
    }

    private var filteredBooks: [Book] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return books }
        return books.filter {
            $0.title.localizedStandardContains(query)
                || $0.authors.contains { $0.localizedStandardContains(query) }
        }
    }

    var body: some View {
        NavigationStack {
            content
                .navigationTitle(status.listTitle)
                .searchable(text: $searchText, prompt: "Titel oder Autor")
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Button("Buch hinzufügen", systemImage: "plus") {
                            isShowingAddBook = true
                        }
                    }
                }
                .sheet(isPresented: $isShowingAddBook) {
                    AddBookView(targetStatus: status)
                }
        }
    }

    @ViewBuilder
    private var content: some View {
        if books.isEmpty {
            ContentUnavailableView {
                Label(status.emptyStateTitle, systemImage: status.emptyStateIcon)
            } description: {
                Text(status.emptyStateDescription)
            } actions: {
                Button("Buch hinzufügen") { isShowingAddBook = true }
                    .buttonStyle(.borderedProminent)
            }
        } else if filteredBooks.isEmpty {
            ContentUnavailableView.search(text: searchText)
        } else {
            List {
                ForEach(filteredBooks) { book in
                    NavigationLink(value: book) {
                        BookRowView(book: book)
                    }
                    .swipeActions(edge: .leading) {
                        Button(status.other.moveActionTitle, systemImage: "arrow.left.arrow.right") {
                            book.status = status.other
                        }
                        .tint(.accentColor)
                    }
                }
                .onDelete(perform: delete)
            }
            .navigationDestination(for: Book.self) { book in
                BookDetailView(book: book)
            }
        }
    }

    private func delete(at offsets: IndexSet) {
        let booksToDelete = offsets.map { filteredBooks[$0] }
        for book in booksToDelete {
            modelContext.delete(book)
        }
    }
}

#Preview {
    BookListView(status: .owned)
        .modelContainer(for: Book.self, inMemory: true)
}
