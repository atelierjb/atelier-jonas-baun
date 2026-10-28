/**
 * The Studio's own root layout. It can't share the site's: InfoShell would scale
 * it, and globals.css stops html/body scrolling.
 */
export default function StudioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="en">
            <body style={{ margin: 0 }}>{children}</body>
        </html>
    );
}
