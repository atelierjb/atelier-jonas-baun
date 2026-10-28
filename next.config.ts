import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // The site's CSS is ~6 KiB of Tailwind, and as a <link> it blocked first
    // paint for a round trip on mobile. Inline, it arrives with the HTML. The
    // cost is that it is not cached apart from the page, which at this size is
    // the right trade. Production builds only.
    inlineCss: true,
  },
};

export default nextConfig;
