/** @type {import('next').NextConfig} */
const nextConfig = {
  // Turns off the /_next/image endpoint (it answers 404). The app only uses
  // plain <img> tags, and Next 14 no longer gets fixes for that endpoint's
  // critical advisories (GHSA-2464-fhr4-w9xw, GHSA-2xp9-vwfh-vxw4). Don't
  // re-enable it before upgrading to a supported Next.js version.
  images: { unoptimized: true },
  async redirects() {
    return [
      // The terms of service were folded into the privacy page (Dec 2026).
      { source: "/terms", destination: "/datenschutz#nutzung", permanent: true },
    ];
  },
};

export default nextConfig;