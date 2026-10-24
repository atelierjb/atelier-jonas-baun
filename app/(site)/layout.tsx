import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Nav from "@/components/Nav";
import AppShell from "@/components/AppShell";
import InfoPanel from "@/components/InfoPanel";
import InfoToggle from "@/components/InfoToggle";
import { InfoProvider } from "@/components/InfoContext";
import Script from "next/script";
import { bunnyZone } from "@/lib/bunny";
import StructuredData from "@/components/StructuredData";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";
import { getInfo } from "@/sanity/lib/fetch";

const ftKunst = localFont({
  src: "./fonts/FTKunstGrotesk-Bold.woff2",
  variable: "--font-ftkunst",
  display: "swap",
  weight: "700",
})

// The leading "©" is gone on purpose. A <title> opens with the characters a
// search result and a browser tab have the least room for, and a copyright
// symbol spends them saying nothing; the location earns them instead. The
// visible wordmark in Nav still carries the ©.
const title = SITE_TITLE;
const description = SITE_DESCRIPTION;

export const metadata: Metadata = {
  // `www`, matching the host that actually serves — the apex 307s here, so a
  // canonical naming the apex points at a redirect rather than a page. Single
  // source in lib/site.ts.
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const info = await getInfo();

  return (
    <html lang="en">
      <head>
        {/* Posters are requested on first paint, so the handshake is worth
            pre-warming. Host comes from lib/bunny.ts — the zone is configured
            in one place and every media URL is derived from it. */}
        <link rel="preconnect" href={`https://${bunnyZone()}`} />
        <link rel="dns-prefetch" href={`https://${bunnyZone()}`} />
        {/* Covers picked in the Studio are served from Sanity's image CDN. */}
        <link rel="preconnect" href="https://cdn.sanity.io" />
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
          <AppShell panel={<InfoPanel info={info} />}>
            <Nav />
            {children}
          </AppShell>
          <InfoToggle />
        </InfoProvider>
        <StructuredData info={info} />
        <Script async src="https://plausible.io/js/pa-KtlLGX0AQ8a8IJ5L-KADa.js" />
        {/* id is required on an inline next/script — it is the key Next uses to
            avoid re-executing the snippet on navigation. */}
        <Script id="plausible-init">
          {`window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments) }, plausible.init = plausible.init || function (i) { plausible.o = i || {} };
          plausible.init()`}
        </Script>
      </body>
    </html>
  );
}
