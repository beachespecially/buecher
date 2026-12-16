import SwiftUI

extension BookStatus {
    var listTitle: String {
        switch self {
        case .owned: "Bibliothek"
        case .wishlist: "Wunschliste"
        }
    }

    var emptyStateTitle: String {
        switch self {
        case .owned: "Noch keine Bücher"
        case .wishlist: "Wunschliste ist leer"
        }
    }

    var emptyStateDescription: String {
        switch self {
        case .owned: "Füge Bücher hinzu, die du besitzt."
        case .wishlist: "Füge Bücher hinzu, die du dir noch wünschst."
        }
    }

    var emptyStateIcon: String {
        switch self {
        case .owned: "books.vertical"
        case .wishlist: "heart"
        }
    }

    /// Label for moving a book *into* this status.
    var moveActionTitle: String {
        switch self {
        case .owned: "In die Bibliothek verschieben"
        case .wishlist: "Auf die Wunschliste verschieben"
        }
    }

    var other: BookStatus {
        switch self {
        case .owned: .wishlist
        case .wishlist: .owned
        }
    }
}
