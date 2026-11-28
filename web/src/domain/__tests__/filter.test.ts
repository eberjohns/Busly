import { describe, expect, it } from 'vitest';
import type { BusEstimate } from '../../api/types';
import { selectVisibleBuses, sliceVisibleBuses } from '../filter';

const NOW = Date.parse('2026-11-28T08:00:00Z');

const sampleBuses: BusEstimate[] = [
  {
    estimate_id: 'e-3',
    bus_name: 'Green Line',
    destination: 'vadakke',
    arrival_at: '2026-11-28T08:13:00Z',
  },
  {
    estimate_id: 'e-expired',
    bus_name: 'Old Bus',
    destination: 'vadakke',
    arrival_at: '2026-11-28T07:55:00Z',
  },
  {
    estimate_id: 'e-1',
    bus_name: 'KLM Travels',
    destination: 'vadakke',
    arrival_at: '2026-11-28T08:04:00Z',
  },
  {
    estimate_id: 'e-2',
    bus_name: 'Town Express',
    destination: 'shakthan',
    arrival_at: '2026-11-28T08:08:00Z',
  },
  {
    estimate_id: 'e-4',
    bus_name: null,
    destination: 'shakthan',
    arrival_at: '2026-11-28T08:18:00Z',
  },
];

describe('filter domain helpers', () => {
  it('drops expired buses, filters by destination, and sorts earliest first', () => {
    const all = selectVisibleBuses(sampleBuses, 'all', NOW, 0);
    expect(all.map((b) => b.estimate_id)).toEqual(['e-1', 'e-2', 'e-3', 'e-4']);
    expect(all[0]?.minutes).toBe(4);

    const vadakke = selectVisibleBuses(sampleBuses, 'vadakke', NOW, 0);
    expect(vadakke.map((b) => b.estimate_id)).toEqual(['e-1', 'e-3']);

    const shakthan = selectVisibleBuses(sampleBuses, 'shakthan', NOW, 0);
    expect(shakthan.map((b) => b.estimate_id)).toEqual(['e-2', 'e-4']);
  });

  it('slices to 3 rows when collapsed and returns all when expanded', () => {
    const all = selectVisibleBuses(sampleBuses, 'all', NOW, 0);
    expect(sliceVisibleBuses(all, false)).toHaveLength(3);
    expect(sliceVisibleBuses(all, true)).toHaveLength(4);
  });
});
