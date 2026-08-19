import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ElectroLab Simulator",
  description: "Plataforma profesional de diseño y simulación de circuitos eléctricos.",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "ElectroLab Simulator",
    description: "Diseña, conecta y verifica circuitos eléctricos en un banco interactivo.",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "ElectroLab Simulator" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ElectroLab Simulator",
    description: "Diseña, conecta y verifica circuitos eléctricos en un banco interactivo.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body></html>;
}
