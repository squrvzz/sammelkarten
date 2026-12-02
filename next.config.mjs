/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/print-pdf": ["./node_modules/@sparticuz/chromium/build/cjs/**/*", "./node_modules/@sparticuz/chromium/bin/**/*"],
    "/print-document": [
      "./node_modules/@fontsource/barlow/files/*.woff2",
      "./node_modules/@fontsource/barlow-condensed/files/*.woff2",
    ],
  },
  poweredByHeader: false,
  reactStrictMode: true,
};
export default nextConfig;
