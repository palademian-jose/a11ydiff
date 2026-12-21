import { defineConfig } from '../../src/index.ts';

export default defineConfig({
  url: 'http://localhost:5173',
  states: [
    { name: 'catalog', path: '/' },
    { name: 'cart', path: '/#cart' },
    { name: 'checkout', path: '/#checkout' },
    { name: 'checkout, gift', run: (page) => page.getByRole('checkbox').first().check() },
  ],
});
