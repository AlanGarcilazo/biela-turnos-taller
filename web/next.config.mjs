export default function config(phase) {
  if (phase === 'phase-development-server') {
    return { async rewrites() { return [{ source: '/api/:path*', destination: 'http://127.0.0.1:8094/api/:path*' }] } }
  }
  return { output: 'export', trailingSlash: true, images: { unoptimized: true } }
}
