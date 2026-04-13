import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";
import Script from "next/script";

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
        <Script async src="https://plausible.io/js/pa-KtlLGX0AQ8a8IJ5L-KADa.js" />
        <Script>
          {`window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments) }, plausible.init = plausible.init || function (i) { plausible.o = i || {} };
          plausible.init()`}
        </Script>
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
