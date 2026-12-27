import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { CENTRES, DEMO_FARMER, DEMO_TOKEN, type Centre, type CropId } from "@/data/demo";
import { AVG_SERVICE_MIN, WEIGHING_LANES, expectedWait, reroutePlan } from "@/lib/ai";

/**
 * Farmer app state store.
 * Uses the single source of truth in `@/data/demo` and the shared throughput
 * model in `@/lib/ai`. Persists the latest token/queue snapshot to
 * localStorage so offline mode keeps critical details visible.
 */

const SNAPSHOT_KEY = "sahi-daam-farmer-snapshot";

export type Booking = {
  token: number;
  tokenNo: string;
  crop: CropId;
  quantity: number;
  vehicle: string;
  centreId: string;
  slotTime: string;
  date: string;
  waitMin: number;
};

export type FarmerProfile = {
  name: string;
  mobile: string;
  village: string;
  district: string;
  state: string;
  crops: CropId[];
  landArea: string;
  centreId: string;
  vehicle: string;
};

type Snapshot = {
  isLoggedIn: boolean;
  profile: FarmerProfile;
  booking: Booking;
  serving: number;
  checkedIn: boolean;
  rerouted: boolean;
  alertTriggered: boolean;
  journeyStage: number;
};

type Store = {
  isLoggedIn: boolean;
  login: (mobile: string) => void;
  logout: () => void;
  register: (p: FarmerProfile) => void;
  profile: FarmerProfile;

  booking: Booking;
  setBooking: (b: Booking) => void;

  serving: number;
  advanceServing: () => void;
  setServing: (n: number) => void;

  checkedIn: boolean;
  checkIn: () => void;

  online: boolean;
  toggleOnline: () => void;

  rerouted: boolean;
  alertTriggered: boolean;
  triggerOverloadAlert: () => void;
  rerouteToCentre: (centreId: string, extraWaitMin?: number) => void;

  journeyStage: number;
  setJourneyStage: (n: number) => void;

  voiceOpen: boolean;
  setVoiceOpen: (v: boolean) => void;

  position: number;
  waitMin: number;
  centre: Centre;
};

const DEFAULT_BOOKING: Booking = {
  token: DEMO_TOKEN.tokenNumber,
  tokenNo: DEMO_TOKEN.tokenNo,
  crop: DEMO_TOKEN.crop,
  quantity: DEMO_TOKEN.quantityQtl,
  vehicle: DEMO_FARMER.vehicle,
  centreId: DEMO_TOKEN.centreId,
  slotTime: DEMO_TOKEN.slotTime,
  date: new Date().toISOString().slice(0, 10),
  waitMin: DEMO_TOKEN.waitMin,
};

const DEFAULT_PROFILE: FarmerProfile = {
  name: DEMO_FARMER.name,
  mobile: DEMO_FARMER.mobile,
  village: DEMO_FARMER.village,
  district: DEMO_FARMER.district,
  state: DEMO_FARMER.state,
  crops: DEMO_FARMER.crops,
  landArea: DEMO_FARMER.landArea,
  centreId: DEMO_FARMER.centreId,
  vehicle: DEMO_FARMER.vehicle,
};

function readSnapshot(): Snapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Snapshot;
  } catch {
    return null;
  }
}

function saveSnapshot(snapshot: Snapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    /* ignore quota/storage errors */
  }
}

const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [profile, setProfile] = useState<FarmerProfile>(DEFAULT_PROFILE);
  const [booking, setBooking] = useState<Booking>(DEFAULT_BOOKING);
  const [serving, setServing] = useState(DEMO_TOKEN.servingNumber);
  const [checkedIn, setCheckedIn] = useState(false);
  const [online, setOnline] = useState(true);
  const [rerouted, setRerouted] = useState(false);
  const [alertTriggered, setAlertTriggered] = useState(true);
  const [journeyStage, setJourneyStage] = useState(2);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate offline snapshot and real browser connectivity after mount.
  useEffect(() => {
    const snap = readSnapshot();
    if (snap) {
      setIsLoggedIn(snap.isLoggedIn);
      setProfile(snap.profile);
      setBooking(snap.booking);
      setServing(snap.serving);
      setCheckedIn(snap.checkedIn);
      setRerouted(snap.rerouted);
      setAlertTriggered(snap.alertTriggered ?? true);
      setJourneyStage(snap.journeyStage);
    }
    if (typeof navigator !== "undefined") {
      setOnline(navigator.onLine);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveSnapshot({
      isLoggedIn,
      profile,
      booking,
      serving,
      checkedIn,
      rerouted,
      alertTriggered,
      journeyStage,
    });
  }, [
    hydrated,
    isLoggedIn,
    profile,
    booking,
    serving,
    checkedIn,
    rerouted,
    alertTriggered,
    journeyStage,
  ]);

  // Simulated demo queue movement — one token every ~14 seconds.
  useEffect(() => {
    if (!isLoggedIn || !online) return;
    const id = setInterval(() => {
      setServing((s) => (s < booking.token ? s + 1 : s));
    }, 14000);
    return () => clearInterval(id);
  }, [isLoggedIn, online, booking.token]);

  const position = Math.max(booking.token - serving, 0);
  const waitMin = expectedWait(position, WEIGHING_LANES, AVG_SERVICE_MIN);
  const centre = CENTRES.find((c) => c.id === booking.centreId) ?? (CENTRES[0] as Centre);

  const login = useCallback((mobile: string) => {
    setProfile((p) => ({
      ...p,
      name: mobile === DEMO_FARMER.mobile ? DEMO_FARMER.name : p.name || DEMO_FARMER.name,
      mobile,
    }));
    setIsLoggedIn(true);
  }, []);

  const rerouteToCentre = useCallback(
    (centreId: string, extraWaitMin?: number) => {
      const target = CENTRES.find((c) => c.id === centreId);
      const current = CENTRES.find((c) => c.id === booking.centreId) ?? (CENTRES[0] as Centre);
      const plan = reroutePlan(current, CENTRES, 12);
      const computedWait = target ? target.waitMin + (extraWaitMin ?? 0) : plan.projectedWaitMin;
      setRerouted(true);
      setBooking((b) => ({
        ...b,
        centreId,
        slotTime: DEMO_TOKEN.recommendedSlotTime,
        waitMin: computedWait,
      }));
    },
    [booking.centreId],
  );

  const value = useMemo<Store>(
    () => ({
      isLoggedIn,
      login,
      logout: () => setIsLoggedIn(false),
      register: (p) => {
        setProfile(p);
        setIsLoggedIn(true);
      },
      profile,
      booking,
      setBooking,
      serving,
      setServing,
      advanceServing: () => setServing((s) => Math.min(s + 1, booking.token)),
      checkedIn,
      checkIn: () => {
        setCheckedIn(true);
        setJourneyStage((s) => Math.max(s, 3));
      },
      online,
      toggleOnline: () => setOnline((o) => !o),
      rerouted,
      alertTriggered,
      triggerOverloadAlert: () => {
        setAlertTriggered(true);
        setRerouted(false);
      },
      rerouteToCentre,
      journeyStage,
      setJourneyStage,
      voiceOpen,
      setVoiceOpen,
      position,
      waitMin,
      centre,
    }),
    [
      isLoggedIn,
      login,
      profile,
      booking,
      serving,
      checkedIn,
      online,
      rerouted,
      alertTriggered,
      rerouteToCentre,
      journeyStage,
      voiceOpen,
      position,
      waitMin,
      centre,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside AppStoreProvider");
  return ctx;
}
