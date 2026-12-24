import { defineConfig } from 'vitest/config';

// Tests for the logic and the server, which need no browser.
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'] },
});
