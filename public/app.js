import { dateWIB, handle, active, totals, rupiah, help } from "./ledger.js";
const $ = (selector) => document.querySelector(selector);
const input = $("textarea"),
  log = $("#messages");
let rows = [],
  sequence = 0;
function element(tag, text, style = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = style;
  return el;
}
function bubble(text, mine = false) {
  const box = element(
    "div",
    text.replaceAll("*", ""),
    mine ? "bubble mine" : "bubble",
  );
  box.append(
    element(
      "small",
      new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }) + (mine ? "  ✓✓" : ""),
    ),
  );
  log.append(box);
  log.scrollTop = log.scrollHeight;
}
function draw() {
  const entries = active(rows);
  const sum = totals(entries);
  for (const key of Object.keys(sum))
    $("#" + key).textContent = rupiah(sum[key]);
  $("#count").textContent = entries.length + " transaksi aktif";
  const tbody = $("tbody");
  tbody.replaceChildren();
  for (const r of entries.reverse()) {
    const tr = element("tr", "");
    const tag = element("td", "");
    const index = [
      "Gaji",
      "Makanan",
      "Transportasi",
      "Belanja",
      "Tagihan",
    ].indexOf(r.category);
    tag.append(element("span", r.category, "tag c" + index));
    tr.append(
      element(
        "td",
        new Date(r.date).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "2-digit",
          timeZone: "Asia/Jakarta",
        }),
      ),
      element("td", r.note + " · " + r.member),
      tag,
      element(
        "td",
        (r.amount > 0 ? "+" : "") + rupiah(r.amount),
        r.amount > 0 ? "positive" : "negative",
      ),
    );
    tbody.append(tr);
  }
  $(".tablewrap").scrollTop = 0;
}
function submit(text) {
  if (!text.trim()) return;
  const result = handle(
    text,
    rows,
    String(++sequence),
    new Date(),
    $("#member").value,
  );
  rows.push(...result.additions);
  bubble(text, true);
  bubble(result.reply);
  input.value = "";
  draw();
}
function reset() {
  rows = [];
  $("#member").value = "Saya";
  const now = Date.now();
  [
    "Gaji 6jt",
    "Belanja mingguan 350rb",
    "Bensin 150rb",
    "Bayar listrik 280rb",
    "Ojek 22rb",
  ].forEach((text, i) => {
    rows.push(
      ...handle(
        text,
        rows,
        String(++sequence),
        new Date(now - (5 - i) * 86400000),
        i % 2 ? "Dina" : "Saya",
      ).additions,
    );
  });
  log.replaceChildren(element("span", "Hari ini", "day"));
  bubble(
    "Halo! 👋 Aku Duwit.\nKirim pengeluaran atau pemasukanmu di sini, nanti aku catat otomatis.",
  );
  submit("Makan siang 35rb");
}
$(".chat form").onsubmit = (e) => {
  e.preventDefault();
  submit(input.value);
  input.focus();
};
input.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    input.form.requestSubmit();
  }
};
for (const b of document.querySelectorAll(".examples button"))
  b.onclick = () => submit(b.textContent);
$("#restore").onclick = reset;
$("#member").onchange = () => {
  input.value = "";
  log.replaceChildren();
  bubble(
    "Sekarang kamu mengirim sebagai " +
      $("#member").value +
      ". Saldo tetap dibagi bersama keluarga.",
  );
};
$("#limit").onclick = () => submit("anggaran 1jt");
$("#family").onclick = () => submit("keluarga");
$("#sample").onclick = () => {
  const now = new Date();
  rows.push({
    id: String(++sequence),
    event: "Struk",
    member: $("#member").value,
    note: "Toko Melati",
    amount: 76500,
    category: "Belanja",
    date: dateWIB(now),
    time: +now,
  });
  bubble("Foto struk contoh", true);
  bubble(
    "Toko Melati • Belanja • Rp76.500\nSimulasi hasil pemindaian. Balas simpan struk atau abaikan struk dalam 15 menit.",
  );
  input.value = "simpan struk";
  input.focus();
};
$("#tips").textContent = help.replaceAll("*", "");
$("#guide").onclick = () => $("dialog").showModal();
$("#export").onclick = () => {
  const data = [
    ["Tanggal WIB", "Keterangan", "Anggota", "Kategori", "Masuk", "Keluar"],
    ...active(rows).map((r) => [
      r.date,
      r.note,
      r.member,
      r.category,
      Math.max(0, r.amount),
      Math.max(0, -r.amount),
    ]),
  ];
  const csv = data
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^([=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const link = element("a", "");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "duwit-demo.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
reset();
