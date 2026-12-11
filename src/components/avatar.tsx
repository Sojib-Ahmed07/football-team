import { cloudinaryTransform } from "@/lib/cloudinary-url";

const COLORS = ["bg-sky-700", "bg-emerald-700", "bg-violet-700", "bg-rose-700", "bg-amber-700", "bg-teal-700", "bg-indigo-700", "bg-fuchsia-700"];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function colorFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** Player photo (Cloudinary, face-cropped) or coloured initials. */
export function Avatar({
  name,
  photoUrl,
  size = 32,
  className = "",
}: {
  name: string;
  photoUrl?: string | null;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) };
  if (photoUrl) {
    const px = Math.round(size * 2); // sharp on retina screens
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cloudinaryTransform(photoUrl, `c_fill,g_face,w_${px},h_${px},f_auto,q_auto`)}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        style={style}
        className={`shrink-0 rounded-full bg-zinc-800 object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={style}
      className={`grid shrink-0 place-items-center rounded-full font-bold text-white ${colorFor(name)} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
