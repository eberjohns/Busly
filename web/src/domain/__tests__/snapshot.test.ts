import { describe, expect, it } from 'vitest';
import type { EstimatesResponse } from '../../api/types';
import { createSessionSnapshot, getNextEligibleFeedbackItem } from '../snapshot';

const CREATION_NOW = Date.parse('2026-11-28T08:00:00Z');

const BASE_RESPONSE: EstimatesResponse = {
  server_time: '2026-11-28T08:00:00Z',
  generated_at: '2026-11-28T08:00:00Z',
  tiles: {
    vadakke: { estimate_id: 'e-1', arrival_at: '2026-11-28T08:04:00Z' },
    shakthan: { estimate_id: 'e-2', arrival_at: '2026-11-28T08:08:00Z' },
  },
  buses: [
    {
      estimate_id: 'e-expired',
      bus_name: 'Old Bus',
      destination: 'vadakke',
      arrival_at: '2026-11-28T07:55:00Z',
    },
    {
      estimate_id: 'e-2',
      bus_name: 'Town Express',
      destination: 'shakthan',
      arrival_at: '2026-11-28T08:08:00Z',
    },
    {
      estimate_id: 'e-1',
      bus_name: 'KLM Travels',
      destination: 'vadakke',
      arrival_at: '2026-11-28T08:04:00Z',
    },
  ],
};

describe('snapshot feedback eligibility', () => {
  it('excludes expired items when creating a session snapshot', () => {
    const snapshot = createSessionSnapshot('sess-1', BASE_RESPONSE, CREATION_NOW);
    expect(snapshot.items.map((i) => i.estimate_id)).toEqual(['e-2', 'e-1']);
  });

  it('returns null before grace period elapses', () => {
    const snapshot = createSessionSnapshot('sess-1', BASE_RESPONSE, CREATION_NOW);
    const item = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:08:30Z'), // +4m30s after e-1 (grace is 5m)
      graceMinutes: 5,
      isVisible: true,
      isActive: true,
      dismissedIds: new Set(),
      answeredIds: new Set(),
    });
    expect(item).toBeNull();
  });

  it('returns earliest eligible item when visible and active', () => {
    const snapshot = createSessionSnapshot('sess-1', BASE_RESPONSE, CREATION_NOW);
    const item = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:15:00Z'), // both past +5m grace
      graceMinutes: 5,
      isVisible: true,
      isActive: true,
      dismissedIds: new Set(),
      answeredIds: new Set(),
    });
    expect(item?.estimate_id).toBe('e-1');
  });

  it('supports a short dev grace override for near-immediate arrivals', () => {
    const response: EstimatesResponse = {
      ...BASE_RESPONSE,
      buses: [
        {
          estimate_id: 'e-soon',
          bus_name: 'KLM Travels',
          destination: 'vadakke',
          arrival_at: '2026-11-28T08:00:30Z', // 0.5 min ahead
        },
      ],
    };
    const snapshot = createSessionSnapshot('sess-1', response, CREATION_NOW);
    expect(snapshot.items).toHaveLength(1);
    const item = getNextEligibleFeedbackItem(snapshot, {
      nowMs: CREATION_NOW,
      graceMinutes: -1,
      isVisible: true,
      isActive: true,
      dismissedIds: new Set(),
      answeredIds: new Set(),
    });
    expect(item?.estimate_id).toBe('e-soon');
  });

  it('returns null when tab is hidden or inactive', () => {
    const snapshot = createSessionSnapshot('sess-1', BASE_RESPONSE, CREATION_NOW);
    const hidden = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:15:00Z'),
      graceMinutes: 5,
      isVisible: false,
      isActive: true,
      dismissedIds: new Set(),
      answeredIds: new Set(),
    });
    expect(hidden).toBeNull();

    const inactive = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:15:00Z'),
      graceMinutes: 5,
      isVisible: true,
      isActive: false,
      dismissedIds: new Set(),
      answeredIds: new Set(),
    });
    expect(inactive).toBeNull();
  });

  it('skips dismissed and answered items', () => {
    const snapshot = createSessionSnapshot('sess-1', BASE_RESPONSE, CREATION_NOW);
    const item = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:15:00Z'),
      graceMinutes: 5,
      isVisible: true,
      isActive: true,
      dismissedIds: new Set(['e-1']),
      answeredIds: new Set(),
    });
    expect(item?.estimate_id).toBe('e-2');

    const noneLeft = getNextEligibleFeedbackItem(snapshot, {
      nowMs: Date.parse('2026-11-28T08:15:00Z'),
      graceMinutes: 5,
      isVisible: true,
      isActive: true,
      dismissedIds: new Set(['e-1']),
      answeredIds: new Set(['e-2']),
    });
    expect(noneLeft).toBeNull();
  });
});
