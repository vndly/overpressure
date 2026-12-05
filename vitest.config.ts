import {defineConfig, mergeConfig} from 'vitest/config'
import viteConfig from './vite.config.ts'

// Tests run in Node with happy-dom standing in for the browser, so they can mount Vue components
export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/**/*.ts',
        'src/**/*.vue',
      ],
      reporter: [
        'text',
        'html',
      ],
      reportsDirectory: 'coverage',
    },
  },
}))
