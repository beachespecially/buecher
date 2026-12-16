import Foundation

/// A book found at a metadata provider, not yet part of the user's collection.
struct BookSearchResult: Identifiable, Hashable, Sendable {
    let id: String
    let title: String
    let authors: [String]
    let isbn: String?
    let publisher: String?
    let publishYear: Int?
    let coverURL: URL?

    var authorsDisplayText: String {
        authors.joined(separator: ", ")
    }
}

protocol BookSearching: Sendable {
    /// Free-text search by title, author or ISBN.
    func search(query: String) async throws -> [BookSearchResult]
    /// Looks up a single book by its ISBN.
    func lookup(isbn: ISBN) async throws -> BookSearchResult?
}

enum BookSearchError: LocalizedError {
    case invalidResponse
    case serverError(statusCode: Int)

    var errorDescription: String? {
        switch self {
        case .invalidResponse:
            "Die Antwort des Servers konnte nicht gelesen werden."
        case .serverError(let statusCode):
            "Der Server hat mit einem Fehler geantwortet (\(statusCode))."
        }
    }
}
