import SwiftUI

extension Wallet {
    func upload() async {
        guard !locked, let destination = book.destination, destination.valid,
              let url = URL(string: destination.endpoint) else { return }
        let revision = book.revision
        let rows: [[String:Any]] = book.recent.map { entry in
            ["date": dateLabel(entry.date, "yyyy-MM-dd"), "value": entry.signed,
             "title": entry.label, "category": entry.category.rawValue,
             "id": entry.id.uuidString, "member": entry.member]
        }
        let payload: [String:Any] = ["book": book.id.uuidString, "revision": revision, "rows": rows, "key": destination.key]
        syncing = "Menyinkronkan…"
        do {
            var request = URLRequest(url: url, timeoutInterval: 40)
            request.httpMethod = "POST"
            request.setValue("text/plain;charset=UTF-8", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, _) = try await URLSession.shared.data(for: request)
            let result = try JSONDecoder().decode([String:String].self, from: data)
            guard revision == book.revision else { return }
            switch result["status"] {
            case "ok": syncing = "Tersalin ke Google Sheets"
            case "occupied": syncing = "Tab Transaksi sudah berisi data lain."
            case "device", "older": syncing = "Spreadsheet terhubung ke buku lain atau lebih baru."
            default: syncing = "Periksa kode dan pengaturan Apps Script."
            }
        } catch {
            if revision == book.revision { syncing = "Tersimpan lokal. Coba sinkronkan lagi." }
        }
    }
}

struct SyncSettings: View {
    @EnvironmentObject var wallet: Wallet
    @State private var url = ""
    @State private var code = ""
    var body: some View {
        let destination = Destination(endpoint: url.trimmingCharacters(in: .whitespacesAndNewlines), key: code.trimmingCharacters(in: .whitespacesAndNewlines))
        Section {
            if wallet.book.destination != nil {
                Text(wallet.syncing)
                Button("Sinkronkan sekarang") { Task { await wallet.upload() } }
                Button("Putuskan koneksi", role: .destructive) {
                    wallet.update { $0.destination = nil }
                }
            } else {
                TextField("URL Apps Script /exec", text: $url).textInputAutocapitalization(.never).autocorrectionDisabled()
                SecureField("Kode pribadi", text: $code)
                Button("Hubungkan") {
                    if wallet.update({ $0.destination = destination }) { code = ""; url = "" }
                }.disabled(!destination.valid)
            }
        } header: { Text("Google Sheets") } footer: {
            Text("Transaksi disalin satu arah ke tab Transaksi. Gunakan satu perangkat per buku. Perubahan di Sheets dapat tertimpa.")
        }
    }
}
