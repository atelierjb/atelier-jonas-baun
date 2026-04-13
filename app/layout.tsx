import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";
import { init } from '@plausible-analytics/tracker'

init({
  domain: 'jonasbaun.com'
})

const ftKunst = localFont({
  src: "./fonts/FTKunstGrotesk-Bold.woff2",
  variable: "--font-ftkunst",
  display: "swap",
  weight: "700",
})

export const metadata: Metadata = {
  title: "© Atelier Jonas Baun – Design & Development",
  description: "Atelier Jonas Baun is an independent design and development practice based in Copenhagen, Denmark.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <link rel="preconnect" href="https://vz-4a5cdc65-e19.b-cdn.net" />
        <link rel="dns-prefetch" href="https://vz-4a5cdc65-e19.b-cdn.net" />
      </head>
      <body
        className={`${ftKunst.className} antialiased`}
      >
        <Nav />
        {children}
      </body>
    </html>
  );
}
