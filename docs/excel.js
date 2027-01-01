import { zipSync, strToU8 } from "./vendor/fflate.js";
import { balances, funds, monthly, walletName } from "./ledger.js";
import { day } from "./model.js";

const MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pre = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const text = (value) =>
  String(value)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
const col = (i) => String.fromCharCode(65 + i);
const styles = `<styleSheet xmlns="${ns}">
<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0;[Red](&quot;Rp&quot; #,##0);&quot;–&quot;"/><numFmt numFmtId="165" formatCode="dd mmm yyyy"/></numFmts>
<fonts count="2"><font><sz val="11"/><color rgb="FF163942"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF196063"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function worksheet({ headers, widths, rows, currency = [], dates = [] }) {
  const content = [headers, ...rows]
    .map((row, i) => {
      const cells = row
        .map((v, j) => {
          const ref = col(j) + (i + 1);
          if (i && dates.includes(j))
            return `<c r="${ref}" s="3"><v>${Date.parse(v + "T00:00:00Z") / 86400000 + 25569}</v></c>`;
          if (typeof v === "number")
            return `<c r="${ref}" s="${currency.includes(j) ? 2 : 0}"><v>${v}</v></c>`;
          // Explicit strings keep user notes as text, even when they start with "=".
          return `<c r="${ref}" t="inlineStr" s="${i ? 0 : 1}"><is><t xml:space="preserve">${text(v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${i + 1}" ht="${i ? 18 : 24}" customHeight="1">${cells}</row>`;
    })
    .join("");
  return `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${content}</sheetData><autoFilter ref="A1:${col(headers.length - 1)}${rows.length + 1}"/></worksheet>`;
}

export function excel(book, shared = false) {
  const stats = balances(book);
  const tables = [
    {
      name: "Ringkasan",
      headers: ["Duwit " + (shared ? "Bersama" : "Pribadi"), "Nilai"],
      widths: [32, 26],
      currency: [1],
      rows: [
        ["Tanggal ekspor", day()],
        ["Duwit Panas", stats.hot],
        ["Duwit Dingin", stats.cold],
        ["Total uang", stats.cash],
        ["Estimasi nilai aset", stats.assets],
        ["Total kekayaan", stats.total],
      ],
    },
    {
      name: "Transaksi",
      headers: [
        "Tanggal",
        "Keterangan",
        "Kategori",
        "Platform",
        "Tujuan",
        "Saldo awal",
        "Pemasukan",
        "Pengeluaran",
        "Pindahan",
        "Pencatat",
      ],
      widths: [18, 42, 22, 35, 35, 22, 22, 22, 22, 25],
      dates: [0],
      currency: [5, 6, 7, 8],
      rows: book.rows.map((r) => {
        const start = r.category === "Saldo awal";
        return [
          r.date,
          r.title || r.category,
          r.category,
          walletName(book, r.wallet),
          r.to ? walletName(book, r.to) : "",
          start ? r.value : 0,
          start ? 0 : Math.max(r.value, 0),
          r.to ? 0 : Math.max(-r.value, 0),
          r.to ? -r.value : 0,
          r.member,
        ];
      }),
    },
    {
      name: "Dana",
      headers: ["Jenis", "Platform", "Saldo"],
      widths: [24, 36, 24],
      currency: [2],
      rows: book.wallets.map((w) => [
        funds[w.fund],
        w.name,
        stats.byWallet.get(w.id),
      ]),
    },
    {
      name: "Aset",
      headers: [
        "Nama barang",
        "Jumlah unit",
        "Harga per unit",
        "Perkiraan nilai jual",
      ],
      widths: [40, 17, 24, 24],
      currency: [2, 3],
      rows: book.assets.map((a) => [a.name, a.qty, a.price, a.qty * a.price]),
    },
    {
      name: "Anggaran",
      headers: ["Bulan", "Batas", "Pengeluaran", "Sisa"],
      widths: [18, 22, 22, 22],
      currency: [1, 2, 3],
      rows: Object.keys(book.budgets)
        .sort()
        .map((p) => {
          const { limit, spent } = monthly(book, p);
          return [p, limit, spent, limit - spent];
        }),
    },
  ];
  const parts = {};
  const add = (name, xml) => {
    parts[name] = strToU8(pre + xml);
  };
  const links = (items) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([type, to], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${type}" Target="${to}"/>`).join("")}</Relationships>`;
  const paths = tables.map((_, i) => "worksheets/sheet" + (i + 1) + ".xml");
  const override = (file, type) =>
    `<Override PartName="/xl/${file}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`;
  add(
    "[Content_Types].xml",
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override("workbook.xml", "sheet.main")}${override("styles.xml", "styles")}${paths.map((path) => override(path, "worksheet")).join("")}</Types>`,
  );
  add("_rels/.rels", links([["officeDocument", "xl/workbook.xml"]]));
  add(
    "xl/workbook.xml",
    `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${tables.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
  );
  add(
    "xl/_rels/workbook.xml.rels",
    links([...paths.map((p) => ["worksheet", p]), ["styles", "styles.xml"]]),
  );
  add("xl/styles.xml", styles);
  tables.forEach((s, i) => add("xl/" + paths[i], worksheet(s)));
  return new File(
    [zipSync(parts)],
    "Duwit-" + (shared ? "Bersama" : "Pribadi") + "-" + day() + ".xlsx",
    { type: MIME },
  );
}
