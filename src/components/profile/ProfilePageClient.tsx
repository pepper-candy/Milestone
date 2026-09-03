"use client";

import { LinkedAccountCard } from "@/components/profile/LinkedAccountCard";
import { LinkedInviteRow } from "@/components/profile/LinkedInviteRow";
import { ProfileEditCard } from "@/components/profile/ProfileEditCard";
import { BoltIcon, CheckIcon, SpinnerIcon } from "@/components/ui/Icons";
import { hasNickname } from "@/lib/auth";
import {
  fetchProfile,
  getCachedProfile,
  setCachedProfile,
} from "@/lib/profile-client-cache";
import { isSoloProfile } from "@/lib/roles";
import {
  clampSessionExpPerHour,
  MAX_SESSION_EXP_PER_HOUR,
  MIN_SESSION_EXP_PER_HOUR,
  SOLO_DEFAULT_SESSION_EXP_PER_HOUR,
} from "@/lib/scoring";
import { invalidateSoftDashboard, markSoftDashboardStale } from "@/lib/soft-nav";
import type { Profile, ProfileApiResponse } from "@/types";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

function soloRateFromProfile(profile: Profile | undefined | null): number {
  if (!profile) return SOLO_DEFAULT_SESSION_EXP_PER_HOUR;
  if (profile.session_exp_per_hour == null) {
    return SOLO_DEFAULT_SESSION_EXP_PER_HOUR;
  }
  return clampSessionExpPerHour(Number(profile.session_exp_per_hour));
}

/** SteppedRewardSlider-style track for solo session EXP/hour (0–10, step 0.1). */
function SessionExpRateSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const [pressing, setPressing] = useState(false);
  const min = MIN_SESSION_EXP_PER_HOUR;
  const max = MAX_SESSION_EXP_PER_HOUR;
  const progress = max === min ? 0 : (value - min) / (max - min);
  const accent = "#c8922a";
  const accentDeep = "#ecc788";
  const trackBg = "rgba(200,146,42,0.22)";
  const stops: number[] = [];
  for (let v = min; v <= max; v += 1) stops.push(v);

  useEffect(() => {
    if (!pressing) return;
    const end = () => setPressing(false);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [pressing]);

  return (
    <div className="relative min-w-0 flex-1 px-2 py-5">
      <div className="relative flex h-3 w-full min-w-0 items-center justify-between">
        <div
          className="pointer-events-none absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full"
          style={{ backgroundColor: trackBg }}
        />
        <div
          className="pointer-events-none absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full transition-[width] duration-150 ease-out"
          style={{
            width: `calc(${progress} * (100% - 0.625rem) + 0.3125rem)`,
            backgroundColor: accent,
          }}
        />

        {stops.map((stop) => {
          const reached = stop <= value + 0.001;
          const current = Math.abs(stop - value) < 0.05;
          return (
            <button
              key={stop}
              type="button"
              aria-label={`EXP per hour ${stop}`}
              aria-pressed={current}
              className="relative z-10 size-2.5 shrink-0 rounded-full transition-transform duration-150"
              style={{
                backgroundColor: reached ? accentDeep : trackBg,
                transform: current ? "scale(1.2)" : undefined,
              }}
              onPointerDown={() => setPressing(true)}
              onClick={() => onChange(clampSessionExpPerHour(stop))}
            />
          );
        })}

        <div
          className="pointer-events-none absolute top-1/2 z-30 transition-transform duration-150 ease-out"
          style={{
            left: `calc(${progress} * (100% - 0.625rem) + 0.3125rem)`,
            transform: `translate(-50%, ${pressing ? "calc(-50% - 40px)" : "-50%"})`,
          }}
        >
          <span
            className="flex h-7 min-w-7 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold leading-none text-white shadow-[0px_2px_8px_0px_rgba(0,0,0,0.2)]"
            style={{
              backgroundImage:
                "linear-gradient(151deg, rgb(252, 221, 166) 0%, rgb(200, 146, 42) 100%)",
            }}
          >
            <BoltIcon size={13} className="text-white" />
            {value}
          </span>
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={value}
        aria-label="Session EXP per hour"
        className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
        onPointerDown={() => setPressing(true)}
        onChange={(e) =>
          onChange(clampSessionExpPerHour(Number(e.target.value)))
        }
      />
    </div>
  );
}

export function ProfilePageClient() {
  const router = useRouter();
  const cached = getCachedProfile();
  const [data, setData] = useState<ProfileApiResponse | null>(cached);
  const [nickname, setNickname] = useState(cached?.profile.nickname ?? "");
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [removingCode, setRemovingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [goingBack, setGoingBack] = useState(false);
  const [expRateDraft, setExpRateDraft] = useState(
    soloRateFromProfile(cached?.profile),
  );
  const [savingRate, setSavingRate] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const applyProfile = useCallback((json: ProfileApiResponse) => {
    setCachedProfile(json);
    setData(json);
    setNickname(json.profile.nickname ?? "");
    setExpRateDraft(soloRateFromProfile(json.profile));
  }, []);

  const loadProfile = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(!getCachedProfile());
      }
      setError(null);
      try {
        const json = await fetchProfile({ force: true });
        applyProfile(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load profile");
      } finally {
        setLoading(false);
      }
    },
    [applyProfile],
  );

  useEffect(() => {
    if (cached) {
      setLoading(false);
      void fetchProfile({ force: true })
        .then(applyProfile)
        .catch(() => {
          /* keep cached */
        });
      return;
    }
    void loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  async function saveProfile(avatarUrl: string | null): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          avatar_url: avatarUrl,
        }),
      });
      const json = (await res.json()) as ProfileApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not save profile");
      }
      applyProfile(json);
      markSoftDashboardStale();
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveExpRate() {
    if (!data || !isSoloProfile(data.profile)) return;
    const next = clampSessionExpPerHour(expRateDraft);
    setSavingRate(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_exp_per_hour: next }),
      });
      const json = (await res.json()) as ProfileApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not save EXP rate");
      }
      applyProfile(json);
      markSoftDashboardStale();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save EXP rate");
    } finally {
      setSavingRate(false);
    }
  }

  async function selectMentee(code: string) {
    if (!data || data.profile.is_child || data.selectedChildCode === code) {
      return;
    }

    setSelecting(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_child_code: code }),
      });
      const json = (await res.json()) as ProfileApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not select mentee");
      }
      applyProfile(json);
      invalidateSoftDashboard();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not select mentee");
    } finally {
      setSelecting(false);
    }
  }

  async function removeUnusedInvite(
    code: string,
    role: "mentee" | "mentor",
  ) {
    if (!data || data.profile.is_child || removingCode) return;

    const ok = window.confirm(
      role === "mentor"
        ? "Remove this unused co-mentor invite? The account will be deleted and the code can be used again."
        : "Remove this unused invite? The account will be deleted and the code can be used again.",
    );
    if (!ok) return;

    setRemovingCode(code);
    setError(null);
    try {
      const res = await fetch("/api/invite", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, role }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not remove invite");
      }
      await loadProfile();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove invite");
    } finally {
      setRemovingCode(null);
    }
  }

  async function copyPasscode() {
    const code = data?.profile.invitation_code?.trim().toUpperCase() ?? "";
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setError("Could not copy passcode");
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <SpinnerIcon size={22} className="text-gold" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-16">
        <p className="text-sm text-red-600">{error || "Profile unavailable"}</p>
        <button
          type="button"
          onClick={() => void loadProfile()}
          className="text-sm font-semibold text-gold"
        >
          Retry
        </button>
      </div>
    );
  }

  const isParent = !data.profile.is_child;
  const isSolo = isSoloProfile(data.profile);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="sticky top-0 z-10 bg-[#f7f0e6]/95 px-4 pb-3 pt-4 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={goingBack}
            onClick={() => {
              if (goingBack) return;
              setGoingBack(true);
              router.push("/dashboard");
            }}
            className="flex size-10 items-center justify-center rounded-full border border-[rgba(200,146,42,0.2)] bg-surface text-gold disabled:cursor-wait"
            aria-label="Back to dashboard"
          >
            {goingBack ? (
              <SpinnerIcon size={18} className="text-gold" />
            ) : (
              <svg
                viewBox="0 0 20 20"
                className="size-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="M12.5 15 7.5 10l5-5" />
              </svg>
            )}
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold text-ink">Profile</h1>
            <p className="text-xs text-[rgba(28,22,16,0.55)]">
              {isSolo
                ? "Manage your Solo Challenge"
                : "Manage your account and links"}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[rgba(200,146,42,0.25)] bg-[rgba(252,221,166,0.35)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[1.2px] text-gold">
            {data.roleLabel}
          </span>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 pt-2">
        {error ? (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-center text-sm text-red-600">
            {error}
          </p>
        ) : null}

        <ProfileEditCard
          nickname={nickname}
          avatarUrl={data.profile.avatar_url}
          saving={saving}
          onNicknameChange={setNickname}
          onSave={(avatarUrl) => saveProfile(avatarUrl)}
        />

        {isSolo ? (
          <>
            <section className="flex flex-col gap-1.5">
              <h2 className="text-sm font-semibold uppercase tracking-[1.2px] text-[rgba(28,22,16,0.55)]">
                Your passcode
              </h2>
              <div className="rounded-2xl bg-surface px-4 py-4">
                <p className="text-center text-xl font-semibold tracking-[4px] text-ink">
                  {data.profile.invitation_code}
                </p>
                <p className="mt-1 text-center text-xs text-[rgba(28,22,16,0.55)]">
                  Keep this safe — it is your only sign-in code.
                </p>
                <button
                  type="button"
                  onClick={() => void copyPasscode()}
                  className="mt-3 w-full rounded-full border border-[rgba(200,146,42,0.35)] bg-[rgba(252,221,166,0.22)] px-4 py-2.5 text-sm font-semibold text-gold transition hover:bg-[rgba(252,221,166,0.35)]"
                >
                  {copiedCode ? "Copied!" : "Copy passcode"}
                </button>
              </div>
            </section>

            <section className="flex flex-col gap-1.5">
              <h2 className="text-sm font-semibold uppercase tracking-[1.2px] text-[rgba(28,22,16,0.55)]">
                Session EXP rate
              </h2>
              <div className="rounded-2xl bg-surface px-3 py-3">
                <div className="flex items-center gap-2">
                  <SessionExpRateSlider
                    value={expRateDraft}
                    onChange={setExpRateDraft}
                  />
                  <button
                    type="button"
                    disabled={savingRate}
                    onClick={() => void saveExpRate()}
                    aria-label="Save session EXP rate"
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-full transition enabled:active:brightness-95 disabled:opacity-60"
                    style={{
                      backgroundImage:
                        "linear-gradient(151deg, rgb(252, 221, 166) 0%, rgb(200, 146, 42) 100%)",
                      boxShadow: "0px 2px 8px 0px rgba(200, 146, 42, 0.35)",
                    }}
                  >
                    {savingRate ? (
                      <SpinnerIcon size={16} className="text-[#fffaf2]" />
                    ) : (
                      <CheckIcon size={18} className="text-[#fffaf2]" />
                    )}
                  </button>
                </div>
              </div>
            </section>
          </>
        ) : null}

        {isParent ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="text-sm font-semibold uppercase tracking-[1.2px] text-[rgba(28,22,16,0.55)]">
              Your mentees ({data.linkedMentees.length})
            </h2>
            {data.linkedMentees.length === 0 ? (
              <p className="rounded-2xl bg-surface px-4 py-4 text-sm text-[rgba(28,22,16,0.55)]">
                Link up a mentee below.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.linkedMentees.map((account) => {
                  const unused = !hasNickname(account.nickname);
                  return (
                    <li key={account.id}>
                      <LinkedAccountCard
                        account={account}
                        label="Mentee"
                        selectable
                        selected={
                          data.selectedChildCode === account.invitation_code
                        }
                        onSelect={() =>
                          void selectMentee(account.invitation_code)
                        }
                        removable={unused}
                        removing={removingCode === account.invitation_code}
                        onRemove={() =>
                          void removeUnusedInvite(
                            account.invitation_code,
                            "mentee",
                          )
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {selecting ? (
              <p className="mt-2 text-center text-xs text-gold">
                Switching mentee…
              </p>
            ) : null}
          </section>
        ) : null}

        {!isSolo ? (
          <section className="flex flex-col gap-1.5">
            <h2 className="text-sm font-semibold uppercase tracking-[1.2px] text-[rgba(28,22,16,0.55)]">
              Linked mentors ({data.linkedMentors.length})
            </h2>
            {data.linkedMentors.length === 0 ? (
              <p className="rounded-2xl bg-surface px-4 py-4 text-sm text-[rgba(28,22,16,0.55)]">
                {isParent
                  ? "Invite a co-mentor below."
                  : "No linked mentors yet."}
              </p>
            ) : (
              <ul className="space-y-3">
                {data.linkedMentors.map((account) => {
                  const unused = isParent && !hasNickname(account.nickname);
                  return (
                    <li key={account.id}>
                      <LinkedAccountCard
                        account={account}
                        label="Mentor"
                        removable={unused}
                        removing={removingCode === account.invitation_code}
                        onRemove={
                          unused
                            ? () =>
                                void removeUnusedInvite(
                                  account.invitation_code,
                                  "mentor",
                                )
                            : undefined
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {isParent ? (
          <LinkedInviteRow onInviteCreated={() => void loadProfile()} />
        ) : null}
      </div>
    </div>
  );
}
