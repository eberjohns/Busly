import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { copy } from '../../copy';

describe('BUSLY Phase 1 app flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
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
});
