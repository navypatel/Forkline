import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./tests/setup/vitest.setup.js'],
    // A single fork keeps one in-memory MongoDB instance for the whole run
    // instead of paying the (slow) startup cost per test file.
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: true },
    },
    testTimeout: 30_000,
    // Generous: the very first run downloads the MongoDB binary (~590 MB).
    // Subsequent runs hit the local cache and start in a couple of seconds.
    hookTimeout: 300_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.js'],
      exclude: ['src/index.js', 'src/seed/**'],
    },
  },
});
