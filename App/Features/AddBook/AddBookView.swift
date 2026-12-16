import SwiftData
import SwiftUI

/// Search by title, author or ISBN (or scan an ISBN) and add the result to the library or wishlist.
struct AddBookView: View {
    let targetStatus: BookStatus

    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @Environment(\.bookSearchService) private var searchService
    @Query private var existingBooks: [Book]

    @State private var viewModel: AddBookViewModel?
    @State private var isShowingScanner = false

    private static let debounceDuration = Duration.milliseconds(400)

    var body: some View {
        NavigationStack {
            Group {
                if let viewModel {
                    content(viewModel: viewModel)
                }
            }
            .navigationTitle(targetStatus == .owned ? "Buch hinzufügen" : "Zur Wunschliste")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fertig") { dismiss() }
                }
                ToolbarItem(placement: .primaryAction) {
                    Button("ISBN scannen", systemImage: "barcode.viewfinder") {
                        isShowingScanner = true
                    }
                }
            }
        }
        .onAppear {
            if viewModel == nil {
                viewModel = AddBookViewModel(service: searchService)
            }
        }
        .sheet(isPresented: $isShowingScanner) {
            ScannerSheet { isbn in
                viewModel?.query = isbn
            }
        }
    }

    @ViewBuilder
    private func content(viewModel: AddBookViewModel) -> some View {
        @Bindable var viewModel = viewModel

        resultList(state: viewModel.state)
            .searchable(
                text: $viewModel.query,
                placement: .navigationBarDrawer(displayMode: .always),
                prompt: "Titel, Autor oder ISBN"
            )
            .autocorrectionDisabled()
            .task(id: viewModel.query) {
                // Debounce: the task is cancelled and restarted on every keystroke.
                do { try await Task.sleep(for: Self.debounceDuration) } catch { return }
                await viewModel.search()
            }
    }

    @ViewBuilder
    private func resultList(state: AddBookViewModel.State) -> some View {
        switch state {
        case .idle:
            ContentUnavailableView(
                "Buch suchen",
                systemImage: "magnifyingglass",
                description: Text("Suche nach Titel, Autor oder ISBN – oder scanne den Barcode des Buches.")
            )
        case .loading:
            ProgressView("Suche läuft …")
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .failed(let message):
            ContentUnavailableView(
                "Suche fehlgeschlagen",
                systemImage: "exclamationmark.triangle",
                description: Text(message)
            )
        case .loaded(let results) where results.isEmpty:
            ContentUnavailableView(
                "Keine Treffer",
                systemImage: "book.closed",
                description: Text("Versuche es mit einem anderen Suchbegriff oder der ISBN.")
            )
        case .loaded(let results):
            List(results) { result in
                SearchResultRow(
                    result: result,
                    existingStatus: existingStatus(for: result)
                ) {
                    add(result)
                }
            }
            .listStyle(.plain)
        }
    }

    // MARK: - Actions

    private func existingStatus(for result: BookSearchResult) -> BookStatus? {
        existingBooks.first { book in
            book.externalID == result.id || (result.isbn != nil && book.isbn == result.isbn)
        }?.status
    }

    private func add(_ result: BookSearchResult) {
        modelContext.insert(Book(searchResult: result, status: targetStatus))
    }
}

private struct SearchResultRow: View {
    let result: BookSearchResult
    let existingStatus: BookStatus?
    let onAdd: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            CoverImageView(url: result.coverURL)

            VStack(alignment: .leading, spacing: 2) {
                Text(result.title)
                    .font(.headline)
                    .lineLimit(2)
                if !result.authors.isEmpty {
                    Text(result.authorsDisplayText)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                if let year = result.publishYear {
                    Text(String(year))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }

            Spacer()

            if let existingStatus {
                Label(existingStatus.listTitle, systemImage: "checkmark.circle.fill")
                    .labelStyle(.iconOnly)
                    .foregroundStyle(.green)
                    .accessibilityLabel("Bereits in: \(existingStatus.listTitle)")
            } else {
                Button("Hinzufügen", systemImage: "plus.circle.fill", action: onAdd)
                    .labelStyle(.iconOnly)
                    .font(.title2)
                    .buttonStyle(.borderless)
            }
        }
    }
}
