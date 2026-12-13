// Verification-only Vite config: the repo config plus a private dep cache, so a
// verify instance never rewrites node_modules/.vite under the user's dev server.
import { mergeConfig } from "vite"
import repoConfig from "../../../../vite.config.ts"

export default mergeConfig(repoConfig, {
  cacheDir: process.env.VERIFY_CACHE_DIR ?? "node_modules/.vite-verify",
})
