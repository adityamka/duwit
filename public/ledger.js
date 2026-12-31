const categories = [
  ["Gaji", /\b(gaji|salary|thr|bonus|upah|payroll)\b/i],
  ["Usaha", /\b(jual|jualan|penjualan|freelance|komisi|proyek)\b/i],
  [
    "Makanan",
    /\b(makan|sarapan|nasi|kopi|ngopi|bakso|jajan|minum|gofood|ayam|soto|warteg|mie|teh|grabfood)\b/i,
  ],
  [
    "Transportasi",
    /\b(ojol|gojek|grab|bensin|bbm|parkir|tol|kereta|bus|ongkos|ojek|krl|transport)\b/i,
  ],
  [
    "Tagihan",
    /\b(listrik|air|sewa|kontrakan|kos|internet|wifi|pulsa|cicilan|pdam)\b/i,
  ],
  [
    "Belanja",
    /\b(belanja|baju|sepatu|alfamart|indomaret|pasar|shopee|tokopedia)\b/i,
  ],
  ["Kesehatan", /\b(obat|dokter|apotek|rs|vitamin|bpjs)\b/i],
  ["Hiburan", /\b(bioskop|netflix|nonton|game|spotify|liburan)\b/i],
];

export const rupiah = (n) =>
  (n < 0 ? "−" : "") + "Rp" + Math.abs(n).toLocaleString("id-ID");
export const dateWIB = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

export const help = `*Duwit • Panduan*
Kirim satu transaksi per baris.
• kopi 18rb
• gaji 5,5jt
• + 250000 hadiah
• kemarin beli buku 75k #Pendidikan
• 2026-03-05 parkir 2.000
Gunakan + untuk uang masuk dan - untuk keluar.

• anggaran 3jt (batas keluarga bulan ini)
• anggaran (cek pemakaian)
• ingatkan 08:00 Catat belanja (setiap hari, WIB)
• hapus pengingat
• laporan otomatis on atau off (rekap kemarin pukul 07.00 WIB)
• keluarga (rekap per anggota bulan ini)
Foto struk dikirim ke Gemini jika fitur aktif. Tutupi data sensitif. Balas simpan struk untuk menyetujui. Semua anggota dapat melihat riwayat transaksi bersama.

Ketik saldo, hari ini, kemarin, bulan ini, bulan lalu, laporan 2026-03, riwayat, atau batal terakhir. Saldo dihitung dari semua catatan aktif.`;

function nominal(raw, unit) {
  const scale = !unit ? 0 : /^(jt|juta)$/i.test(unit) ? 6 : 3;
  const [whole, decimal = ""] = raw.split(",");
  if (
    !/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(whole) ||
    decimal.slice(scale).match(/[1-9]/)
  )
    return;
  return Number(
    whole.replaceAll(".", "") + decimal.slice(0, scale).padEnd(scale, "0"),
  );
}

function parseLine(line, now) {
  let date = dateWIB(now);
  line = line.trim().replace(/\s+/g, " ");
  const day = line
    .match(/^(kemarin|hari ini|\d{4}-\d{2}-\d{2}) /i)?.[1]
    .toLowerCase();
  if (day) {
    line = line.slice(day.length + 1);
    if (day === "kemarin") date = dateWIB(new Date(+now - 86400000));
    if (/^\d/.test(day)) {
      const parsed = new Date(day);
      if (!Number.isFinite(+parsed) || dateWIB(parsed) !== day || day > date)
        return;
      date = day;
    }
  }
  const tag = line.match(/\s+#([\p{L}][\p{L}_-]{0,29})$/u);
  if (tag) line = line.slice(0, tag.index);
  const prefix =
    line.match(/^([+-]|(?:pemasukan|pengeluaran|masuk|keluar)\b)\s*/i)?.[0] ??
    "";
  line = line.slice(prefix.length);
  const matches = [
    ...line.matchAll(
      /(?:^|\s)(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)(?:\s*(ribu|rb|k|juta|jt))?(?=\s|$)/gi,
    ),
  ];
  if (matches.length !== 1) return;
  const [match, raw, unit] = matches[0];
  const amount = nominal(raw, unit);
  const note = line.replace(match, " ").trim();
  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 1e12 ||
    !/\p{L}/u.test(note) ||
    note.length > 100 ||
    /[\d#=+@]|^-|\b(rp|ribu|juta|rb|jt|kemarin|besok)\b/i.test(note)
  )
    return;
  const income = prefix
    ? /^(\+|pemasukan|masuk)/i.test(prefix)
    : /^(?:terima|dapat|dapet|gaji|bonus|thr|upah|komisi|jualan|jual|penjualan|freelance|refund|saldo awal)\b/i.test(
        note,
      );
  const category =
    tag?.[1] ?? categories.find(([, re]) => re.test(note))?.[0] ?? "Lainnya";
  return { date, note, category, amount: income ? amount : -amount };
}

export function active(rows) {
  const voided = new Set(rows.filter((r) => r.cancel).map((r) => r.cancel));
  return rows.filter((r) => !r.event && !r.cancel && !voided.has(r.id));
}

export function totals(rows) {
  let income = 0,
    expense = 0;
  for (const { amount } of rows) {
    if (amount > 0) income += amount;
    else expense -= amount;
  }
  return { income, expense, balance: income - expense };
}

function summary(title, rows) {
  const { income, expense, balance } = totals(rows);
  const grouped = new Map();
  for (const { amount, category } of rows) {
    if (amount < 0)
      grouped.set(category, (grouped.get(category) || 0) - amount);
  }
  const lines = [...grouped]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([cat, n]) => cat + " " + rupiah(n));
  return [
    `*${title}* • ${rows.length} transaksi`,
    "Masuk " + rupiah(income),
    "Keluar " + rupiah(expense),
    (title === "Saldo" ? "Saldo " : "Selisih ") + rupiah(balance),
    ...(lines.length ? ["", "*Pengeluaran terbesar*", ...lines] : []),
  ].join("\n");
}

const describe = (r) =>
  `${r.date} • ${r.member || "Saya"} • ${r.note} • ${r.category} • ${r.amount > 0 ? "+" : ""}${rupiah(r.amount)}`;
function receipt(rows) {
  return rows[0].cancel
    ? "Pembatalan tercatat. Riwayat asli tetap tersedia di spreadsheet."
    : ["✅ *Tercatat*", ...rows.map(describe)].join("\n");
}

// Pure command handler shared by the simulator and the webhook.
// An immutable event per cancellation keeps the original rows auditable.
export function budget(rows, date) {
  const month = date.slice(0, 7);
  const current = rows.findLast(
    (r) => r.event === "Anggaran" && r.date.startsWith(month),
  );
  if (!current) return null;
  const { expense } = totals(
    active(rows).filter((r) => r.date.startsWith(month)),
  );
  const left = current.amount - expense;
  const percent = Math.floor((100 * expense) / current.amount);
  return {
    percent,
    text: `Anggaran keluarga ${month}: ${rupiah(current.amount)}. Terpakai ${rupiah(expense)} (${percent}%). ${left < 0 ? "Melebihi batas" : "Sisa"} ${rupiah(Math.abs(left))}.`,
  };
}

export function handle(text, rows, id, now = new Date(), member = "Saya") {
  const previous = rows.filter((r) => r.id === id);
  if (previous.length)
    return {
      reply: previous[0].event
        ? "Permintaan sudah tercatat."
        : receipt(previous),
      additions: [],
    };
  const date = dateWIB(now);
  const mine = rows.filter((r) => r.member === member);
  const event = (event, note, amount = 0) => [
    { id, date, member, event, note, amount, time: +now },
  ];
  const entries = active(rows);
  const command = text.trim().toLowerCase().replace(/\s+/g, " ");
  let reply;
  let additions = [];
  if (command === "anggaran")
    reply =
      budget(rows, date)?.text ??
      "Belum ada anggaran bulan ini. Contoh: anggaran 3jt";
  else if (command.startsWith("anggaran ")) {
    const parts = command.match(
      /^anggaran (?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(ribu|rb|k|juta|jt)?$/,
    );
    const value = parts && nominal(parts[1], parts[2]);
    if (!Number.isSafeInteger(value) || value < 1 || value > 1e12)
      reply = "Contoh: anggaran 3jt";
    else {
      additions = event("Anggaran", "Batas bulan ini", value);
      reply = budget(rows.concat(additions), date).text;
    }
  } else if (command === "keluarga") {
    const month = entries.filter((r) => r.date.startsWith(date.slice(0, 7)));
    const members = [...new Set(month.map((r) => r.member))];
    reply = [
      "Dompet keluarga • " + date.slice(0, 7),
      ...members.map((m) => {
        const t = totals(month.filter((r) => r.member === m));
        return (
          m + ": masuk " + rupiah(t.income) + ", keluar " + rupiah(t.expense)
        );
      }),
      "Selisih " + rupiah(totals(month).balance),
    ].join("\n");
  } else if (command.startsWith("ingatkan") || command === "hapus pengingat") {
    const time = command.match(
      /^ingatkan ((?:[01]\d|2[0-3]):[0-5]\d) (.{1,100})$/,
    );
    if (!time && command !== "hapus pengingat")
      reply = "Contoh: ingatkan 08:00 Bayar listrik";
    else {
      additions = event("Pengingat", time ? time[1] + " " + time[2] : "off");
      reply = time
        ? "Pengingat harian aktif pukul " +
          time[1] +
          " WIB. Menggantikan pengingat sebelumnya."
        : "Pengingat dimatikan.";
    }
  } else if (command.startsWith("laporan otomatis")) {
    if (!/^laporan otomatis (on|off)$/.test(command))
      reply = "Ketik laporan otomatis on atau laporan otomatis off.";
    else {
      additions = event("Laporan", command.split(" ").at(-1));
      reply = command.endsWith(" on")
        ? "Laporan harian aktif pukul 07.00 WIB."
        : "Laporan otomatis dimatikan.";
    }
  } else if (command === "simpan struk" || command === "abaikan struk") {
    const draft = mine.findLast((r) => r.event === "Struk");
    if (
      !draft ||
      mine.some((r) => r.ref === draft.id) ||
      +now - draft.time > 900000 ||
      +now < draft.time
    )
      reply = "Tidak ada struk aktif. Kirim foto baru.";
    else if (command === "abaikan struk") {
      additions = event("Diabaikan", "Struk");
      additions[0].ref = draft.id;
      reply = "Struk diabaikan.";
    } else
      additions = [
        {
          id,
          date: draft.date,
          ref: draft.id,
          note: draft.note,
          category: draft.category,
          amount: -draft.amount,
        },
      ];
  } else if (
    [
      "halo",
      "hai",
      "hi",
      "menu",
      "bantuan",
      "help",
      "mulai",
      "/start",
    ].includes(command)
  )
    reply = help;
  else if (command === "riwayat")
    reply = entries.length
      ? [
          "*10 catatan terakhir*",
          ...entries.slice(-10).reverse().map(describe),
        ].join("\n")
      : "Belum ada transaksi.";
  else if (command === "saldo") reply = summary("Saldo", entries);
  else if (
    /^(?:(?:laporan|rekap) )?(?:hari ini|kemarin|bulan ini|bulan lalu|\d{4}-(?:0[1-9]|1[0-2]))$/.test(
      command,
    ) ||
    ["laporan", "rekap"].includes(command)
  ) {
    const today = dateWIB(now);
    const period =
      command.match(/\d{4}-\d{2}$/)?.[0] ??
      (command.endsWith("hari ini")
        ? today
        : command.endsWith("kemarin")
          ? dateWIB(new Date(+now - 86400000))
          : command.endsWith("bulan lalu")
            ? dateWIB(
                new Date(+new Date(today.slice(0, 7) + "-01") - 86400000),
              ).slice(0, 7)
            : today.slice(0, 7));
    reply = summary(
      "Laporan " + period,
      entries.filter((r) => r.date.startsWith(period)),
    );
  } else if (command === "batal terakhir") {
    const target = entries.findLast((r) => r.member === member);
    if (!target) reply = "Belum ada transaksi untuk dibatalkan.";
    else additions = [{ id, date: dateWIB(now), cancel: target.id }];
  } else {
    const lines = text
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim());
    const parsed = lines.map((line) => parseLine(line, now));
    if (!lines.length || lines.length > 10 || parsed.some((t) => !t)) {
      reply =
        "Pesan belum dicatat. Kirim maksimal 10 baris, satu nominal dan keterangan per baris. Contoh: kopi 18rb atau + gaji 5jt. Ketik bantuan untuk panduan.";
    } else additions = parsed.map((t) => ({ ...t, id }));
  }
  additions = additions.map((r) => ({ ...r, member }));
  if (!reply) {
    reply = receipt(additions);
    if (
      additions.some((r) => r.amount < 0 && r.date.startsWith(date.slice(0, 7)))
    ) {
      const b = budget(rows.concat(additions), date);
      if (b?.percent >= 80) reply += "\n⚠️ " + b.text;
    }
  }
  return { reply, additions };
}
