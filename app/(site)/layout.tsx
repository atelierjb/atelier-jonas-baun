import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Header from "@/components/site/Header";
import InfoShell from "@/components/info/InfoShell";
import InfoPanel from "@/components/info/InfoPanel";
import InfoToggle from "@/components/info/InfoToggle";
import { InfoProvider } from "@/components/info/InfoContext";
import Script from "next/script";
import { bunnyZone } from "@/lib/bunny";
import StructuredData from "@/components/site/StructuredData";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";
import { getInfo } from "@/sanity/fetch";

const ftKunst = localFont({
  // In public/ so the standalone /mcp page (lib/agents.ts) can load it by URL too.
  src: "../../public/fonts/FTKunstGrotesk-Bold.woff2",
  variable: "--font-ftkunst",
  display: "swap",
  weight: "700",
})

const title = SITE_TITLE;
const description = SITE_DESCRIPTION;

export const metadata: Metadata = {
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
        {/* Warm up the connections to the two media CDNs (Bunny for video,
            Sanity for picked covers). */}
        <link rel="preconnect" href={`https://${bunnyZone()}`} />
        <link rel="dns-prefetch" href={`https://${bunnyZone()}`} />
        <link rel="preconnect" href="https://cdn.sanity.io" />
      </head>
      <body
        className={`${ftKunst.className} antialiased`}
      >
        {/* Header is inside InfoShell so it scales into the miniature with the
            page; InfoToggle stays outside so it never shrinks. */}
        <InfoProvider>
          <InfoShell panel={<InfoPanel info={info} />}>
            <Header />
            {children}
          </InfoShell>
          <InfoToggle />
        </InfoProvider>
        <StructuredData info={info} />
        <Script async src="https://plausible.io/js/pa-KtlLGX0AQ8a8IJ5L-KADa.js" />
        {/* Inline next/script needs an id. */}
        <Script id="plausible-init">
          {`window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments) }, plausible.init = plausible.init || function (i) { plausible.o = i || {} };
          plausible.init()`}
        </Script>
      </body>
    </html>
  );
}
