import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../api/client';
import { App } from '../../App';
import { copy } from '../../copy';
import { getDb } from '../../storage/db';

describe('BUSLY Phase 1 & 2 app flows', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
    const db = await getDb();
    await db.clear('outbox');
    await db.clear('cache');
    await db.clear('kv');
    await db.clear('feedback_answered');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('contains no forbidden words in copy.ts', () => {
    const serialized = JSON.stringify(copy).toLowerCase();
    expect(serialized).not.toMatch(
      /prediction|live tracking|\btracking\b|real-time|\blive\b/,
    );
  });

  it('shows first-load stop picker, saves stop on one tap, and renders home estimates', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Where do you board?')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /College Front Gate/i }));

    await waitFor(() => {
      expect(screen.queryByText('Where do you board?')).not.toBeInTheDocument();
    });

    expect(window.localStorage.getItem('busly:preferred_stop')).toBe(
      'college-front-gate',
    );
    expect(await screen.findByText('KLM Travels')).toBeInTheDocument();
    expect(screen.getAllByText('4 min')).toHaveLength(2);
  });

  it('requires destination on Add Bus and submits to Confirmation', async () => {
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    const user = userEvent.setup();
    render(<App />);

    const addButton = await screen.findByRole('button', { name: /Add bus/i });
    await user.click(addButton);

    const submit = await screen.findByRole('button', { name: 'Submit' });
    expect(submit).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'Vadakke Stand' }));
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(await screen.findByText('Submitted!')).toBeInTheDocument();
  });

  it('prefills Edit Bus when tapping the pencil on a row', async () => {
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    const user = userEvent.setup();
    render(<App />);

    const editBtn = await screen.findByRole('button', {
      name: /Edit bus sighting: KLM Travels/i,
    });
    await user.click(editBtn);

    expect(await screen.findByText('Edit Bus')).toBeInTheDocument();
    expect(screen.getByLabelText('Bus Name (optional)')).toHaveValue('KLM Travels');
    expect(screen.getByRole('radio', { name: 'Vadakke Stand' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('closes header menu on Escape and outside tap', async () => {
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    const user = userEvent.setup();
    render(<App />);

    const menuBtn = await screen.findByRole('button', { name: 'Menu' });
    await user.click(menuBtn);
    expect(screen.getByRole('button', { name: 'Change stop' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Change stop' })).not.toBeInTheDocument();

    await user.click(menuBtn);
    expect(screen.getByRole('button', { name: 'Change stop' })).toBeInTheDocument();
    await user.pointer({ keys: '[MouseLeft>]', target: document.body });
    expect(screen.queryByRole('button', { name: 'Change stop' })).not.toBeInTheDocument();
  });

  it('renders empty state cleanly when getEstimates rejects', async () => {
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    vi.spyOn(apiClient, 'getEstimates').mockRejectedValueOnce(new Error('Network error'));

    render(<App />);

    expect(await screen.findByText('No buses yet')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
  });

  it('sends feedback once and closes on Yes or reason chip', async () => {
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    window.history.pushState({}, '', '/?scenario=feedback');
    const submitSpy = vi
      .spyOn(apiClient, 'submitFeedback')
      .mockResolvedValue({ ok: true });
    const user = userEvent.setup();

    render(<App />);

    expect(await screen.findByText('Did this bus arrive?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Wrong timing' }));

    await waitFor(() => {
      expect(screen.queryByText('Did this bus arrive?')).not.toBeInTheDocument();
    });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        estimate_id: 'est-fb-soon',
        response: 'no',
        reason: 'wrong_timing',
      }),
    );
  });

  it('advances countdown by 5 min with no refetch when clock advances', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const t0 = Date.parse('2026-11-29T08:00:00Z');
    vi.setSystemTime(t0);
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');

    vi.spyOn(apiClient, 'getEstimates').mockResolvedValueOnce({
      server_time: '2026-11-29T08:00:00Z',
      generated_at: '2026-11-29T08:00:00Z',
      tiles: {
        vadakke: { estimate_id: 'e-1', arrival_at: '2026-11-29T08:04:00Z' },
        shakthan: { estimate_id: 'e-2', arrival_at: '2026-11-29T08:08:00Z' },
      },
      buses: [
        {
          estimate_id: 'e-1',
          bus_name: 'KLM Travels',
          destination: 'vadakke',
          arrival_at: '2026-11-29T08:04:00Z',
        },
        {
          estimate_id: 'e-2',
          bus_name: 'Town Express',
          destination: 'shakthan',
          arrival_at: '2026-11-29T08:08:00Z',
        },
      ],
    });

    render(<App />);
    expect(await screen.findByText('KLM Travels')).toBeInTheDocument();
    expect(screen.getAllByText('4 min')).toHaveLength(2);
    expect(screen.getAllByText('8 min')).toHaveLength(2);

    // Advance clock 5 min (in 30s steps? No, setSystemTime + advanceTimersByTime(30_000) triggers the 30s countdown interval without firing 60s refetch if we only advance 30s after setSystemTime, or spy rejects!)
    vi.setSystemTime(t0 + 5 * 60_000);
    vi.advanceTimersByTime(30_000);

    await waitFor(() => {
      expect(screen.queryByText('KLM Travels')).not.toBeInTheDocument();
    });
    expect(screen.getAllByText('3 min')).toHaveLength(2);
    vi.useRealTimers();
  });

  it('computes offline countdowns from cached fetched_at and drops expired > 60 min cache', async () => {
    const t0 = Date.parse('2026-11-29T08:00:00Z');
    const fetchedAt = t0;
    const { saveCachedEstimates } = await import('../../storage/cache');
    await saveCachedEstimates(
      'college-front-gate',
      {
        server_time: '2026-11-29T08:00:00Z',
        generated_at: '2026-11-29T08:00:00Z',
        tiles: {
          vadakke: { estimate_id: 'e-1', arrival_at: '2026-11-29T08:10:00Z' },
          shakthan: { estimate_id: 'e-2', arrival_at: '2026-11-29T08:40:00Z' },
        },
        buses: [
          {
            estimate_id: 'e-1',
            bus_name: 'KLM Travels',
            destination: 'vadakke',
            arrival_at: '2026-11-29T08:10:00Z',
          },
          {
            estimate_id: 'e-2',
            bus_name: 'Town Express',
            destination: 'shakthan',
            arrival_at: '2026-11-29T08:40:00Z',
          },
        ],
      },
      fetchedAt,
    );

    vi.useFakeTimers({ shouldAdvanceTime: true });
    // 30 minutes later, offline
    vi.setSystemTime(t0 + 30 * 60_000);
    window.localStorage.setItem('busly:preferred_stop', 'college-front-gate');
    vi.spyOn(apiClient, 'getEstimates').mockRejectedValue(new Error('Offline'));

    const { unmount } = render(<App />);
    expect(await screen.findByText('Offline')).toBeInTheDocument();
    // 8:10 is expired at 8:30; 8:40 has 10 min remaining
    expect(screen.queryByText('KLM Travels')).not.toBeInTheDocument();
    expect(screen.getByText('Town Express')).toBeInTheDocument();
    expect(screen.getAllByText('10 min')).toHaveLength(2);
    unmount();

    // 61 minutes later -> cache expired (> 60 min) -> "—" and "No buses yet"
    vi.setSystemTime(t0 + 61 * 60_000);
    render(<App />);
    expect(await screen.findByText('No buses yet')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
    vi.useRealTimers();
  });

  it('uses built-in fallback stops when getCatalogue is unreachable and uncached', async () => {
    vi.spyOn(apiClient, 'getCatalogue').mockRejectedValueOnce(new Error('Offline'));
    vi.spyOn(apiClient, 'getEstimates').mockResolvedValueOnce({
      server_time: new Date().toISOString(),
      generated_at: new Date().toISOString(),
      tiles: { vadakke: null, shakthan: null },
      buses: [],
    });

    render(<App />);
    expect(await screen.findByText('Where do you board?')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /College Front Gate/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Swapna Stop/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Jilla Hospital Stop/i }),
    ).toBeInTheDocument();
  });
});
