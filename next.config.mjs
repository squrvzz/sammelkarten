/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/print-pdf": ["./node_modules/@sparticuz/chromium/build/cjs/**/*", "./node_modules/@sparticuz/chromium/bin/**/*"],
  },
  poweredByHeader: false,
  reactStrictMode: true,
};
export default nextConfig;
