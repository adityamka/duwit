import SwiftUI
import PhotosUI
import Vision
import UserNotifications

@MainActor
final class Wallet: ObservableObject {
    @Published private(set) var book = Book()
    @Published var error: String?
    @Published var syncing = "Menunggu koneksi"
    @Published var locked = false
    private let file = URL.applicationSupportDirectory.appending(path: "Duwit.json")

    init() { load() }

    func load() {
        do {
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: file.path) {
                book = try JSONDecoder().decode(Book.self, from: Data(contentsOf: file))
            }
            locked = false
        } catch {
            locked = true
        }
    }

    @discardableResult
    func update(_ change: (inout Book) -> Void) -> Bool {
        guard !locked else { return false }
        var copy = book
        change(&copy)
        copy.revision += 1
        do {
            let bytes = try JSONEncoder().encode(copy)
            try bytes.write(to: file, options: [.atomic, .completeFileProtection])
            book = copy
            return true
        } catch {
            self.error = "Tidak bisa menyimpan. Periksa ruang kosong di iPhone dan coba lagi."
            return false
        }
    }

    func setReminder(_ minutes: Int?) async {
        let center = UNUserNotificationCenter.current()
        let id = "duwit.daily"
        guard let minutes else {
            if update({ $0.reminderMinute = nil }) {
                center.removePendingNotificationRequests(withIdentifiers: [id])
            }
            return
        }
        do {
            guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                error = "Izinkan notifikasi Duwit di Pengaturan iPhone."
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "Waktunya mencatat"
            content.body = "Lengkapi transaksi hari ini dan lihat ringkasannya di Duwit."
            content.sound = .default
            let parts = DateComponents(hour: minutes / 60, minute: minutes % 60)
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: true)
            try await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
            if !update({ $0.reminderMinute = minutes }) {
                center.removePendingNotificationRequests(withIdentifiers: [id])
            }
        } catch { self.error = "Pengingat gagal dijadwalkan. Coba lagi." }
    }
}

@main
struct DuwitApp: App {
    @StateObject private var wallet = Wallet()
    var body: some Scene {
        WindowGroup {
            Group {
                if wallet.locked {
                    ContentUnavailableView {
                        Label("Data belum terbaca", systemImage: "lock.shield")
                    } description: {
                        Text("Buka kunci perangkat dan coba lagi. File lama tetap disimpan.")
                    } actions: { Button("Coba lagi") { wallet.load() } }
                } else {
                    MainScreen()
                }
            }
            .environmentObject(wallet)
            .environment(\.locale, indonesia)
            .tint(.pine)
        }
    }
}

extension Color {
    static let pine = Color(red: 0.04, green: 0.46, blue: 0.36)
    static let lime = Color(red: 0.79, green: 0.98, blue: 0.60)
    static let paper = Color(uiColor: .systemGroupedBackground)
    static let tile = Color(uiColor: .secondarySystemGroupedBackground)
}

extension View {
    func panel() -> some View {
        padding(18).frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.tile, in: RoundedRectangle(cornerRadius: 22))
    }
}

extension Category {
    var tint: Color {
        switch self {
        case .food: return .orange
        case .ride: return .blue
        case .shopping: return .pink
        case .bills: return .indigo
        case .health: return .red
        case .leisure: return .purple
        case .education: return .cyan
        case .other: return .secondary
        default: return .pine
        }
    }
}

struct Draft: Identifiable {
    let id = UUID()
    var entry: Entry
    var scanned = false
}

struct MainScreen: View {
    @EnvironmentObject var wallet: Wallet
    @Environment(\.scenePhase) private var phase
    @State private var tab = 0
    @State private var draft: Draft?
    @State private var photo: PhotosPickerItem?
    @State private var scanning = false

    var body: some View {
        TabView(selection: $tab) {
            NavigationStack {
                Home(tab: $tab, draft: $draft, photo: $photo)
            }.tabItem { Label("Beranda", systemImage: "house.fill") }.tag(0)
            NavigationStack {
                History(draft: $draft)
            }.tabItem { Label("Riwayat", systemImage: "list.bullet.rectangle") }.tag(1)
            NavigationStack {
                Reports()
            }.tabItem { Label("Laporan", systemImage: "chart.pie.fill") }.tag(2)
            NavigationStack {
                Settings()
            }.tabItem { Label("Dompet", systemImage: "wallet.pass.fill") }.tag(3)
        }
        .task(id: wallet.book.revision) {
            try? await Task.sleep(for: .milliseconds(400))
            if !Task.isCancelled { await wallet.upload() }
        }
        .onChange(of: phase) { _, p in if p == .active { Task { await wallet.upload() } } }
        .overlay {
            if scanning {
                ZStack {
                    Color.black.opacity(0.2).ignoresSafeArea()
                    ProgressView("Membaca struk…").padding(32).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 20))
                }
            }
        }
        .sheet(item: $draft) { item in
            Editor(draft: item)
        }
        .alert("Duwit", isPresented: Binding(get: { wallet.error != nil && draft == nil }, set: { if !$0 { wallet.error = nil } })) {
            Button("Tutup", role: .cancel) { wallet.error = nil }
        } message: { Text(wallet.error ?? "") }
        .onChange(of: photo) { _, selected in
            guard let selected else { return }
            scanning = true
            Task {
                defer { scanning = false; photo = nil }
                do {
                    guard let data = try await selected.loadTransferable(type: Data.self) else { throw CocoaError(.fileReadCorruptFile) }
                    let receipt = try await Task.detached(priority: .userInitiated) {
                        let request = VNRecognizeTextRequest()
                        request.recognitionLevel = .accurate
                        request.usesLanguageCorrection = false
                        try VNImageRequestHandler(data: data, options: [:]).perform([request])
                        let lines = request.results?.compactMap { $0.topCandidates(1).first?.string } ?? []
                        return Receipt(lines: lines)
                    }.value
                    let entry = Entry(title: String(receipt.merchant.prefix(70)), category: .shopping, value: receipt.total ?? 0)
                    draft = Draft(entry: entry, scanned: true)
                } catch { wallet.error = "Foto tidak terbaca. Pilih foto lain atau catat secara manual." }
            }
        }
    }
}
