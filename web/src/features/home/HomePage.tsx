import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { FALLBACK_CATALOGUE } from '../../api/fallbackCatalogue';
import { getDevScenario } from '../../api/mockApi';
import type {
  CatalogueResponse,
  EstimatesResponse,
  FeedbackReason,
  FeedbackResponse,
} from '../../api/types';
import { BusRow } from '../../components/BusRow';
import { Button } from '../../components/Button';
import { OfflineChip } from '../../components/Chip';
import { MenuIcon, PlusIcon } from '../../components/Icons';
import { Pill } from '../../components/Pill';
import { HomeSkeleton } from '../../components/Skeleton';
import { Tile } from '../../components/Tile';
import { copy } from '../../copy';
import {
  selectVisibleBuses,
  sliceVisibleBuses,
  type DestinationFilter,
} from '../../domain/filter';
import {
  createSessionSnapshot,
  getNextEligibleFeedbackItem,
  type SessionSnapshot,
  type SnapshotItem,
} from '../../domain/snapshot';
import {
  computeServerOffsetMs,
  formatMinutesLabel,
  getMinutesRemaining,
} from '../../domain/time';
import {
  getCachedCatalogue,
  getCachedEstimates,
  saveCachedCatalogue,
  saveCachedEstimates,
} from '../../storage/cache';
import { submitWithOutbox } from '../../storage/outboxStore';
import {
  getAnsweredFeedbackIds,
  getOrCreateInstallationId,
  getPreferredStop,
  markFeedbackAnswered,
  setPreferredStop,
} from '../../storage/preferences';
import { uuid } from '../../storage/uuid';
import { FeedbackModal } from '../feedback/FeedbackModal';
import { StopPickerSheet } from '../stop-picker/StopPickerSheet';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(nav.standalone) || mediaMatch;
}

const FEEDBACK_GRACE_MINUTES = 5;

export function HomePage() {
  const navigate = useNavigate();
  const [catalogue, setCatalogue] = useState<CatalogueResponse | null>(null);
  const [preferredStop, setPreferredStopState] = useState<string | null>(() =>
    getPreferredStop(),
  );
  const [pickerOpen, setPickerOpen] = useState<boolean>(
    () => getPreferredStop() === null,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [estimates, setEstimates] = useState<EstimatesResponse | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [filter, setFilter] = useState<DestinationFilter>('all');
  const [expanded, setExpanded] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [isInstalled, setIsInstalled] = useState(() => isStandaloneMode());
  const [browserOffline, setBrowserOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  const sessionIdRef = useRef<string>(uuid());
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(() => new Set());
  const [isVisible, setIsVisible] = useState(
    () => document.visibilityState === 'visible',
  );

  const activeStopSlug = preferredStop ?? 'college-front-gate';

  useEffect(() => {
    void getAnsweredFeedbackIds().then((ids) => {
      if (ids.size > 0) setAnsweredIds(ids);
    });
  }, []);

  const loadEstimates = useCallback(async (stopSlug: string) => {
    try {
      const data = await apiClient.getEstimates(stopSlug);
      const fetchNowMs = Date.now();
      const offset = computeServerOffsetMs(data.server_time, fetchNowMs);
      setEstimates(data);
      setServerOffsetMs(offset);
      setNowMs(fetchNowMs);
      setSnapshot(
        (prev) => prev ?? createSessionSnapshot(sessionIdRef.current, data, fetchNowMs),
      );
      if (!data.fromCache) {
        void saveCachedEstimates(stopSlug, data, fetchNowMs);
      }
    } catch {
      const cached = await getCachedEstimates(stopSlug);
      if (cached) {
        const refMs = cached.fetched_at ?? Date.now();
        setEstimates(cached);
        setServerOffsetMs(computeServerOffsetMs(cached.server_time, refMs));
        setNowMs(Date.now());
      } else {
        setEstimates(null);
        setServerOffsetMs(0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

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

  useEffect(() => {
    setLoading(true);
    void loadEstimates(activeStopSlug);
  }, [activeStopSlug, loadEstimates]);

  // Close header menu on outside tap or Escape
  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // Refresh every ~60s, on visibility/focus, and track online/offline
  useEffect(() => {
    const onVisibleOrFocus = () => {
      const visible = document.visibilityState === 'visible';
      setIsVisible(visible);
      if (visible) {
        setNowMs(Date.now());
        void loadEstimates(activeStopSlug);
      }
    };
    const onOnline = () => {
      setBrowserOffline(false);
      void loadEstimates(activeStopSlug);
    };
    const onOffline = () => {
      setBrowserOffline(true);
      void loadEstimates(activeStopSlug);
    };

    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadEstimates(activeStopSlug);
      }
    }, 60_000);

    const countdownTimer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);

    document.addEventListener('visibilitychange', onVisibleOrFocus);
    window.addEventListener('focus', onVisibleOrFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.clearInterval(refreshTimer);
      window.clearInterval(countdownTimer);
      document.removeEventListener('visibilitychange', onVisibleOrFocus);
      window.removeEventListener('focus', onVisibleOrFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [activeStopSlug, loadEstimates]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (!isStandaloneMode()) {
        setInstallPrompt(e as BeforeInstallPromptEvent);
      }
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const vadakkeTileText = useMemo(() => {
    if (!estimates?.tiles.vadakke) return null;
    const mins = getMinutesRemaining(
      estimates.tiles.vadakke.arrival_at,
      nowMs,
      serverOffsetMs,
    );
    return mins === null ? null : formatMinutesLabel(mins, copy);
  }, [estimates, nowMs, serverOffsetMs]);

  const shakthanTileText = useMemo(() => {
    if (!estimates?.tiles.shakthan) return null;
    const mins = getMinutesRemaining(
      estimates.tiles.shakthan.arrival_at,
      nowMs,
      serverOffsetMs,
    );
    return mins === null ? null : formatMinutesLabel(mins, copy);
  }, [estimates, nowMs, serverOffsetMs]);

  const allVisibleRows = useMemo(() => {
    if (!estimates) return [];
    return selectVisibleBuses(estimates.buses, filter, nowMs, serverOffsetMs);
  }, [estimates, filter, nowMs, serverOffsetMs]);

  const displayedRows = useMemo(
    () => sliceVisibleBuses(allVisibleRows, expanded),
    [allVisibleRows, expanded],
  );

  const graceMinutes =
    import.meta.env.DEV && getDevScenario() === 'feedback' ? -1 : FEEDBACK_GRACE_MINUTES;

  const activeFeedbackItem = useMemo(
    () =>
      getNextEligibleFeedbackItem(snapshot, {
        nowMs,
        graceMinutes,
        isVisible,
        isActive: true,
        dismissedIds,
        answeredIds,
      }),
    [snapshot, nowMs, graceMinutes, isVisible, dismissedIds, answeredIds],
  );

  const handleSelectStop = (slug: string) => {
    setPreferredStop(slug);
    setPreferredStopState(slug);
    setPickerOpen(false);
    setSnapshot(null);
  };

  const handleFeedbackSubmit = async (
    item: SnapshotItem,
    response: FeedbackResponse,
    reason: FeedbackReason | null,
  ) => {
    setAnsweredIds((prev) => new Set(prev).add(item.estimate_id));
    void markFeedbackAnswered(item.estimate_id);
    const clientUuid = uuid();
    await submitWithOutbox(
      {
        client_uuid: clientUuid,
        type: 'feedback',
        payload: {
          client_uuid: clientUuid,
          installation_id: getOrCreateInstallationId(),
          session_id: sessionIdRef.current,
          estimate_id: item.estimate_id,
          response,
          reason,
        },
        created_at: new Date().toISOString(),
        attempts: 0,
        next_attempt_at: 0,
      },
      apiClient,
    );
  };

  const handleFeedbackDismiss = (estimateId: string) => {
    setDismissedIds((prev) => new Set(prev).add(estimateId));
  };

  const isOffline = Boolean(estimates?.fromCache) || browserOffline;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-3 pt-3">
      {/* Top bar */}
      <header className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-primary">
            {copy.appName}
          </h1>
          {isOffline ? <OfflineChip /> : null}
        </div>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label={copy.menuLabel}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-primary hover:bg-soft-button"
          >
            <MenuIcon className="h-6 w-6" />
          </button>

          {menuOpen ? (
            <nav
              aria-label={copy.menuLabel}
              className="absolute right-0 top-12 z-30 w-48 rounded-card bg-surface py-1.5 shadow-card"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setPickerOpen(true);
                }}
                className="flex min-h-[44px] w-full items-center px-4 text-left text-sm font-medium text-primary hover:bg-cell"
              >
                {copy.changeStop}
              </button>
              <Link
                to="/team"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center px-4 text-sm font-medium text-primary hover:bg-cell"
              >
                {copy.meetTeam}
              </Link>
              <Link
                to="/privacy"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center px-4 text-sm font-medium text-primary hover:bg-cell"
              >
                {copy.privacy}
              </Link>
            </nav>
          ) : null}
        </div>
      </header>

      <main className="mt-3 flex flex-1 flex-col">
        {loading ? (
          <HomeSkeleton />
        ) : (
          <>
            {/* Two destination tiles */}
            <section aria-label={copy.destination} className="grid grid-cols-2 gap-3">
              <Tile
                title={copy.destinations.vadakke}
                timeText={vadakkeTileText}
                accentColor="blue"
                dimmed={isOffline}
              />
              <Tile
                title={copy.destinations.shakthan}
                timeText={shakthanTileText}
                accentColor="purple"
                dimmed={isOffline}
              />
            </section>

            {/* Upcoming buses heading + filter pills */}
            <section className="mt-4 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-primary">{copy.upcoming}</h2>
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label={copy.upcoming}
                >
                  <Pill
                    label={copy.filters.all}
                    selected={filter === 'all'}
                    onClick={() => setFilter('all')}
                  />
                  <Pill
                    label={copy.filters.vadakke}
                    selected={filter === 'vadakke'}
                    onClick={() => setFilter('vadakke')}
                  />
                  <Pill
                    label={copy.filters.shakthan}
                    selected={filter === 'shakthan'}
                    onClick={() => setFilter('shakthan')}
                  />
                </div>
              </div>

              {displayedRows.length === 0 ? (
                <p className="mt-4 rounded-control bg-surface px-4 py-4 text-center text-sm text-muted shadow-card">
                  {copy.emptyList}
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {displayedRows.map((row) => (
                    <BusRow
                      key={row.estimate_id}
                      busName={row.bus_name}
                      destination={row.destination}
                      minutes={row.minutes}
                      dimmed={isOffline}
                      onEdit={() =>
                        navigate(`/edit/${row.estimate_id}`, {
                          state: {
                            bus_name: row.bus_name,
                            destination: row.destination,
                            stop_slug: activeStopSlug,
                          },
                        })
                      }
                    />
                  ))}
                </div>
              )}

              {allVisibleRows.length > 3 ? (
                <div className="mt-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => !e)}
                    className="min-h-[44px] px-4 text-sm font-semibold text-primary hover:underline"
                  >
                    {expanded ? copy.less : copy.more}
                  </button>
                </div>
              ) : null}
            </section>

            {/* Prominent Add bus button */}
            <div className="mt-3">
              <Button variant="soft" className="w-full" onClick={() => navigate('/add')}>
                <PlusIcon className="h-5 w-5" />
                {copy.addBus}
              </Button>
            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-2 flex items-center justify-center gap-4 text-[13px] text-muted">
        <Link
          to="/team"
          className="inline-flex min-h-[44px] items-center hover:text-primary"
        >
          {copy.meetTeam}
        </Link>
        {installPrompt && !isInstalled ? (
          <>
            <span aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => {
                void installPrompt.prompt().then(() => setInstallPrompt(null));
              }}
              className="inline-flex min-h-[44px] items-center hover:text-primary"
            >
              {copy.addToHome}
            </button>
          </>
        ) : null}
      </footer>

      <StopPickerSheet
        open={pickerOpen}
        stops={(catalogue ?? FALLBACK_CATALOGUE).stops}
        selectedSlug={preferredStop}
        dismissible={preferredStop !== null}
        onSelect={handleSelectStop}
        onClose={() => setPickerOpen(false)}
      />

      {activeFeedbackItem ? (
        <FeedbackModal
          key={activeFeedbackItem.estimate_id}
          item={activeFeedbackItem}
          onSubmit={handleFeedbackSubmit}
          onDismiss={handleFeedbackDismiss}
        />
      ) : null}
    </div>
  );
}
