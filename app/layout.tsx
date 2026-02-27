import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";

const ftKunst = localFont({
  src: "./fonts/FTKunstGrotesk-Bold.woff2",
  variable: "--font-ftkunst",
  display: "swap",
  weight: "700",
})

export const metadata: Metadata = {
  title: "© Atelier Jonas Baun – Design & Development",
  description: "Atelier Jonas Baun is an independent design and development studio based in Copenhagen, Denmark.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${ftKunst.className} antialiased`}
      >
        <Nav />
        {children}
      </body>
    </html>
  );
}
