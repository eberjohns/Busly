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
});
