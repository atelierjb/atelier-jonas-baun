import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";
import AppShell from "@/components/AppShell";
import InfoToggle from "@/components/InfoToggle";
import { InfoProvider } from "@/components/InfoContext";
import Script from "next/script";

const ftKunst = localFont({
  src: "./fonts/FTKunstGrotesk-Bold.woff2",
  variable: "--font-ftkunst",
  display: "swap",
  weight: "700",
})

const title = "© Atelier Jonas Baun – Design & Development";
const description =
  "Atelier Jonas Baun is an independent design and development practice based in Copenhagen, Denmark.";

export const metadata: Metadata = {
  metadataBase: new URL("https://jonasbaun.com"),
  title,
  description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "https://jonasbaun.com",
    siteName: "Atelier Jonas Baun",
    title,
    description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://vz-4a5cdc65-e19.b-cdn.net" />
        <link rel="dns-prefetch" href="https://vz-4a5cdc65-e19.b-cdn.net" />
      </head>
      <body
        className={`${ftKunst.className} antialiased`}
      >
        {/* Nav goes *inside* AppShell so the header text scales down with the
            rest of the viewport — the miniature has to be the whole page to
            read as one. InfoToggle stays outside: a transform makes an element
            the containing block for fixed descendants, so the button would
            otherwise shrink along with it. */}
        <InfoProvider>
          <AppShell>
            <Nav />
            {children}
          </AppShell>
          <InfoToggle />
        </InfoProvider>
        <Script async src="https://plausible.io/js/pa-KtlLGX0AQ8a8IJ5L-KADa.js" />
        <Script>
          {`window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments) }, plausible.init = plausible.init || function (i) { plausible.o = i || {} };
          plausible.init()`}
        </Script>
      </body>
    </html>
  );
}
