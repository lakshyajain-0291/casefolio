import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// Tests always render the fictional demo persona in content/example/.
process.env.VITE_CONTENT = 'example';

export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      environment: 'jsdom',
      setupFiles: ['tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
      testTimeout: 20000,
    },
  }),
);
