import Foundation
import SwiftData
import Testing
@testable import Buecher

private struct StubBookSearchService: BookSearching {
    var results: [BookSearchResult] = []
    var error: (any Error)?

    func search(query: String) async throws -> [BookSearchResult] {
        if let error { throw error }
        return results
    }

    func lookup(isbn: ISBN) async throws -> BookSearchResult? {
        results.first
    }
}

private extension BookSearchResult {
    static let sample = BookSearchResult(
        id: "/works/OL1W",
        title: "Der Schwarm",
        authors: ["Frank Schätzing"],
        isbn: "9783462033748",
        publisher: nil,
        publishYear: 2004,
        coverURL: nil
    )
}

@MainActor
struct AddBookViewModelTests {
    @Test("Empty query resets to idle without calling the service")
    func emptyQuery() async {
        let viewModel = AddBookViewModel(service: StubBookSearchService(results: [.sample]))
        viewModel.query = "   "

        await viewModel.search()

        #expect(viewModel.state == .idle)
    }

    @Test("Successful search publishes results")
    func loadsResults() async {
        let viewModel = AddBookViewModel(service: StubBookSearchService(results: [.sample]))
        viewModel.query = "schwarm"

        await viewModel.search()

        #expect(viewModel.state == .loaded([.sample]))
    }

    @Test("Service errors are published as failed state")
    func failure() async {
        let viewModel = AddBookViewModel(service: StubBookSearchService(error: BookSearchError.invalidResponse))
        viewModel.query = "schwarm"

        await viewModel.search()

        #expect(viewModel.state == .failed(BookSearchError.invalidResponse.localizedDescription))
    }
}

@MainActor
struct BookModelTests {
    @Test("Book created from a search result keeps its metadata and status")
    func createsFromSearchResult() {
        let book = Book(searchResult: .sample, status: .wishlist)

        #expect(book.title == "Der Schwarm")
        #expect(book.externalID == "/works/OL1W")
        #expect(book.status == .wishlist)
    }

    @Test("Status predicate separates library and wishlist")
    func statusPredicate() throws {
        let configuration = ModelConfiguration(isStoredInMemoryOnly: true)
        let container = try ModelContainer(for: Book.self, configurations: configuration)
        let context = container.mainContext
        context.insert(Book(title: "Owned", status: .owned))
        context.insert(Book(title: "Wished", status: .wishlist))

        let rawValue = BookStatus.wishlist.rawValue
        let descriptor = FetchDescriptor<Book>(predicate: #Predicate { $0.statusRawValue == rawValue })
        let wishlist = try context.fetch(descriptor)

        #expect(wishlist.map(\.title) == ["Wished"])
    }
}
