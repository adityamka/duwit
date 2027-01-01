import Foundation

@main enum Checks {
    static func main() throws {
        precondition(amount("15.000") == 15000 && amount("10000") == 10000)
        for text in ["-1", "12.55", "10,50", "0", "1jt", "1000000000000"] {
            precondition(amount(text) == nil)
        }
        var book = Book()
        let now = Date()
        var shopping = Entry(date: now, title: "=1+1", category: .shopping, value: 50000)
        book.save(shopping)
        book.save(Entry(date: now, category: .salary, value: 1000000))
        shopping.value = 25000
        book.save(shopping)
        precondition(Summary(book.month(now)).balance == 975000 && book.entries.count == 2)
        precondition(book.month(now.addingTimeInterval(-35*86400)).isEmpty)
        precondition(book.csv.contains("'=1+1") && Book.csvField("a\"b") == "\"a\"\"b\"")
        let data = try JSONEncoder().encode(book)
        let copy = try JSONDecoder().decode(Book.self, from: data)
        precondition(book == copy)
        precondition(Receipt(lines:["Toko", "Subtotal 45.000", "TOTAL Rp 35.000,00", "Tunai 50.000"]).total == 35000)
        precondition(Receipt(lines:["TOTAL", "Rp 25,500.00", "Kembalian 4.500"]).total == 25500)
        precondition(Receipt(lines:["Subtotal 1.000", "Tunai 25.000"]).total == nil)
        print("Duwit bookkeeping checks passed")
    }
}
