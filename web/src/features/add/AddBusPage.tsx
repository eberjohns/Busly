import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import type { CatalogueResponse, DestinationSlug } from '../../api/types';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { Chip } from '../../components/Chip';
import { ChoiceCell } from '../../components/ChoiceCell';
import { BackIcon, CheckIcon, PinIcon } from '../../components/Icons';
import { Select } from '../../components/Select';
import { copy } from '../../copy';
import { formatCapturedTime } from '../../domain/time';
import { getOrCreateInstallationId, getPreferredStop } from '../../storage/preferences';
import { getCachedCatalogue, saveCachedCatalogue } from '../../storage/cache';
import { submitWithOutbox } from '../../storage/outboxStore';
import { uuid } from '../../storage/uuid';

interface EditLocationState {
  bus_name?: string | null;
  destination?: DestinationSlug;
  stop_slug?: string;
}

interface RoundedLocation {
  lat: number;
  lng: number;
  accuracy_m: number;
}

export function AddBusPage() {
  const navigate = useNavigate();
  const { estimateId } = useParams<{ estimateId?: string }>();
  const location = useLocation();
  const editState = (location.state as EditLocationState | null) ?? null;
  const isEdit = Boolean(estimateId);

  const [catalogue, setCatalogue] = useState<CatalogueResponse | null>(null);
  const [capturedAt] = useState<Date>(() => new Date());
  const [busName, setBusName] = useState<string>(() => editState?.bus_name ?? '');
  const [destination, setDestination] = useState<DestinationSlug | null>(
    () => editState?.destination ?? null,
  );
  const [stopSlug, setStopSlug] = useState<string>(
    () => editState?.stop_slug ?? getPreferredStop() ?? 'college-front-gate',
  );
  const [alreadyOnBus, setAlreadyOnBus] = useState(false);
  const [geoLocation, setGeoLocation] = useState<RoundedLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .getCatalogue()
      .then((cat) => {
        setCatalogue(cat);
        void saveCachedCatalogue(cat);
      })
      .catch(() => {
        void getCachedCatalogue().then((cached) => {
          if (cached) setCatalogue(cached);
        });
      });
  }, []);

  // Fallback if /edit/:estimateId was opened directly without router state
  useEffect(() => {
    if (!estimateId || editState?.destination) return;
    const stop = getPreferredStop() ?? 'college-front-gate';
    void apiClient.getEstimates(stop).then((res) => {
      const match = res.buses.find((b) => b.estimate_id === estimateId);
      if (match) {
        setBusName(match.bus_name ?? '');
        setDestination(match.destination);
      }
    });
  }, [estimateId, editState]);

  const stopOptions = useMemo(
    () =>
      (
        catalogue?.stops ?? [
          { slug: 'college-front-gate', name: 'College Front Gate' },
          { slug: 'swapna-stop', name: 'Swapna Stop' },
          { slug: 'jilla-hospital-stop', name: 'Jilla Hospital Stop' },
        ]
      ).map((s) => ({ value: s.slug, label: s.name })),
    [catalogue],
  );

  const handleUseLocation = () => {
    if (locating) return;
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLocation({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          accuracy_m: Math.round(pos.coords.accuracy),
        });
        setLocating(false);
      },
      () => {
        // D-08: failure or denial shows nothing visible
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!destination || submitting) return;

    setSubmitting(true);
    const trimmedBus = busName.trim();
    const observedAt = new Date().toISOString();

    try {
      const clientUuid = uuid();
      const status = await submitWithOutbox(
        {
          client_uuid: clientUuid,
          type: 'observation',
          payload: {
            client_uuid: clientUuid,
            installation_id: getOrCreateInstallationId(),
            kind: 'sighting',
            bus_name: trimmedBus.length > 0 ? trimmedBus : null,
            destination,
            stop_slug: stopSlug,
            observed_at: observedAt,
            already_on_bus: alreadyOnBus,
            from_estimate_id: estimateId ?? null,
            pilot_code: null,
            ...(geoLocation ?? {}),
          },
          created_at: observedAt,
          attempts: 0,
          next_attempt_at: 0,
        },
        apiClient,
      );

      navigate('/done', {
        state: { status, retryTo: location.pathname },
      });
    } catch {
      navigate('/done', {
        state: { status: 'queued', retryTo: location.pathname },
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-6 pt-3">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={copy.backLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-primary hover:bg-soft-button"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-semibold text-primary">
            {isEdit ? copy.editTitle : copy.addTitle}
          </h1>
        </div>
        <Chip>{formatCapturedTime(capturedAt)}</Chip>
      </header>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-5 flex flex-1 flex-col gap-5"
      >
        {/* 2. Bus Name (optional) */}
        <div>
          <label
            htmlFor="bus-name-input"
            className="block text-sm font-semibold text-primary"
          >
            {copy.busName}
          </label>
          <input
            id="bus-name-input"
            type="text"
            list="bus-catalogue-list"
            value={busName}
            onChange={(e) => setBusName(e.target.value)}
            placeholder={copy.busNamePlaceholder}
            className="mt-1.5 min-h-[44px] w-full rounded-control bg-surface px-3.5 py-2.5 text-base text-primary shadow-card placeholder:text-muted"
          />
          <datalist id="bus-catalogue-list">
            {(catalogue?.buses ?? []).map((b) => (
              <option key={b.name} value={b.name} />
            ))}
          </datalist>
        </div>

        {/* 3. Destination */}
        <div>
          <span className="block text-sm font-semibold text-primary">
            {copy.destination}
          </span>
          <div
            className="mt-1.5 grid grid-cols-2 gap-3"
            role="radiogroup"
            aria-label={copy.destination}
          >
            <ChoiceCell
              label={copy.destinations.vadakke}
              selected={destination === 'vadakke'}
              onSelect={() => setDestination('vadakke')}
            />
            <ChoiceCell
              label={copy.destinations.shakthan}
              selected={destination === 'shakthan'}
              onSelect={() => setDestination('shakthan')}
            />
          </div>
        </div>

        {/* 4. Seen at + optional location pin */}
        <div>
          <label
            htmlFor="seen-at-select"
            className="block text-sm font-semibold text-primary"
          >
            {copy.seenAt}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <Select
              id="seen-at-select"
              value={stopSlug}
              onChange={(e) => setStopSlug(e.target.value)}
              options={stopOptions}
              className="flex-1"
            />
            <button
              type="button"
              onClick={handleUseLocation}
              aria-label={copy.useMyLocation}
              className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control transition-colors ${
                geoLocation
                  ? 'bg-select-bg text-accent-blue'
                  : 'bg-cell text-muted hover:text-primary'
              }`}
            >
              <PinIcon filled={Boolean(geoLocation)} className="h-5 w-5" />
              {geoLocation ? (
                <span
                  aria-label={copy.locationSaved}
                  className="absolute -right-1 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-success-text text-primary-contrast"
                >
                  <CheckIcon className="h-2.5 w-2.5" />
                </span>
              ) : null}
            </button>
          </div>
        </div>

        {/* 5. Already on the bus */}
        <Checkbox
          id="already-on-bus"
          label={copy.alreadyOnBus}
          checked={alreadyOnBus}
          onChange={(e) => setAlreadyOnBus(e.target.checked)}
        />

        {/* 6. Submit / Update */}
        <div className="mt-auto pt-4">
          <Button
            type="submit"
            variant="primary"
            disabled={!destination || submitting}
            className="w-full"
          >
            {isEdit ? copy.update : copy.submit}
          </Button>
        </div>
      </form>
    </div>
  );
}
