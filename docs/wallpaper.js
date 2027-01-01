export const themes = {
  default: "Bawaan",
  bukit: "Bukit",
  senja: "Senja",
  malam: "Malam",
};
const maxChars = 155000;
export function validWallpaper(value) {
  return (
    value === undefined ||
    (typeof value === "string" &&
      (Object.hasOwn(themes, value) ||
        (value.length <= maxChars &&
          /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(value))))
  );
}
export function paint(target, value) {
  if (!validWallpaper(value)) return;
  const themed = value && value !== "default";
  target.classList.toggle("painted", !!themed);
  if (!themed) {
    target.style.removeProperty("--picture");
    return;
  }
  const src = Object.hasOwn(themes, value)
    ? "./wallpapers/" + value + ".svg"
    : value;
  target.style.setProperty("--picture", 'url("' + src + '")');
}
// Redraw only the center crop. Camera metadata and the original file stay out
// of both the shared book and local storage.
export async function compressPhoto(file) {
  if (
    !file ||
    !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type) ||
    file.size > 25 * 1024 * 1024
  )
    throw Error("Pilih foto maksimal 25 MB. Coba format JPG atau PNG.");
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const w = image.naturalWidth,
      h = image.naturalHeight;
    const cw = Math.min(w, h * 1.55),
      ch = cw / 1.55;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    for (const width of [960, 760, 560]) {
      canvas.width = width;
      canvas.height = Math.round(width / 1.55);
      ctx.drawImage(
        image,
        (w - cw) / 2,
        (h - ch) / 2,
        cw,
        ch,
        0,
        0,
        width,
        canvas.height,
      );
      const url = canvas.toDataURL("image/jpeg", width === 560 ? 0.62 : 0.78);
      if (validWallpaper(url)) return url;
    }
  } catch {
  } finally {
    URL.revokeObjectURL(src);
  }
  throw Error("Foto belum bisa dibaca. Pilih foto JPG atau PNG lain.");
}
