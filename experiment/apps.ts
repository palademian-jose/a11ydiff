import path from 'node:path';
import type { Page } from 'playwright';

export interface App {
  name: string;
  dir: string;
  /** Page states to scan, in order. Each one starts where the one before it ended. */
  states: [name: string, go: (page: Page) => Promise<unknown>][];
}

export const ORIGIN = 'http://app.test/';
const here = import.meta.dirname;

const hash = (h: string) => (page: Page) => page.evaluate((v) => void (location.hash = v), h);

export const APPS: Record<string, App> = {
  // Written for this repository. Thresholds may be tuned on it.
  shop: {
    name: 'shop',
    dir: path.join(here, '../examples/shop'),
    states: [
      ['catalog', async () => {}],
      ['cart', hash('cart')],
      ['checkout', hash('checkout')],
    ],
  },
  // A separate application. Nothing is tuned on it.
  'trace-explorer': {
    name: 'trace-explorer',
    dir: path.join(here, '../../trace-explorer'),
    states: [
      ['start', async () => {}],
      [
        'overview',
        async (page) => {
          await page.getByText('Load bundled sample').click();
          await page.locator('.recharts-surface').first().waitFor();
        },
      ],
      [
        'traces',
        async (page) => {
          await page.getByText('Traces', { exact: true }).first().click();
          await page.getByTestId('trace-row').first().waitFor();
        },
      ],
      [
        'trace',
        async (page) => {
          await page.getByTestId('trace-row').first().click();
          await page.waitForTimeout(50);
        },
      ],
      [
        'compare',
        async (page) => {
          await page.getByText('Compare', { exact: true }).first().click();
          await page.waitForTimeout(50);
        },
      ],
    ],
  },
};
