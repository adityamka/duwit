import Foundation

let indonesia = Locale(identifier: "id_ID")

func rupiah(_ value: Int) -> String {
    let digits = abs(value).formatted(.number.locale(indonesia))
    return (value < 0 ? "−Rp" : "Rp") + digits
}

func amount(_ raw: String) -> Int? {
    let input = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard input.range(of: #"^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)$"#, options: .regularExpression) != nil,
          let n = Int(input.replacingOccurrences(of: ".", with: "")),
          (1...999_999_999_999).contains(n) else { return nil }
    return n
}

func dateLabel(_ date: Date, _ pattern: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = indonesia
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.dateFormat = pattern
    return formatter.string(from: date)
}

enum Category: String, Codable, CaseIterable, Identifiable {
    case food = "Makanan", ride = "Transportasi", shopping = "Belanja", bills = "Tagihan"
    case health = "Kesehatan", leisure = "Hiburan", education = "Pendidikan", other = "Lainnya"
    case salary = "Gaji", trade = "Usaha", bonus = "Bonus", opening = "Saldo awal", extra = "Lain-lain"
    var id: String { rawValue }
    var income: Bool { [.salary, .trade, .bonus, .opening, .extra].contains(self) }
    var symbol: String {
        switch self {
        case .food: return "fork.knife"
        case .ride: return "car.fill"
        case .shopping: return "bag.fill"
        case .bills: return "bolt.fill"
        case .health: return "cross.case.fill"
        case .leisure: return "popcorn.fill"
        case .education: return "book.fill"
        case .other: return "square.grid.2x2.fill"
        case .salary: return "briefcase.fill"
        case .trade: return "storefront.fill"
        case .bonus: return "gift.fill"
        case .opening: return "wallet.pass.fill"
        case .extra: return "plus.circle.fill"
        }
    }
}

struct Entry: Identifiable, Codable, Equatable {
    var id = UUID()
    var date = Date()
    var title = ""
    var category: Category = .food
    var value = 0
    var member = "Saya"
    var signed: Int { category.income ? value : -value }
    var label: String { title.isEmpty ? category.rawValue : title }
}

struct Summary {
    var income = 0
    var expense = 0
    var balance: Int { income - expense }
    init(_ entries: [Entry]) {
        for entry in entries {
            if entry.category.income { income += entry.value }
            else { expense += entry.value }
        }
    }
}

struct Book: Codable, Equatable {
    var id = UUID()
    var revision = 0
    var destination: Destination?
    var entries: [Entry] = []
    var members = ["Saya"]
    var budgets: [String: Int] = [:]
    var reminderMinute: Int?
    var recent: [Entry] { entries.sorted { $0.date > $1.date } }
    func month(_ date: Date) -> [Entry] {
        let cal = Calendar(identifier: .gregorian)
        return recent.filter { cal.isDate($0.date, equalTo: date, toGranularity: .month) }
    }

    mutating func save(_ entry: Entry) {
        entries.removeAll { $0.id == entry.id }
        entries.insert(entry, at: 0)
    }

    // Protect spreadsheet readers against notes interpreted as formulas.
    static func csvField(_ raw: String) -> String {
        let clean = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        let prefix = clean.first.map { "=+-@".contains($0) } == true ? "'" : ""
        return "\"" + prefix + clean.replacingOccurrences(of: "\"", with: "\"\"") + "\""
    }
    var csv: String {
        let header = "Tanggal,Keterangan,Kategori,Masuk,Keluar,Anggota,ID"
        let lines = recent.map { item in
            [dateLabel(item.date, "yyyy-MM-dd"), Self.csvField(item.label),
             Self.csvField(item.category.rawValue), String(max(item.signed, 0)),
             String(max(-item.signed, 0)), Self.csvField(item.member), item.id.uuidString]
                .joined(separator: ",")
        }
        return "\u{feff}" + ([header] + lines).joined(separator: "\r\n")
    }
}

struct Receipt {
    var total: Int?
    var merchant: String

    init(lines: [String]) {
        merchant = lines.first(where: { $0.rangeOfCharacter(from: .letters) != nil }) ?? ""
        let regex = try? NSRegularExpression(pattern: #"(?<![\d.,])(?:[0-9]{1,3}(?:[., ][0-9]{3})+|[0-9]{3,})(?:[.,]00)?(?![\d.,])"#)
        func number(_ text: String) -> Int? {
            guard let match = regex?.matches(in: text, range: NSRange(text.startIndex..., in: text)).last,
                  let range = Range(match.range, in: text) else { return nil }
            var value = String(text[range])
            if value.hasSuffix(",00") || value.hasSuffix(".00") { value.removeLast(3) }
            return amount(value.filter { $0.isNumber })
        }
        for (i, line) in lines.enumerated().reversed() {
            let s = line.lowercased()
            guard !["sub", "kembal", "tunai", "diskon", "hemat", "item", "pajak"].contains(where: { s.contains($0) }),
                  s.contains("total") || s.contains("tagihan") else { continue }
            let next = i + 1 < lines.count ? lines[i+1].lowercased() : ""
            total = number(s) ?? (next.replacingOccurrences(of: "rp", with: "").contains(where: { $0.isLetter }) ? nil : number(next))
            if total != nil { break }
        }
    }
}

struct Destination: Codable, Equatable {
    var endpoint: String
    var key: String
    var valid: Bool {
        endpoint.range(of: #"^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$"#, options: .regularExpression) != nil &&
        key.range(of: #"^[a-f0-9]{64}$"#, options: .regularExpression) != nil
    }
}
