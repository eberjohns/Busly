import { useNavigate } from 'react-router-dom';
import { BackIcon } from '../../components/Icons';
import { copy } from '../../copy';

export function PrivacyPage() {
  const navigate = useNavigate();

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
        <h1 className="text-xl font-semibold text-primary">{copy.privacyTitle}</h1>
      </header>

      <main className="mt-5 space-y-3">
        {copy.privacyPoints.map((point) => (
          <p
            key={point}
            className="rounded-control bg-surface p-4 text-sm leading-relaxed text-primary shadow-card"
          >
            {point}
          </p>
        ))}
      </main>
    </div>
  );
}
