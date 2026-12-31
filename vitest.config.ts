/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// `getViteConfig` traz o plugin do Astro: os testes podem renderizar `.astro`.
export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
