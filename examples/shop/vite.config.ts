import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { a11yDiffSource } from '../../src/index.ts';

// The locations are only for scans, so a normal build does not contain them.
export default defineConfig({
  plugins: [process.env.A11YDIFF ? a11yDiffSource() : null, react()],
});
