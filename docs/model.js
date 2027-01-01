export const money = (n) =>
  (n < 0 ? "−" : "") + "Rp" + Math.abs(n).toLocaleString("id-ID");
export const day = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export function amount(text) {
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(text)) return 0;
  const n = Number(text.replaceAll(".", ""));
  return n > 0 && n <= 999999999999 ? n : 0;
}
export function readTotal(text) {
  const lines = text.toLowerCase().split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (
      !/total|tagihan/.test(line) ||
      /sub|tunai|kembal|item|hemat|diskon|pajak/.test(line)
    )
      continue;
    const next = lines[i + 1] || "";
    const candidate = /\d{3}/.test(line)
      ? line
      : next.replace("rp", "").match(/[a-z]/)
        ? ""
        : next;
    const value = candidate
      .match(/(?:\d{1,3}(?:[., ]\d{3})+|\d{3,})(?:[.,]00)?/g)
      ?.at(-1);
    if (value) return amount(value.replace(/[.,]00$/, "").replace(/\D/g, ""));
  }
  return 0;
}
export function csv(rows) {
  const safe = (text) =>
    '"' +
    String(text)
      .trim()
      .replace(/^([=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return (
    "\ufeff" +
    [
      [
        "Tanggal",
        "Keterangan",
        "Kategori",
        "Masuk",
        "Keluar",
        "Anggota",
        "ID",
        "Platform",
        "Tujuan",
        "Nilai pindahan",
      ],
      ...rows.map((r) => [
        r.date,
        r.title || r.category,
        r.category,
        Math.max(0, r.value),
        r.to ? 0 : Math.max(0, -r.value),
        r.member,
        r.id,
        r.fund || "",
        r.target || "",
        r.to ? -r.value : 0,
      ]),
    ]
      .map((a) => a.map(safe).join(","))
      .join("\r\n")
  );
}
