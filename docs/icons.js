const paths = {
  picture:
    "M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M17 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  hot: "M14 2c1 6-5 6-3 11 2-1 4-2 5-6 3 3 5 6 4 10a8.4 8.4 0 0 1-16-3c0-3 2-6 4-7-.6 2 0 3 .5 4C9 6 13 6 14 2Z",
  cold: "M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1",
  assets: "m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l9 5",
  switch: "M3 8h17l-4-4M21 16H4l4 4",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  users:
    "M15 20v-2a6 6 0 0 0-12 0v2M12.5 7A3.5 3.5 0 1 1 9 3.5 3.5 3.5 0 0 1 12.5 7ZM16 4a3 3 0 0 1 0 6M17 13c3 1 4 3 4 7",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0Z",
  off: "M3 3l18 18M10 5c5-1 9 3 12 7l-3 4M14 18C9 20 5 16 2 12l3-4M10 10a3 3 0 0 0 4 4",
  refresh: "M3 4v6h6M21 20v-6h-6M4 9a9 9 0 0 1 16-2M20 15a9 9 0 0 1-16 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  check: "m4 12 5 5 11-11",

  home: "M3 10 12 3l9 7v10h-6v-7H9v7H3Z",
  history: "M3 4v6h6 M3 10a9 9 0 1 1 1 7 M12 7v5l4 2",
  chart: "M10 3a9 9 0 1 0 11 11H10Z M14 3v7h7a8 8 0 0 0-7-7Z",
  settings:
    "M19 10V7H5a2 2 0 0 1 0-4h12v4M3 5v13a2 2 0 0 0 2 2h14v-4m2-6h-5a3 3 0 0 0 0 6h5zM16 13h.01",
  cloud: "M7 19h11a4 4 0 0 0 0-8 7 7 0 0 0-14-1 5 5 0 0 0 3 9Z",
  eye: "M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  plus: "M12 4v16M4 12h16",
  camera: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  down: "M5 19 19 5M5 8v11h11",
  up: "M5 19 19 5M8 5h11v11",
  target:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1",
  next: "m9 6 6 6-6 6",
  back: "m15 6-6 6 6 6",
  close: "M5 5l14 14M19 5 5 19",
  food: "M4 3v6a4 4 0 0 0 8 0V3M8 3v18M20 3v18M20 3q-5 3-4 10h4",
  bag: "M4 8h16l1 13H3ZM8 10V6a4 4 0 0 1 8 0v4",
  car: "M3 17V10l3-6h12l3 6v7ZM3 10h18M6 14h1m10 0h1M5 17v3m14-3v3",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7Z",
  file: "M5 3h10l4 4v14H5ZM9 11h6M9 15h6",
};
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
export const expense = [
    "Makanan",
    "Transportasi",
    "Belanja",
    "Tagihan",
    "Kesehatan",
    "Hiburan",
    "Pendidikan",
    "Lainnya",
  ],
  income = ["Gaji", "Usaha", "Bonus", "Lain-lain"];
export const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
