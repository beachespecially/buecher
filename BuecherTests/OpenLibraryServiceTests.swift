import Foundation
import Testing
@testable import Buecher

struct OpenLibraryServiceTests {
    private let json = """
    {
      "numFound": 2,
      "docs": [
        {
          "key": "/works/OL1W",
          "title": "Der Schwarm",
          "author_name": ["Frank Schätzing"],
          "isbn": ["not-an-isbn", "3462033743", "9783462033748"],
          "cover_i": 1011136,
          "first_publish_year": 2004,
          "publisher": ["Kiepenheuer & Witsch"]
        },
        { "key": "/works/OL2W" }
      ]
    }
    """

    @Test("Parses documents and picks the first valid ISBN as ISBN-13")
    func parsesDocuments() throws {
        let results = try OpenLibraryService.parse(Data(json.utf8), preferredISBN: nil)

        #expect(results.count == 2)
        let first = try #require(results.first)
        #expect(first.id == "/works/OL1W")
        #expect(first.title == "Der Schwarm")
        #expect(first.authors == ["Frank Schätzing"])
        #expect(first.isbn == "9783462033748")
        #expect(first.publishYear == 2004)
        #expect(first.coverURL?.absoluteString == "https://covers.openlibrary.org/b/id/1011136-M.jpg")
    }

    @Test("Tolerates documents with missing fields and prefers the requested ISBN")
    func toleratesMissingFields() throws {
        let results = try OpenLibraryService.parse(Data(json.utf8), preferredISBN: "9783551551672")

        let sparse = try #require(results.last)
        #expect(sparse.title == "Unbekannter Titel")
        #expect(sparse.authors.isEmpty)
        #expect(sparse.coverURL == nil)
        #expect(sparse.isbn == "9783551551672")
    }

    @Test("Invalid JSON throws invalidResponse")
    func invalidJSON() {
        #expect(throws: BookSearchError.self) {
            try OpenLibraryService.parse(Data("nope".utf8), preferredISBN: nil)
        }
    }

    @Test("Search URL encodes the query")
    func searchURL() {
        let url = OpenLibraryService.searchURL(query: "Harry & Potter")
        let components = URLComponents(url: url, resolvingAgainstBaseURL: false)

        #expect(components?.host == "openlibrary.org")
        #expect(components?.queryItems?.first { $0.name == "q" }?.value == "Harry & Potter")
        #expect(!url.absoluteString.contains("Harry & Potter"))
    }
}
