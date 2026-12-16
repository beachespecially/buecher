import Foundation

/// `BookSearching` implementation backed by the SRU interface of the Deutsche Nationalbibliothek (DNB).
/// Free to use without an API key and covers practically all books published in German-speaking countries.
struct DNBService: BookSearching {
    private static let maximumRecords = 50
    private static let maximumResults = 25
    private static let maximumQueryTerms = 8

    private let session: URLSession

    init(session: URLSession = .shared) {
        self.session = session
    }

    func search(query: String) async throws -> [BookSearchResult] {
        let trimmedQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedQuery.isEmpty else { return [] }

        if let isbn = ISBN(trimmedQuery) {
            return try await lookup(isbn: isbn).map { [$0] } ?? []
        }

        guard let cql = Self.cqlQuery(forText: trimmedQuery) else { return [] }
        let results = try await fetch(cql: cql)
        return Self.rank(results, for: trimmedQuery).prefix(Self.maximumResults).map { $0 }
    }

    func lookup(isbn: ISBN) async throws -> BookSearchResult? {
        try await fetch(cql: "num=\(isbn.value)").first
    }

    // MARK: - Networking

    private func fetch(cql: String) async throws -> [BookSearchResult] {
        var request = URLRequest(url: Self.searchURL(cql: cql))
        request.setValue("Buecher iOS App (de.kaimueller.buecher)", forHTTPHeaderField: "User-Agent")
        let (data, response) = try await session.data(for: request)

        guard let httpResponse = response as? HTTPURLResponse else {
            throw BookSearchError.invalidResponse
        }
        guard (200..<300).contains(httpResponse.statusCode) else {
            throw BookSearchError.serverError(statusCode: httpResponse.statusCode)
        }
        return try Self.parse(data)
    }

    // MARK: - Query building

    /// Builds an "all words" query restricted to books, e.g. `woe=harry and woe=potter and mat=books`.
    /// Returns `nil` if the input contains no searchable words.
    static func cqlQuery(forText text: String) -> String? {
        let terms = searchTerms(in: text).prefix(maximumQueryTerms)
        guard !terms.isEmpty else { return nil }
        return (terms.map { "woe=\($0)" } + ["mat=books"]).joined(separator: " and ")
    }

    /// Splits the input into plain words; CQL operators and punctuation are dropped so user input cannot break the query.
    static func searchTerms(in text: String) -> [String] {
        text.components(separatedBy: CharacterSet.alphanumerics.inverted)
            .filter { !$0.isEmpty }
    }

    static func searchURL(cql: String) -> URL {
        var components = URLComponents()
        components.scheme = "https"
        components.host = "services.dnb.de"
        components.path = "/sru/dnb"
        components.queryItems = [
            URLQueryItem(name: "version", value: "1.1"),
            URLQueryItem(name: "operation", value: "searchRetrieve"),
            URLQueryItem(name: "recordSchema", value: "oai_dc"),
            URLQueryItem(name: "maximumRecords", value: String(maximumRecords)),
            URLQueryItem(name: "query", value: cql)
        ]
        guard let url = components.url else {
            preconditionFailure("Invalid DNB URL components")
        }
        return url
    }

    // MARK: - Parsing

    static func parse(_ data: Data) throws -> [BookSearchResult] {
        var seenISBNs = Set<String>()
        return try DNBRecordParser.parse(data).compactMap { record in
            guard let result = makeResult(from: record) else { return nil }
            // The DNB lists the same edition several times (e.g. print and reprint records).
            guard let isbn = result.isbn, seenISBNs.insert(isbn).inserted else { return nil }
            return result
        }
    }

    /// Records without title, IDN or ISBN are skipped because they cannot be added meaningfully.
    static func makeResult(from record: DNBRecord) -> BookSearchResult? {
        guard let rawTitle = record.titles.first,
              let idn = record.idn,
              let isbn = record.isbnIdentifiers.lazy.compactMap({ ISBN(firstToken(of: $0))?.value }).first
        else { return nil }

        let title = cleanTitle(rawTitle)
        guard !title.isEmpty else { return nil }

        return BookSearchResult(
            id: "dnb:\(idn)",
            title: title,
            authors: authors(from: record.creators),
            isbn: isbn,
            publisher: record.publishers.first.map(cleanPublisher),
            publishYear: record.dates.first.flatMap(year(from:)),
            coverURL: URL(string: "https://portal.dnb.de/opac/mvb/cover?isbn=\(isbn)")
        )
    }

    /// Turns `[Original title] ; Title : Subtitle / Author ; translator` into `Title : Subtitle`.
    static func cleanTitle(_ rawTitle: String) -> String {
        var title = rawTitle
        if let range = title.range(of: #"^\[[^\]]*\]\s*;\s*"#, options: .regularExpression) {
            title.removeSubrange(range)
        }
        if let range = title.range(of: " / ") {
            title = String(title[..<range.lowerBound])
        }
        return title.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Keeps the authors (role "Verfasser") and converts "Last, First" to "First Last".
    /// Falls back to all creators if no role is marked as author.
    static func authors(from creators: [String]) -> [String] {
        let parsed = creators.map { creator -> (name: String, role: String?) in
            guard let open = creator.range(of: " [", options: .backwards), creator.hasSuffix("]") else {
                return (creator, nil)
            }
            let role = creator[open.upperBound...].dropLast()
            return (String(creator[..<open.lowerBound]), String(role))
        }

        let authors = parsed.filter { $0.role == "Verfasser" }
        return (authors.isEmpty ? parsed : authors).map { displayName(fromInverted: $0.name) }
    }

    private static func displayName(fromInverted name: String) -> String {
        let parts = name.split(separator: ",", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
        guard parts.count == 2 else { return name }
        return "\(parts[1]) \(parts[0])"
    }

    private static func cleanPublisher(_ publisher: String) -> String {
        // "Hamburg : Carlsen" -> "Carlsen"
        guard let range = publisher.range(of: " : ", options: .backwards) else { return publisher }
        return String(publisher[range.upperBound...])
    }

    private static func year(from date: String) -> Int? {
        Int(date.prefix(4))
    }

    private static func firstToken(of identifier: String) -> String {
        identifier.split(separator: " ").first.map(String.init) ?? identifier
    }

    // MARK: - Ranking

    /// The DNB returns hits unordered, so results are ranked locally by how well they match the query words.
    static func rank(_ results: [BookSearchResult], for query: String) -> [BookSearchResult] {
        let terms = searchTerms(in: query).map(fold)
        let fullQuery = terms.joined(separator: " ")

        func score(_ result: BookSearchResult) -> Int {
            let title = fold(result.title)
            let authors = fold(result.authors.joined(separator: " "))
            var score = 0
            for term in terms {
                if title.contains(term) { score += 2 }
                if authors.contains(term) { score += 1 }
            }
            if title.contains(fullQuery) { score += 3 }
            if title.hasPrefix(fullQuery) { score += 2 }
            return score
        }

        // Equal scores prefer shorter titles (the plain edition over boxed sets and anthologies);
        // remaining ties keep the order returned by the DNB.
        return results.enumerated()
            .map { (offset: $0.offset, score: score($0.element), result: $0.element) }
            .sorted {
                if $0.score != $1.score { return $0.score > $1.score }
                if $0.result.title.count != $1.result.title.count {
                    return $0.result.title.count < $1.result.title.count
                }
                return $0.offset < $1.offset
            }
            .map(\.result)
    }

    private static func fold(_ text: String) -> String {
        text.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .init(identifier: "de_DE"))
    }
}
