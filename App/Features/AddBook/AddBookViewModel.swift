import Foundation
import Observation

@MainActor
@Observable
final class AddBookViewModel {
    enum State: Equatable {
        case idle
        case loading
        case loaded([BookSearchResult])
        case failed(String)
    }

    var query = ""
    private(set) var state: State = .idle

    private let service: any BookSearching

    init(service: any BookSearching) {
        self.service = service
    }

    /// Runs a search for the current query. Intended to be called from a debounced `.task(id:)`.
    func search() async {
        let trimmedQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedQuery.isEmpty else {
            state = .idle
            return
        }

        state = .loading
        do {
            let results = try await service.search(query: trimmedQuery)
            guard !Task.isCancelled else { return }
            state = .loaded(results)
        } catch is CancellationError {
            return
        } catch let error as URLError where error.code == .cancelled {
            return
        } catch {
            guard !Task.isCancelled else { return }
            state = .failed(Self.message(for: error))
        }
    }

    private static func message(for error: Error) -> String {
        if let urlError = error as? URLError, urlError.code == .notConnectedToInternet {
            return "Keine Internetverbindung. Bitte prüfe deine Verbindung und versuche es erneut."
        }
        return error.localizedDescription
    }
}
