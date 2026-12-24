import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const config = [
  {
    ignores: [".next/**", "coverage/**", "next-env.d.ts", ".claude/**", "public/sw.js"],
  },
  ...nextCoreWebVitals,
];

export default config;
