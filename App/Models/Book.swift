import Foundation
import SwiftData

/// Where a book lives in the user's collection.
enum BookStatus: String, Codable, CaseIterable, Sendable {
    case owned
    case wishlist
}

@Model
final class Book {
    var title: String
    var authors: [String]
    var isbn: String?
    var publisher: String?
    var publishYear: Int?
    var coverURL: URL?
    /// Identifier of the book at the metadata provider, used to detect duplicates.
    var externalID: String?
    var addedAt: Date

    /// Stored as raw value because SwiftData predicates do not reliably support enum comparisons.
    private(set) var statusRawValue: String

    var status: BookStatus {
        get { BookStatus(rawValue: statusRawValue) ?? .owned }
        set { statusRawValue = newValue.rawValue }
    }

    var authorsDisplayText: String {
        authors.joined(separator: ", ")
    }

    init(
        title: String,
        authors: [String] = [],
        isbn: String? = nil,
        publisher: String? = nil,
        publishYear: Int? = nil,
        coverURL: URL? = nil,
        externalID: String? = nil,
        status: BookStatus,
        addedAt: Date = .now
    ) {
        self.title = title
        self.authors = authors
        self.isbn = isbn
        self.publisher = publisher
        self.publishYear = publishYear
        self.coverURL = coverURL
        self.externalID = externalID
        self.statusRawValue = status.rawValue
        self.addedAt = addedAt
    }

    convenience init(searchResult: BookSearchResult, status: BookStatus) {
        self.init(
            title: searchResult.title,
            authors: searchResult.authors,
            isbn: searchResult.isbn,
            publisher: searchResult.publisher,
            publishYear: searchResult.publishYear,
            coverURL: searchResult.coverURL,
            externalID: searchResult.id,
            status: status
        )
    }
}
