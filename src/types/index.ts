export type UserTaskStatus =
  | "available"
  | "pending"
  | "verified"
  | "claimed"
  | "removed"
  /** Mentee-suggested task awaiting parent Accept. */
  | "requested";

/** Glyph keys parents can pick; null = infer from category / task_no. */
export type TaskIconKey =
  | "target"
  | "book"
  | "mic"
  | "spark"
  | "footprints";

export interface Profile {
  id: string;
  invitation_code: string;
  nickname: string | null;
  avatar_url: string | null;
  is_child: boolean;
  /** Solo Challenge: child + self-authoring; no family links. */
  is_solo?: boolean;
  linked_parents: string[];
  linked_children: string[];
  selected_child_code?: string | null;
  /** EXP already spent into gems via Convert (multiples of 20). */
  converted_exp?: number;
  /** Mentor default prize path stops (JSON); copied to new mentees. */
  prize_path_default?: unknown;
  /** HKT calendar date (YYYY-MM-DD) for Day 1; null → use created_at. */
  journey_start_date?: string | null;
  /** EXP per hour for study sessions (solo-editable; default 0.5). */
  session_exp_per_hour?: number;
  created_at: string;
}

export interface LinkedAccount {
  id: string;
  invitation_code: string;
  nickname: string | null;
  avatar_url: string | null;
  /** Profile row created_at (invite / account start). */
  created_at: string | null;
}

export interface ProfileApiResponse {
  profile: Profile;
  roleLabel: "Mentor" | "Mentee" | "Solo";
  selectedChildCode: string | null;
  linkedMentees: LinkedAccount[];
  linkedMentors: LinkedAccount[];
}

export interface Task {
  id: string;
  task_no: string;
  /** Display category from CSV `cat` (also used as card title). */
  category: string;
  exp: number;
  gem: number;
  title: string | null;
  description: string | null;
  requires_proof: boolean;
  seq: number | null;
  prereq_1: string | null;
  prereq_2: string | null;
  /** Extended prerequisite list; when set, used for locking (legacy columns synced on save). */
  prereqs?: string[] | null;
  /** Override glyph; null = infer from category. */
  icon_key?: TaskIconKey | null;
  detail_title?: string | null;
  detail_lead?: string | null;
  detail_aim?: string | null;
  detail_body?: string | null;
  /** When true, task_no is discoverable via catalog lookup. */
  is_catalog_template?: boolean;
}

/** Ended session shown as a compact Finished log row. */
export interface SessionLogItem {
  id: string;
  ended_at: string;
  exp_earned: number;
  is_tutorial: boolean;
  duration_seconds: number | null;
  conductor_nickname: string | null;
  location_consistent: boolean | null;
  /** Solo optional note (shown without "Signed by" prefix). */
  session_note?: string | null;
}

export interface UserTask {
  id: string;
  user_id: string;
  task_id: string;
  status: UserTaskStatus;
  completed_at: string | null;
  proof_data: ProofData | null;
  marked_by_user_id?: string | null;
  marked_by_nickname?: string | null;
  task?: Task;
}

export interface ProofData {
  photo_url?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface Session {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  start_photo_url: string | null;
  end_photo_url: string | null;
  start_latitude: number | null;
  start_longitude: number | null;
  end_latitude: number | null;
  end_longitude: number | null;
  exp_earned: number;
  is_tutorial: boolean;
  location_consistent: boolean | null;
  conducted_by_user_id?: string | null;
  conductor_nickname?: string | null;
  /** Optional short note after session claim (solo). */
  session_note?: string | null;
}

export interface Milestone {
  id: string;
  gem_threshold: number;
  title: string;
  prize_name: string | null;
  prize_description: string | null;
  icon: string | null;
}

export interface UserMilestone {
  id: string;
  user_id: string;
  milestone_id: string;
  unlocked_at: string;
  claimed: boolean;
  milestone?: Milestone;
}

export interface ActiveSessionState {
  sessionId: string;
  /** UTC ISO start time from the server */
  startedAt: string;
  /** UTC ISO server clock at the moment this payload was built (for client sync) */
  serverNow: string;
  isTutorial: boolean;
}

export interface DailyQuote {
  quote: string;
  author: string;
  theme?: string;
}
