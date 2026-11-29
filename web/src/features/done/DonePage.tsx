import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { CheckIcon, CloseIcon } from '../../components/Icons';
import { copy } from '../../copy';

interface DoneState {
  status?: 'sent' | 'queued' | 'rejected';
  retryTo?: string;
}

export function DonePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as DoneState | null) ?? {};
  const status = state.status ?? 'sent';

  const isRejected = status === 'rejected';
  const isQueued = status === 'queued';

  const title = isRejected ? copy.failTitle : copy.sentTitle;
  const body = isRejected ? copy.failBody : isQueued ? copy.queuedBody : copy.sentBody;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-between px-6 py-12 text-center">
      <div />

      <div className="flex flex-col items-center">
        <div
          className={`flex h-24 w-24 items-center justify-center rounded-full ${
            isRejected
              ? 'bg-danger-bg text-danger'
              : isQueued
                ? 'bg-soft-button text-primary'
                : 'bg-success-text text-primary-contrast'
          }`}
        >
          {isRejected ? (
            <CloseIcon className="h-10 w-10" />
          ) : (
            <CheckIcon className="h-11 w-11" />
          )}
        </div>

        <h1 className="mt-6 text-2xl font-bold text-primary">{title}</h1>
        <p className="mt-2 text-base text-muted">{body}</p>
      </div>

      <div className="w-full">
        {isRejected ? (
          <Button
            variant="primary"
            className="w-full"
            onClick={() => navigate(state.retryTo ?? '/add', { replace: true })}
          >
            {copy.retry}
          </Button>
        ) : (
          <Button
            variant="primary"
            className="w-full"
            onClick={() => navigate('/', { replace: true })}
          >
            {copy.done}
          </Button>
        )}
      </div>
    </div>
  );
}
