import Foundation

/// Asks `primary` first and uses `fallback` when the primary source has no hits or fails.
struct FallbackBookSearchService: BookSearching {
    let primary: any BookSearching
    let fallback: any BookSearching

    func search(query: String) async throws -> [BookSearchResult] {
        try await withFallback(
            { try await primary.search(query: query) },
            { try await fallback.search(query: query) },
            isEmpty: \.isEmpty
        )
    }

    func lookup(isbn: ISBN) async throws -> BookSearchResult? {
        try await withFallback(
            { try await primary.lookup(isbn: isbn) },
            { try await fallback.lookup(isbn: isbn) },
            isEmpty: { $0 == nil }
        )
    }

    private func withFallback<Value>(
        _ primaryCall: () async throws -> Value,
        _ fallbackCall: () async throws -> Value,
        isEmpty: (Value) -> Bool
    ) async throws -> Value {
        let primaryError: (any Error)?
        do {
            let value = try await primaryCall()
            if !isEmpty(value) { return value }
            primaryError = nil
        } catch is CancellationError {
            throw CancellationError()
        } catch let error as URLError where error.code == .cancelled {
            throw error
        } catch {
            primaryError = error
        }

        do {
            return try await fallbackCall()
        } catch {
            // Report the primary failure if there was one; it is the more relevant error for the user.
            throw primaryError ?? error
        }
    }
}
