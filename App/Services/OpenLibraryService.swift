import Foundation

/// `BookSearching` implementation backed by the Open Library search API (no API key required).
struct OpenLibraryService: BookSearching {
    private static let host = "openlibrary.org"
    private static let resultLimit = 20

    private let session: URLSession

    init(session: URLSession = .shared) {
        self.session = session
    }

    func search(query: String) async throws -> [BookSearchResult] {
        let trimmedQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedQuery.isEmpty else { return [] }

        // A valid ISBN is looked up exactly instead of as free text.
        if let isbn = ISBN(trimmedQuery) {
            return try await lookup(isbn: isbn).map { [$0] } ?? []
        }
        return try await fetch(query: trimmedQuery, preferredISBN: nil)
    }

    func lookup(isbn: ISBN) async throws -> BookSearchResult? {
        try await fetch(query: "isbn:\(isbn.value)", preferredISBN: isbn.value).first
    }

    // MARK: - Networking

    private func fetch(query: String, preferredISBN: String?) async throws -> [BookSearchResult] {
        var request = URLRequest(url: Self.searchURL(query: query))
        request.setValue("Buecher iOS App (de.kaimueller.buecher)", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await session.data(for: request)

        guard let httpResponse = response as? HTTPURLResponse else {
            throw BookSearchError.invalidResponse
        }
        guard (200..<300).contains(httpResponse.statusCode) else {
            throw BookSearchError.serverError(statusCode: httpResponse.statusCode)
        }
        return try Self.parse(data, preferredISBN: preferredISBN)
    }

    static func searchURL(query: String) -> URL {
        var components = URLComponents()
        components.scheme = "https"
        components.host = host
        components.path = "/search.json"
        components.queryItems = [
            URLQueryItem(name: "q", value: query),
            URLQueryItem(name: "fields", value: "key,title,author_name,isbn,cover_i,first_publish_year,publisher"),
            URLQueryItem(name: "limit", value: String(resultLimit))
        ]
        // The components above are static and valid, so a failure here is a programmer error.
        guard let url = components.url else {
            preconditionFailure("Invalid Open Library URL components")
        }
        return url
    }

    // MARK: - Parsing

    static func parse(_ data: Data, preferredISBN: String?) throws -> [BookSearchResult] {
        let decoded: SearchResponse
        do {
            decoded = try JSONDecoder().decode(SearchResponse.self, from: data)
        } catch {
            throw BookSearchError.invalidResponse
        }
        return decoded.docs.map { $0.toSearchResult(preferredISBN: preferredISBN) }
    }

    private struct SearchResponse: Decodable {
        let docs: [Document]
    }

    private struct Document: Decodable {
        let key: String
        let title: String?
        let authorName: [String]?
        let isbn: [String]?
        let coverID: Int?
        let firstPublishYear: Int?
        let publisher: [String]?

        enum CodingKeys: String, CodingKey {
            case key, title, isbn, publisher
            case authorName = "author_name"
            case coverID = "cover_i"
            case firstPublishYear = "first_publish_year"
        }

        func toSearchResult(preferredISBN: String?) -> BookSearchResult {
            BookSearchResult(
                id: key,
                title: title ?? "Unbekannter Titel",
                authors: authorName ?? [],
                isbn: preferredISBN ?? isbn?.lazy.compactMap { ISBN($0)?.value }.first,
                publisher: publisher?.first,
                publishYear: firstPublishYear,
                coverURL: coverID.flatMap {
                    URL(string: "https://covers.openlibrary.org/b/id/\($0)-M.jpg")
                }
            )
        }
    }
}
