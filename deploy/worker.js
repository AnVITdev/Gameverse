// Static worker for the GameVerse site: serves the built files in apps/web/dist.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
