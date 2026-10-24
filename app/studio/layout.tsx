/**
 * The Studio's own root layout. The site's layout cannot wrap it: AppShell
 * would scale it into the miniature, and globals.css sets `overflow: hidden` on
 * html and body, which would stop the Studio scrolling. Two root layouts means
 * moving between `/` and `/studio` is a full page load, which is fine for an
 * editor.
 */
export default function StudioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en">
            <body style={{ margin: 0 }}>{children}</body>
        </html>
    );
}
