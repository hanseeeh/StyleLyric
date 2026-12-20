import type { Metadata, Viewport } from "next";
import { Archivo_Black, Inter, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

const archivo = Archivo_Black({ weight: "400", subsets: ["latin"], variable: "--font-archivo" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const caslon = Libre_Caslon_Text({ weight: "400", subsets: ["latin"], variable: "--font-caslon" });

export const metadata: Metadata = {
  title: "StyleLyric",
  description: "Lirik Spotify, satu kata per layar",
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${archivo.variable} ${inter.variable} ${caslon.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
