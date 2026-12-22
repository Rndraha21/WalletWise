import { useEffect, useState } from "react";
import { getUserProfile, type UserProfile } from "../db";
import { APP_VERSION_CODE } from "../utils/appUpdate";

export type { UserProfile };

const ONBOARDING_KEY = "walletwise_onboarding_done";
const PROFILE_KEY = "walletwise_profile";
const HOME_TOUR_VERSION_KEY = "walletwise_home_tour_version_code";
export const USER_PROFILE_UPDATED_EVENT = "walletwise-profile-updated";

function shouldStartHomeTourForCurrentVersion() {
  if (localStorage.getItem(ONBOARDING_KEY) !== "true") return false;

  const savedVersionCode = localStorage.getItem(HOME_TOUR_VERSION_KEY);
  if (savedVersionCode === null) return true;

  const parsedVersionCode = Number(savedVersionCode);
  return (
    !Number.isFinite(parsedVersionCode) || APP_VERSION_CODE > parsedVersionCode
  );
}

export function useOnboarding() {
  const [hasCompleted, setHasCompleted] = useState<boolean>(() => {
    return localStorage.getItem(ONBOARDING_KEY) === "true";
  });

  const [profile, setProfile] = useState<UserProfile | null>(() => {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return parsed.name
        ? { name: parsed.name, avatar: parsed.avatar ?? null }
        : null;
    } catch {
      return null;
    }
  });

  const [isTourActive, setIsTourActive] = useState<boolean>(
    shouldStartHomeTourForCurrentVersion,
  );

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const dbProfile = await getUserProfile();
        if (!active || !dbProfile) return;

        const cleaned: UserProfile = {
          name: dbProfile.name.trim(),
          avatar: dbProfile.avatar ?? null,
        };

        setProfile(cleaned);
        localStorage.setItem(PROFILE_KEY, JSON.stringify(cleaned));
      } catch (error) {
        console.error("Gagal memuat profile dari DB:", error);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleProfileUpdated = (event: Event) => {
      const updatedProfile = (event as CustomEvent<UserProfile>).detail;
      if (!updatedProfile) return;
      setProfile(updatedProfile);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(updatedProfile));
    };

    window.addEventListener(USER_PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () =>
      window.removeEventListener(
        USER_PROFILE_UPDATED_EVENT,
        handleProfileUpdated,
      );
  }, []);

  const startWithProfile = (userProfile: UserProfile) => {
    const cleaned: UserProfile = {
      name: userProfile.name.trim(),
      avatar: userProfile.avatar ?? null,
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(cleaned));
    setProfile(cleaned);
    setIsTourActive(true);
  };

  const finishOnboardingTour = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    localStorage.setItem(HOME_TOUR_VERSION_KEY, String(APP_VERSION_CODE));
    setIsTourActive(false);
    setHasCompleted(true);
  };

  return {
    hasCompleted,
    profile,
    isTourActive,
    startWithProfile,
    finishOnboardingTour,
  };
}
