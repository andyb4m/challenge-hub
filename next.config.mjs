/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "*.strava.com" },
    ],
  },
  async redirects() {
    return [
      // The terms of service were folded into the privacy page (Dec 2026).
      { source: "/terms", destination: "/datenschutz#nutzung", permanent: true },
    ];
  },
};

export default nextConfig;