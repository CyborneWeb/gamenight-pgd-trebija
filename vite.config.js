import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path for GitHub Pages deployment under /<repo-name>/.
// Override via VITE_BASE env variable (set automatically in .github/workflows/deploy.yml),
// or edit the fallback string below to match your repository name.
const BASE_PATH = process.env.VITE_BASE || '/gamenight-pgd-trebija/';

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : BASE_PATH,
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
}));
