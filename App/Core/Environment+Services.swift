import SwiftUI

extension EnvironmentValues {
    /// The metadata provider used to search for books. Override in previews and tests.
    /// German books come from the DNB; Open Library covers everything else.
    @Entry var bookSearchService: any BookSearching = FallbackBookSearchService(
        primary: DNBService(),
        fallback: OpenLibraryService()
    )
}
