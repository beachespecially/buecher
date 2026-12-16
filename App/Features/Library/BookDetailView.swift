import SwiftData
import SwiftUI

struct BookDetailView: View {
    @Bindable var book: Book

    @Environment(\.modelContext) private var modelContext
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        List {
            Section {
                HStack {
                    Spacer()
                    CoverImageView(url: book.coverURL, width: 120, height: 180)
                    Spacer()
                }
                .listRowBackground(Color.clear)
            }

            Section("Details") {
                LabeledContent("Titel", value: book.title)
                if !book.authors.isEmpty {
                    LabeledContent("Autor", value: book.authorsDisplayText)
                }
                if let isbn = book.isbn {
                    LabeledContent("ISBN", value: isbn)
                }
                if let publisher = book.publisher {
                    LabeledContent("Verlag", value: publisher)
                }
                if let publishYear = book.publishYear {
                    LabeledContent("Erscheinungsjahr", value: String(publishYear))
                }
            }

            Section {
                Button(book.status.other.moveActionTitle, systemImage: "arrow.left.arrow.right") {
                    book.status = book.status.other
                }

                Button("Buch löschen", systemImage: "trash", role: .destructive) {
                    modelContext.delete(book)
                    dismiss()
                }
            }
        }
        .navigationTitle(book.title)
        .navigationBarTitleDisplayMode(.inline)
    }
}
