import { active, totals, rupiah, dateWIB } from "../public/ledger.js";

export function scheduled(rows, member, now) {
  const date = dateWIB(now),
    yesterday = dateWIB(new Date(+now - 86400000));
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  const current = clock.format(now);
  const enabled = (event, at) =>
    event &&
    event.note !== "off" &&
    (event.date < date ||
      (event.date === date && clock.format(event.time) <= at));
  const mine = rows.filter((r) => r.member === member);
  const jobs = [];
  function add(name, at, params) {
    const id = [name, member, date].join("/");
    if (at <= current && !mine.some((r) => r.id === id))
      jobs.push({
        template: {
          name,
          language: { code: "id" },
          components: [
            {
              type: "body",
              parameters: params.map((text) => ({ type: "text", text })),
            },
          ],
        },
        marker: { id, date, member, event: "Terkirim", note: name, amount: 0 },
      });
  }
  if (
    enabled(
      mine.findLast((r) => r.event === "Laporan"),
      "07:00",
    )
  ) {
    const t = totals(active(rows).filter((r) => r.date === yesterday));
    add("duwit_laporan", "07:00", [
      yesterday,
      rupiah(t.income),
      rupiah(t.expense),
      rupiah(t.balance),
    ]);
  }
  const setting = mine.findLast((r) => r.event === "Pengingat");
  const reminder = setting?.note;
  if (enabled(setting, reminder?.slice(0, 5)))
    add("duwit_pengingat", reminder.slice(0, 5), [reminder.slice(6)]);
  return jobs;
}
