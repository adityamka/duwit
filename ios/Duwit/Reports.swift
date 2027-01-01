import SwiftUI
import Charts
import UniformTypeIdentifiers

struct BudgetCard: View {
    @EnvironmentObject var wallet: Wallet
    let month: Date
    var body: some View {
        let spent = Summary(wallet.book.month(month)).expense
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label("Anggaran bulan ini", systemImage: "target").font(.headline)
                Spacer()
                Image(systemName: "chevron.right").font(.caption).foregroundStyle(.secondary)
            }
            if let limit = wallet.book.budgets[dateLabel(month, "yyyy-MM")] {
                let ratio = Double(spent) / Double(limit)
                ProgressView(value: min(1, ratio)).tint(ratio >= 1 ? Color.red : ratio >= 0.8 ? .orange : .pine)
                Text((spent > limit ? "Melebihi " : "Sisa ") + rupiah(abs(limit - spent)) + " dari " + rupiah(limit)).font(.subheadline)
                if ratio >= 0.8 { Text("Terpakai \(Int(ratio * 100))%").foregroundStyle(.orange).font(.caption.bold()) }
            } else {
                Text("Atur batas pengeluaran keluarga").foregroundStyle(.secondary).font(.subheadline)
            }
        }.panel()
    }
}

struct BudgetEditor: View {
    @EnvironmentObject var wallet: Wallet
    @Environment(\.dismiss) private var dismiss
    let month: Date
    @State private var input = ""
    var key: String { dateLabel(month, "yyyy-MM") }
    var body: some View {
        Form {
            Section(dateLabel(month, "MMMM yyyy")) {
                TextField("Batas pengeluaran", text: $input).keyboardType(.numberPad)
                if let limit = amount(input) { Text(rupiah(limit)).foregroundStyle(Color.pine) }
            }
            Button("Simpan anggaran") {
                if let limit = amount(input), wallet.update({ $0.budgets[key] = limit }) { dismiss() }
            }.disabled(amount(input) == nil)
            if wallet.book.budgets[key] != nil {
                Button("Hapus batas bulan ini", role: .destructive) {
                    if wallet.update({ $0.budgets[key] = nil }) { dismiss() }
                }
            }
        }.navigationTitle("Anggaran")
        .onAppear { input = wallet.book.budgets[key].map { String($0) } ?? "" }
    }
}

struct Slice: Identifiable {
    let category: Category
    let value: Int
    var id: String { category.id }
}

struct Reports: View {
    @EnvironmentObject var wallet: Wallet
    @State private var offset = 0
    @State private var anchor = Date()
    var month: Date { Calendar(identifier: .gregorian).date(byAdding: .month, value: offset, to: anchor) ?? anchor }
    var body: some View {
        let rows = wallet.book.month(month)
        let sum = Summary(rows)
        let parts = Category.allCases.filter { !$0.income }.map { category in
            Slice(category: category, value: Summary(rows.filter { $0.category == category }).expense)
        }.filter { $0.value > 0 }.sorted { $0.value > $1.value }
        ScrollView {
            VStack(spacing: 18) {
                HStack {
                    Button("Sebelumnya", systemImage: "chevron.left") { offset -= 1 }
                    Spacer()
                    Text(dateLabel(month, "MMMM yyyy")).font(.headline)
                    Spacer()
                    Button("Selanjutnya", systemImage: "chevron.right") { offset += 1 }.disabled(offset == 0)
                }.labelStyle(.iconOnly).padding(.horizontal, 8)
                VStack(spacing: 12) {
                    LabeledContent("Pemasukan", value: rupiah(sum.income))
                    LabeledContent("Pengeluaran", value: rupiah(sum.expense))
                    Divider()
                    LabeledContent("Selisih", value: rupiah(sum.balance)).bold()
                }.panel()
                VStack(alignment: .leading, spacing: 14) {
                    Text("Pengeluaran per kategori").font(.headline)
                    if parts.isEmpty { Text("Belum ada pengeluaran.").foregroundStyle(.secondary) }
                    else {
                        Chart(parts) { part in
                            SectorMark(angle: .value("Pengeluaran", part.value), innerRadius: .ratio(0.66), angularInset: 1.4)
                                .foregroundStyle(part.category.tint)
                                .accessibilityLabel(part.category.rawValue)
                        }.frame(height: 176)
                        ForEach(parts) { part in
                            HStack {
                                Circle().fill(part.category.tint).frame(width: 10, height: 10)
                                Text(part.category.rawValue)
                                Spacer()
                                Text(rupiah(part.value)).bold()
                            }.font(.subheadline)
                        }
                    }
                }.panel()
                VStack(alignment: .leading, spacing: 15) {
                    Text("Per anggota").font(.headline)
                    ForEach(wallet.book.members, id: \.self) { member in
                        let personal = Summary(rows.filter { $0.member == member })
                        VStack(alignment: .leading, spacing: 4) {
                            Text(member).font(.subheadline.bold())
                            Text("Masuk \(rupiah(personal.income)) · Keluar \(rupiah(personal.expense))").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }.panel()
            }.padding()
        }.background(Color.paper).navigationTitle("Laporan").onAppear { anchor = Date() }
    }
}

struct Export: FileDocument {
    static var readableContentTypes: [UTType] { [.commaSeparatedText] }
    let bytes: Data
    init(_ book: Book) { bytes = Data(book.csv.utf8) }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        bytes = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: bytes)
    }
}

struct Settings: View {
    @EnvironmentObject var wallet: Wallet
    @State private var newName = ""
    @State private var time = Date()
    @State private var exporting = false
    @State private var busy = false
    @State private var file: Export?
    var name: String { newName.trimmingCharacters(in: .whitespacesAndNewlines) }
    var body: some View {
        Form {
            Section {
                ForEach(wallet.book.members, id: \.self) { member in
                    Label(member, systemImage: "person.circle.fill")
                }
                HStack {
                    TextField("Nama anggota", text: $newName)
                    Button("Tambah") {
                        if wallet.update({ $0.members.append(name) }) { newName = "" }
                    }.disabled(name.isEmpty || name.count > 30 || wallet.book.members.contains(where: { $0.localizedCaseInsensitiveCompare(name) == .orderedSame }))
                }
            } header: { Text("Keluarga") } footer: {
                Text("Pilih nama saat mencatat. Semua anggota menggunakan buku yang sama di iPhone ini.")
            }
            SyncSettings()
            Section("Pengingat harian") {
                if let m = wallet.book.reminderMinute {
                    Text(String(format: "Aktif pukul %02d.%02d", m / 60, m % 60))
                }
                DatePicker("Jam", selection: $time, displayedComponents: .hourAndMinute)
                Button("Simpan pengingat") {
                    let cal = Calendar.current
                    schedule(cal.component(.hour, from: time) * 60 + cal.component(.minute, from: time))
                }
                if wallet.book.reminderMinute != nil {
                    Button("Matikan", role: .destructive) { schedule(nil) }
                }
            }.disabled(busy)
            Section {
                Button {
                    file = Export(wallet.book)
                    exporting = true
                } label: { Label("Ekspor transaksi CSV", systemImage: "square.and.arrow.up") }
                .disabled(wallet.book.entries.isEmpty)
            } header: { Text("Data") } footer: {
                Text("Simpan CSV di File untuk dibuka di Numbers atau Google Sheets. File memuat data pribadi. Ekspor sebelum menghapus aplikasi.")
            }
        }
        .navigationTitle("Dompet")
        .onAppear {
            let m = wallet.book.reminderMinute ?? 1200
            time = Calendar.current.date(bySettingHour: m/60, minute: m%60, second: 0, of: Date()) ?? Date()
        }
        .fileExporter(isPresented: $exporting, document: file, contentType: .commaSeparatedText, defaultFilename: "Duwit-"+dateLabel(Date(), "yyyy-MM-dd")) { result in
            if case .failure = result { wallet.error = "Ekspor gagal. Periksa lokasi penyimpanan." }
        }
    }
    func schedule(_ minutes: Int?) {
        busy = true
        Task {
            await wallet.setReminder(minutes)
            busy = false
        }
    }
}
