/** @type {import('next').NextConfig} */
const config = {
  // Static export so this can be deployed to any static host (GitHub Pages,
  // Cloudflare Pages, Vercel, Netlify) without a Node runtime.
  output: "export",
  // Next 14 doesn't optimise images for static export — keep it simple.
  images: { unoptimized: true },
}

export default config
