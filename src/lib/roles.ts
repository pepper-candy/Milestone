/** Role helpers for paired mentor/mentee vs Solo Challenge. */

export type AppRoleLabel = "Mentor" | "Mentee" | "Solo";

type RoleFlags = {
  is_child?: boolean | null;
  is_solo?: boolean | null;
};

/** Solo Challenge: owns progress and can author tasks/prize path. */
export function isSoloProfile(profile: RoleFlags): boolean {
  return Boolean(profile.is_child && profile.is_solo);
}

/** Paired mentee who still needs mentor PASS before claim. */
export function isPairedMentee(profile: RoleFlags): boolean {
  return Boolean(profile.is_child && !profile.is_solo);
}

/** Mentor or solo — create/edit/remove/import tasks and edit prize path. */
export function canAuthorWork(profile: RoleFlags): boolean {
  return !profile.is_child || Boolean(profile.is_solo);
}

export function roleLabel(profile: RoleFlags): AppRoleLabel {
  if (!profile.is_child) return "Mentor";
  if (profile.is_solo) return "Solo";
  return "Mentee";
}
