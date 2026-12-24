/** @type {import('next').NextConfig} */
const nextConfig = {
  // Turns off the /_next/image endpoint (it answers 404). The app only uses
  // plain <img> tags, and that endpoint has had several critical
  // advisories, so it stays off for as long as nothing needs it.
  images: { unoptimized: true },
  // Always send metadata in <head>. By default Next streams it into <body>
  // for clients it doesn't recognise as bots, so a messenger missing from
  // its list would show invite links (/join/[token]) without a preview.
  htmlLimitedBots: /.*/,
  async redirects() {
    return [
      // The terms of service were folded into the privacy page (Dec 2026).
      { source: "/terms", destination: "/datenschutz#nutzung", permanent: true },
    ];
  },
};

export default nextConfig;