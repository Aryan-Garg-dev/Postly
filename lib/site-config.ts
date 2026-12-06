export const siteConfig = {
  name: "Postly",
  description: "A calm place to publish ideas — rich writing, real-time discussion and an AI that has read every post.",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
  locale: "en_US",
} as const;

export const absoluteUrl = (path = "/") => new URL(path, siteConfig.url).toString();
