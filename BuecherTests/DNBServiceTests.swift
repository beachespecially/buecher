import Foundation
import Testing
@testable import Buecher

struct DNBServiceTests {
    private let xml = """
    <?xml version="1.0" encoding="UTF-8"?>
    <searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.1</version><numberOfRecords>4</numberOfRecords><records>
    <record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
      <dc:title>[Harry Potter and the Philosopher's Stone] ; Harry Potter und der Stein der Weisen / J.K. Rowling ; aus dem Englischen von Klaus Fritz</dc:title>
      <dc:creator>Rowling, J. K. [Verfasser]</dc:creator>
      <dc:creator>Fritz, Klaus [Übersetzer]</dc:creator>
      <dc:publisher>Hamburg : Carlsen</dc:publisher>
      <dc:date>1998</dc:date>
      <dc:identifier xsi:type="tel:ISBN">978-3-551-55167-2 Pp. : DM 26.00</dc:identifier>
      <dc:identifier xsi:type="tel:ISBN">3-551-55167-7 Pp. : DM 26.00</dc:identifier>
      <dc:identifier xsi:type="dnb:IDN">958577617</dc:identifier>
    </dc></recordData></record>
    <record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
      <dc:title>Harry Potter und der Stein der Weisen (Nachdruck)</dc:title>
      <dc:identifier xsi:type="tel:ISBN">978-3-551-55167-2</dc:identifier>
      <dc:identifier xsi:type="dnb:IDN">111</dc:identifier>
    </dc></recordData></record>
    <record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
      <dc:title>Ohne ISBN</dc:title>
      <dc:identifier xsi:type="dnb:IDN">222</dc:identifier>
    </dc></recordData></record>
    <record><recordData><dc xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
      <dc:title>Der Schwarm</dc:title>
      <dc:creator>Schätzing, Frank</dc:creator>
      <dc:identifier xsi:type="tel:ISBN">3462033743</dc:identifier>
      <dc:identifier xsi:type="dnb:IDN">333</dc:identifier>
    </dc></recordData></record>
    </records></searchRetrieveResponse>
    """

    @Test("Parses records, cleans fields, skips records without ISBN and duplicate ISBNs")
    func parsesRecords() throws {
        let results = try DNBService.parse(Data(xml.utf8))

        #expect(results.map(\.id) == ["dnb:958577617", "dnb:333"])

        let first = try #require(results.first)
        #expect(first.title == "Harry Potter und der Stein der Weisen")
        #expect(first.authors == ["J. K. Rowling"])
        #expect(first.isbn == "9783551551672")
        #expect(first.publisher == "Carlsen")
        #expect(first.publishYear == 1998)
        #expect(first.coverURL?.absoluteString == "https://portal.dnb.de/opac/mvb/cover?isbn=9783551551672")

        // Creator without role marker is used as fallback and ISBN-10 is converted.
        #expect(results.last?.authors == ["Frank Schätzing"])
        #expect(results.last?.isbn == "9783462033748")
    }

    @Test("Invalid XML throws invalidResponse")
    func invalidXML() {
        #expect(throws: BookSearchError.self) {
            try DNBService.parse(Data("<broken".utf8))
        }
    }

    @Test("Builds an all-words CQL query and strips operators and punctuation")
    func cqlQuery() {
        #expect(DNBService.cqlQuery(forText: "Der Schwarm") == "woe=Der and woe=Schwarm and mat=books")
        #expect(DNBService.cqlQuery(forText: "\"harry\" (potter) = or") == "woe=harry and woe=potter and woe=or and mat=books")
        #expect(DNBService.cqlQuery(forText: " \"()= ") == nil)
    }

    @Test("Ranks title and author matches above unrelated hits")
    func ranking() {
        func result(_ title: String, _ authors: [String]) -> BookSearchResult {
            BookSearchResult(
                id: title, title: title, authors: authors,
                isbn: nil, publisher: nil, publishYear: nil, coverURL: nil
            )
        }
        let unrelated = result("Die Mars-Box", ["Detlef Schirrow"])
        let match = result("Der Schwarm", ["Frank Schätzing"])
        let partial = result("Schwarm der Bienen", ["Anna Imker"])

        let ranked = DNBService.rank([unrelated, partial, match], for: "schwarm schatzing")

        #expect(ranked.map(\.title) == ["Der Schwarm", "Schwarm der Bienen", "Die Mars-Box"])
    }
}

struct FallbackBookSearchServiceTests {
    private struct Stub: BookSearching {
        var results: [BookSearchResult]
        var error: (any Error)?

        func search(query: String) async throws -> [BookSearchResult] {
            if let error { throw error }
            return results
        }

        func lookup(isbn: ISBN) async throws -> BookSearchResult? {
            if let error { throw error }
            return results.first
        }
    }

    private func book(_ title: String) -> BookSearchResult {
        BookSearchResult(id: title, title: title, authors: [], isbn: nil, publisher: nil, publishYear: nil, coverURL: nil)
    }

    @Test("Uses primary results when available")
    func usesPrimary() async throws {
        let service = FallbackBookSearchService(primary: Stub(results: [book("A")]), fallback: Stub(results: [book("B")]))
        #expect(try await service.search(query: "x").map(\.title) == ["A"])
    }

    @Test("Falls back when the primary has no hits or fails")
    func usesFallback() async throws {
        let empty = FallbackBookSearchService(primary: Stub(results: []), fallback: Stub(results: [book("B")]))
        #expect(try await empty.search(query: "x").map(\.title) == ["B"])

        let failing = FallbackBookSearchService(
            primary: Stub(results: [], error: BookSearchError.invalidResponse),
            fallback: Stub(results: [book("B")])
        )
        let isbn = try #require(ISBN("9783551551672"))
        #expect(try await failing.lookup(isbn: isbn)?.title == "B")
    }

    @Test("Reports the primary error when both sources fail")
    func bothFail() async {
        let service = FallbackBookSearchService(
            primary: Stub(results: [], error: BookSearchError.serverError(statusCode: 500)),
            fallback: Stub(results: [], error: BookSearchError.invalidResponse)
        )
        await #expect(throws: BookSearchError.self) {
            try await service.search(query: "x")
        }
    }
}
