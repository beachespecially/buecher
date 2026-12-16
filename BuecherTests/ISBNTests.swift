import Testing
@testable import Buecher

struct ISBNTests {
    @Test("Valid ISBN-13 is accepted, with or without hyphens")
    func validISBN13() {
        #expect(ISBN("9783551551672")?.value == "9783551551672")
        #expect(ISBN("978-3-551-55167-2")?.value == "9783551551672")
    }

    @Test("ISBN-10 is converted to ISBN-13", arguments: [
        ("3551551677", "9783551551672"),
        ("080442957X", "9780804429573"),
        ("0-8044-2957-x", "9780804429573")
    ])
    func isbn10Conversion(input: String, expected: String) {
        #expect(ISBN(input)?.value == expected)
    }

    @Test("Invalid input is rejected", arguments: [
        "", "abc", "9783551551673", "3551551678", "12345", "97835515516720"
    ])
    func invalidInput(input: String) {
        #expect(ISBN(input) == nil)
    }
}
