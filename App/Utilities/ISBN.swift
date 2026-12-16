import Foundation

/// A validated ISBN, always normalized to its 13-digit form.
struct ISBN: Hashable, Sendable {
    let value: String

    /// Creates an ISBN from user or barcode input.
    /// Accepts ISBN-10 and ISBN-13 with optional hyphens or spaces; returns `nil` if the checksum is invalid.
    init?(_ rawValue: String) {
        let cleaned = rawValue
            .filter { !$0.isWhitespace && $0 != "-" }
            .uppercased()

        switch cleaned.count {
        case 13:
            guard Self.hasValidISBN13Checksum(cleaned) else { return nil }
            value = cleaned
        case 10:
            guard Self.hasValidISBN10Checksum(cleaned) else { return nil }
            value = Self.convertToISBN13(cleaned)
        default:
            return nil
        }
    }

    // MARK: - Checksums

    private static func hasValidISBN13Checksum(_ isbn: String) -> Bool {
        let digits = isbn.compactMap(\.wholeNumberValue)
        guard digits.count == 13 else { return false }
        return checkDigitISBN13(for: Array(digits.prefix(12))) == digits[12]
    }

    private static func hasValidISBN10Checksum(_ isbn: String) -> Bool {
        let characters = Array(isbn)
        guard characters.count == 10 else { return false }

        var sum = 0
        for (index, character) in characters.enumerated() {
            let digit: Int
            if character == "X", index == 9 {
                digit = 10
            } else if let number = character.wholeNumberValue {
                digit = number
            } else {
                return false
            }
            sum += digit * (10 - index)
        }
        return sum % 11 == 0
    }

    private static func convertToISBN13(_ isbn10: String) -> String {
        let body = "978" + isbn10.prefix(9)
        let digits = body.compactMap(\.wholeNumberValue)
        return body + String(checkDigitISBN13(for: digits))
    }

    private static func checkDigitISBN13(for twelveDigits: [Int]) -> Int {
        let sum = twelveDigits.enumerated().reduce(0) { total, element in
            total + element.element * (element.offset.isMultiple(of: 2) ? 1 : 3)
        }
        return (10 - sum % 10) % 10
    }
}
