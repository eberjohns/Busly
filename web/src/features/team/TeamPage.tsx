import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { BackIcon, BusIcon } from '../../components/Icons';
import { copy } from '../../copy';

export function TeamPage() {
  const navigate = useNavigate();
  const [showContactNote, setShowContactNote] = useState(false);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-6 pt-3">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={copy.backLabel}
          className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-primary hover:bg-soft-button"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-semibold text-primary">{copy.teamTitle}</h1>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-3 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-card bg-soft-button text-primary">
          <BusIcon className="h-9 w-9" />
        </div>

        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-primary">
          {copy.appName}
        </h2>
        <p className="mt-1 text-base font-medium text-muted">{copy.tagline}</p>

        <p className="mt-6 text-base text-primary">{copy.teamLine}</p>
        <p className="mt-2 text-sm text-muted">{copy.teamTransparency}</p>

        <div className="mt-6 w-full max-w-xs">
          <Button
            variant="soft"
            className="w-full"
            onClick={() => setShowContactNote((v) => !v)}
          >
            {copy.contactUs}
          </Button>
          {showContactNote ? (
            <p className="mt-2 text-xs text-muted">{copy.contactSoon}</p>
          ) : null}
        </div>
      </main>

      <footer className="flex flex-col items-center gap-2 text-[13px] text-muted">
        <Link
          to="/privacy"
          className="inline-flex min-h-[44px] items-center hover:text-primary"
        >
          {copy.privacy}
        </Link>
        <span>{copy.batch}</span>
      </footer>
    </div>
  );
}
