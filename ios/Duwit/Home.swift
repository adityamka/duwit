import SwiftUI
import PhotosUI

struct Home: View {
    @EnvironmentObject var wallet: Wallet
    @Binding var tab: Int
    @Binding var draft: Draft?
    @Binding var photo: PhotosPickerItem?
    @State private var hidden = false
    @State private var today = Date()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        let book = wallet.book
        let summary = Summary(book.month(today))
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack(spacing: 9) {
                    Image(systemName: "wallet.pass.fill").foregroundStyle(Color.lime).padding(9)
                        .background(Color.pine, in: RoundedRectangle(cornerRadius: 12))
                    Text("Duwit").font(.system(size: 28, weight: .bold, design: .rounded))
                    Spacer()
                    Button { tab = 3 } label: {
                        Label("Keluarga", systemImage: "person.2.fill").font(.subheadline.weight(.medium))
                            .padding(.horizontal, 12).padding(.vertical, 9).background(Color.tile, in: Capsule())
                    }
                }
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        Text("Saldo keluarga").font(.subheadline)
                        Spacer()
                        Button { hidden.toggle() } label: {
                            Image(systemName: hidden ? "eye.slash" : "eye")
                                .frame(width: 36, height: 32)
                        }.accessibilityLabel(hidden ? "Tampilkan saldo" : "Sembunyikan saldo")
                    }
                    Text(hidden ? "•••••••" : rupiah(Summary(book.entries).balance))
                        .font(.system(size: 36, weight: .bold, design: .rounded))
                        .lineLimit(1).minimumScaleFactor(0.45)
                    Text(dateLabel(today, "MMMM yyyy")).font(.caption.weight(.semibold)).foregroundStyle(Color.lime)
                    Divider().overlay(.white.opacity(0.25))
                    HStack {
                        metric("Masuk", summary.income, "arrow.down.left", .lime)
                        metric("Keluar", summary.expense, "arrow.up.right", Color(red: 1, green: 0.75, blue: 0.62))
                    }
                }
                .foregroundStyle(.white).padding(22)
                .background {
                    ZStack(alignment: .topTrailing) {
                        LinearGradient(colors: [Color(red: 0.025, green: 0.22, blue: 0.2), Color.pine], startPoint: .bottomLeading, endPoint: .topTrailing)
                        ForEach(0..<4, id: \.self) { i in
                            Circle().stroke(.white.opacity(0.06), lineWidth: 12)
                                .frame(width: CGFloat(115 + 42*i), height: CGFloat(115 + 42*i))
                                .offset(x: CGFloat(50 + 21*i), y: CGFloat(-56 - 21*i))
                        }
                    }.clipShape(RoundedRectangle(cornerRadius: 26))
                }
                HStack(spacing: 12) {
                    Button { draft = Draft(entry: Entry()) } label: {
                        Label("Catat", systemImage: "plus").frame(maxWidth: .infinity).frame(height: 54)
                            .foregroundStyle(.white).background(Color.pine, in: RoundedRectangle(cornerRadius: 17))
                    }
                    PhotosPicker(selection: $photo, matching: .images) {
                        Label("Foto struk", systemImage: "doc.viewfinder").frame(maxWidth: .infinity).frame(height: 54)
                            .background(Color.tile, in: RoundedRectangle(cornerRadius: 17))
                    }
                }.font(.headline)
                NavigationLink {
                    BudgetEditor(month: today)
                } label: {
                    BudgetCard(month: today)
                }.buttonStyle(.plain)
                HStack {
                    Text("Transaksi terbaru").font(.headline)
                    Spacer()
                    Button("Semua") { tab = 1 }.font(.subheadline.weight(.semibold))
                }
                if book.entries.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "tray").font(.title).foregroundStyle(Color.pine)
                        Text("Belum ada transaksi").font(.headline)
                        Text("Mulai dengan saldo awal atau pengeluaran hari ini.").font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                        Button("Tambah saldo awal") { draft = Draft(entry: Entry(category: .opening)) }
                    }.frame(maxWidth: .infinity).panel()
                } else {
                    VStack(spacing: 16) {
                        ForEach(book.recent.prefix(5)) { entry in
                            Button { draft = Draft(entry: entry) } label: { EntryRow(entry: entry, hidden: hidden) }.buttonStyle(.plain)
                        }
                    }.panel()
                }
            }.padding(18)
        }
        .background(Color.paper)
        .onAppear { today = Date() }
        .onChange(of: phase) { _, p in if p == .active { today = Date() } }
        .onReceive(NotificationCenter.default.publisher(for: .NSCalendarDayChanged)) { _ in today = Date() }
    }

    func metric(_ name: String, _ value: Int, _ icon: String, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 5) {
                Image(systemName: icon).foregroundStyle(color)
                Text(name)
            }.font(.caption.weight(.medium))
            Text(hidden ? "••••••" : rupiah(value)).font(.headline).lineLimit(1).minimumScaleFactor(0.5)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct EntryRow: View {
    let entry: Entry
    var hidden = false
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: entry.category.symbol).foregroundStyle(entry.category.tint)
                .frame(width: 42, height: 42).background(entry.category.tint.opacity(0.12), in: Circle())
            VStack(alignment: .leading, spacing: 4) {
                Text(entry.label).font(.subheadline.weight(.semibold)).lineLimit(1)
                Text(entry.member + " · " + dateLabel(entry.date, "d MMM yy")).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer(minLength: 1)
            Text(hidden ? "•••••" : (entry.category.income ? "+" : "−") + rupiah(entry.value))
                .font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.6)
                .foregroundStyle(entry.category.income ? Color.pine : Color.primary)
        }.contentShape(Rectangle())
    }
}

struct History: View {
    @EnvironmentObject var wallet: Wallet
    @Binding var draft: Draft?
    @State private var query = ""
    var body: some View {
        let filtered = wallet.book.recent.filter { entry in
            query.isEmpty || [entry.label, entry.category.rawValue, entry.member, String(entry.value), dateLabel(entry.date, "d MMMM yyyy")]
                .contains { $0.localizedCaseInsensitiveContains(query) }
        }
        List(filtered) { entry in
            Button { draft = Draft(entry: entry) } label: {
                EntryRow(entry: entry).padding(.vertical, 4)
            }.buttonStyle(.plain)
        }
        .navigationTitle("Riwayat")
        .searchable(text: $query, prompt: "Cari kategori, anggota, atau tanggal")
        .overlay { if filtered.isEmpty { ContentUnavailableView("Tidak ada transaksi", systemImage: "magnifyingglass") } }
        .toolbar {
            Button("Catat", systemImage: "plus") { draft = Draft(entry: Entry()) }
        }
    }
}

struct Editor: View {
    @EnvironmentObject var wallet: Wallet
    @Environment(\.dismiss) private var dismiss
    @State private var item: Entry
    @State private var raw: String
    @State private var delete = false
    let scanned: Bool

    init(draft: Draft) {
        _item = State(initialValue: draft.entry)
        _raw = State(initialValue: draft.entry.value > 0 ? String(draft.entry.value) : "")
        scanned = draft.scanned
    }

    var body: some View {
        let editing = wallet.book.entries.contains { $0.id == item.id }
        NavigationStack {
            Form {
                if scanned {
                    Section {
                        Label("Periksa toko dan total belanja sebelum menyimpan.", systemImage: "doc.viewfinder")
                        if raw.isEmpty { Text("Total belum terbaca. Isi nominal secara manual.").foregroundStyle(.secondary) }
                    }
                }
                Picker("Jenis", selection: Binding(get: { item.category.income }, set: { item.category = $0 ? .salary : .food })) {
                    Text("Pengeluaran").tag(false)
                    Text("Pemasukan").tag(true)
                }.pickerStyle(.segmented)
                Section("Nominal rupiah") {
                    TextField("0", text: $raw).keyboardType(.numberPad).font(.title.bold())
                    if let n = amount(raw) { Text(rupiah(n)).foregroundStyle(Color.pine) }
                    else if !raw.isEmpty { Text("Isi 1–12 digit tanpa pecahan.").foregroundStyle(.red) }
                }
                Section {
                    TextField("Keterangan, misalnya Makan siang", text: $item.title)
                    Picker("Kategori", selection: $item.category) {
                        ForEach(Category.allCases.filter { $0.income == item.category.income }) { category in
                            Label(category.rawValue, systemImage: category.symbol).tag(category)
                        }
                    }
                    Picker("Anggota", selection: $item.member) {
                        ForEach(wallet.book.members, id: \.self) { name in Text(name).tag(name) }
                    }
                    DatePicker("Tanggal", selection: $item.date, in: ...Date(), displayedComponents: [.date])
                }
                if editing {
                    Button("Hapus transaksi", role: .destructive) { delete = true }
                }
                if let error = wallet.error { Text(error).foregroundStyle(.red) }
            }
            .navigationTitle(editing ? "Ubah transaksi" : "Catat transaksi")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Batal") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Simpan") {
                        guard let n = amount(raw) else { return }
                        item.title = item.title.trimmingCharacters(in: .whitespacesAndNewlines)
                        item.value = n
                        if wallet.update({ $0.save(item) }) { dismiss() }
                    }.disabled(amount(raw) == nil)
                }
            }
            .confirmationDialog("Hapus transaksi ini secara permanen?", isPresented: $delete, titleVisibility: .visible) {
                Button("Hapus", role: .destructive) {
                    if wallet.update({ book in book.entries.removeAll { $0.id == item.id } }) { dismiss() }
                }
            }
        }
    }
}
