import Foundation

/// A raw Dublin Core record as returned by the DNB SRU interface.
struct DNBRecord: Equatable {
    var titles: [String] = []
    var creators: [String] = []
    var publishers: [String] = []
    var dates: [String] = []
    var isbnIdentifiers: [String] = []
    var idn: String?
}

/// Parses `oai_dc` SRU responses into `DNBRecord`s.
final class DNBRecordParser: NSObject, XMLParserDelegate {
    private var records: [DNBRecord] = []
    private var currentRecord: DNBRecord?
    private var currentElement: String?
    private var currentIdentifierType: String?
    private var currentText = ""

    static func parse(_ data: Data) throws -> [DNBRecord] {
        let delegate = DNBRecordParser()
        let parser = XMLParser(data: data)
        parser.delegate = delegate
        guard parser.parse() else { throw BookSearchError.invalidResponse }
        return delegate.records
    }

    func parser(
        _ parser: XMLParser,
        didStartElement elementName: String,
        namespaceURI: String?,
        qualifiedName qName: String?,
        attributes attributeDict: [String: String] = [:]
    ) {
        if elementName == "record" {
            currentRecord = DNBRecord()
        }
        currentElement = elementName
        currentIdentifierType = attributeDict["xsi:type"]
        currentText = ""
    }

    func parser(_ parser: XMLParser, foundCharacters string: String) {
        currentText += string
    }

    func parser(
        _ parser: XMLParser,
        didEndElement elementName: String,
        namespaceURI: String?,
        qualifiedName qName: String?
    ) {
        defer {
            currentElement = nil
            currentText = ""
        }

        if elementName == "record" {
            if let currentRecord { records.append(currentRecord) }
            currentRecord = nil
            return
        }
        guard currentRecord != nil, currentElement == elementName else { return }

        let text = currentText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }

        switch elementName {
        case "dc:title": currentRecord?.titles.append(text)
        case "dc:creator": currentRecord?.creators.append(text)
        case "dc:publisher": currentRecord?.publishers.append(text)
        case "dc:date": currentRecord?.dates.append(text)
        case "dc:identifier":
            switch currentIdentifierType {
            case "tel:ISBN": currentRecord?.isbnIdentifiers.append(text)
            case "dnb:IDN": currentRecord?.idn = text
            default: break
            }
        default: break
        }
    }
}
