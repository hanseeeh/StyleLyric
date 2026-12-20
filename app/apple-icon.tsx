import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ikon home screen iOS, dirender dari app/icon.svg supaya logonya satu sumber. */
export default async function AppleIcon() {
  const svg = await readFile(join(process.cwd(), "app", "icon.svg"));
  const src = `data:image/svg+xml;base64,${svg.toString("base64")}`;

  // iOS memotong sudutnya sendiri, jadi sudut transparan diisi warna latar logo supaya tidak jadi hitam
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#2323ff" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={size.width} height={size.height} alt="" />
    </div>,
    size,
  );
}
