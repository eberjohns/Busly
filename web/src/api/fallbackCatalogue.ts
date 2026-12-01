import type { CatalogueResponse } from './types';

/**
 * Built-in fallback stops/destinations used only when get-catalogue is
 * neither cached nor reachable on first load (docs/catalogue.md).
 */
export const FALLBACK_CATALOGUE: CatalogueResponse = {
  destinations: [
    { slug: 'vadakke', name: 'Vadakke Stand' },
    { slug: 'shakthan', name: 'Shakthan Stand' },
  ],
  stops: [
    { slug: 'college-front-gate', name: 'College Front Gate' },
    { slug: 'swapna-stop', name: 'Swapna Stop' },
    { slug: 'jilla-hospital-stop', name: 'Jilla Hospital Stop' },
  ],
  buses: [],
};
