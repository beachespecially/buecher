import SwiftUI

/// Shows a book cover from a remote URL with a book icon as placeholder.
struct CoverImageView: View {
    let url: URL?
    var width: CGFloat = 44
    var height: CGFloat = 64

    var body: some View {
        AsyncImage(url: url) { phase in
            switch phase {
            case .success(let image):
                image
                    .resizable()
                    .scaledToFill()
            default:
                placeholder
            }
        }
        .frame(width: width, height: height)
        .clipShape(RoundedRectangle(cornerRadius: 4))
        .accessibilityHidden(true)
    }

    private var placeholder: some View {
        ZStack {
            Color.secondary.opacity(0.15)
            Image(systemName: "book.closed")
                .foregroundStyle(.secondary)
        }
    }
}
