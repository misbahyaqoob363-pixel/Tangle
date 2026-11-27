/** Serves the mobile UI in /public/index.html at "/" and the AI route at /api/analyze */
export default {
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }] };
  },
};
