---
name: Solo Challenge Mode
overview: "Add a self-serve Solo Challenge account on the arrival page: one generated passcode, no family links. Solo users author their own tasks and prize path, self-check then claim gems, and run study sessions without GPS — with a custom EXP rate and an optional session note. Dual mentor/mentee is unchanged."
todos:
  - id: schema-roles
    content: SQL migration (is_solo, session_exp_per_hour, session_note) + types + src/lib/roles.ts
    status: pending
  - id: signup-flow
    content: Login Start a Solo Challenge, auth createSolo, setup + one-code remember screen, skip first-child
    status: pending
  - id: tasks-aim
    content: Solo can create/edit/import tasks and prize path; complete -> verify no Claim; hide PASS/family UI
    status: pending
  - id: sessions
    content: "Solo timer: no GPS, profile EXP rate, optional note + datalist, log slot without Signed by"
    status: pending
  - id: profile
    content: "Solo profile: show passcode, hide invites/links, EXP rate control"
    status: pending
isProject: false
---

# Solo Challenge Mode

MILESTONE today is a **paired** product: a mentor account (`is_child: false`) invites a mentee (`is_child: true`) and they share one progress record. Mentees mark work **pending**; mentors **PASS**; mentees **Claim**. Sessions are 0.5 EXP/hour (1 EXP per 2 hours); mentee sessions can attach GPS; mentor tutorials are 3× and skip the environment check.

Solo is a **third role** on a **single unlinked account**. Dual signup and pairing stay exactly as they are. No conversion dual ↔ solo in this pass.

```mermaid
flowchart TD
  arrival[Login arrival]
  arrival -->|existing code| signIn[Sign in]
  arrival -->|Start as a Mentor| mentorSignup[Create mentor]
  arrival -->|Start a Solo Challenge| soloSignup[Create solo]
  mentorSignup --> setup[Nickname setup]
  soloSignup --> setup
  setup -->|mentor| rememberPair[Save mentor plus mentee codes]
  setup -->|solo| rememberSolo[Save one passcode]
  setup -->|paired mentee| dash[Dashboard]
  rememberPair --> dash
  rememberSolo --> dash
```



## Role model

Keep `is_child` for data ownership (sessions, gems, and `user_tasks` live on this user). Add `profiles.is_solo`.

- **Paired mentee:** `is_child && !is_solo` — current child behavior
- **Mentor:** `!is_child` — current parent behavior
- **Solo:** `is_child && is_solo` — own progress **and** authoring powers; empty `linked_parents` / `linked_children`

Add a small helper (e.g. `[src/lib/roles.ts](src/lib/roles.ts)`) used by APIs and UI:

- `canAuthorWork` — mentor or solo (create/edit/remove/import tasks, edit prize path, set journey start)
- `isPairedMentee` — child who still needs mentor PASS
- `roleLabel` — `"Mentor" | "Mentee" | "Solo"`

Subject resolution (`ensureTasksForViewer`, session credit, gem convert) already uses the child’s own id when `is_child` — solo keeps that path.

## Signup (arrival page)

Mirror **Start as a Mentor** on `[src/app/(auth)/login/page.tsx](src/app/(auth)`/login/page.tsx):

1. New text button **Start a Solo Challenge**
2. Reuse `[/api/auth/mentor-suggest](src/app/api/auth/mentor-suggest/route.ts)` (or rename internally to a shared suggest) to fill a 5-character code
3. Swipe becomes **Swipe to Signup** with `{ createSolo: true }`

`[src/app/api/auth/route.ts](src/app/api/auth/route.ts)`: `createSolo` provisions auth + profile like mentor signup, but:

- `is_child: true`, `is_solo: true`
- empty link arrays
- **do not** call first-child / create a second user

After nickname setup (`[src/app/(auth)/setup/page.tsx](src/app/(auth)`/setup/page.tsx)): route solo to `[/remember-codes](src/app/(auth)`/remember-codes/page.tsx) with a **one-code** layout (copy passcode + continue). Skip `/api/auth/first-child`. Dashboard must not redirect solo to pairing (`[src/app/(dashboard)/dashboard/page.tsx](src/app/(dashboard)`/dashboard/page.tsx) currently only does that for mentors with no mentees).

Invite APIs stay mentor-only. Profile hides mentee switch, invite rows, and linked-mentor lists for solo.

## Tasks and aim (prize path)

Empty start, same as a new mentee. Empty list shows **Add task** plus **Import Task from Sample Template** (today this is mentor-only in `[TaskList.tsx](src/components/tasks/TaskList.tsx)` via `showImport = !isChild && !hasActiveAssignments`). Solo uses the same import (`import_template` with `child_user_id = self`); it already seeds the system prize path when empty.

API changes in `[src/app/api/tasks/route.ts](src/app/api/tasks/route.ts)`:

- **create / update / delete / remove / import / undo:** allow solo; target is always `user.id` (never a linked child)
- **create** assigns `available`, not `requested`
- **complete** (paired mentee): still `pending`
- **complete** (solo): write `verify` immediately (self-check). Existing **Claim** stays (`pending`/`PASS` never shown). AMEND: CLAIM didnt stay for solo, solo only one press the task is done and rewards claim!
- Hide mentee **request, claim** and mentor **PASS** on solo cards

Prize path: allow solo to edit their own `mentee_milestones` in `[src/app/api/milestones/route.ts](src/app/api/milestones/route.ts)`. `[PrizePathEditor](src/components/progress/PrizePathEditor.tsx)` `canEdit` for solo; hide **Apply to all mentees**. Journey start date: solo may set their own date (today mentor-only in `[src/app/api/profile/route.ts](src/app/api/profile/route.ts)`).

## Sessions: no GPS, custom rate(potential zero rate), optional note

Solo timer behaves like a mentor start/end (no environment sheet, no location) but is **not** a tutorial: `is_tutorial: false`, no ×3, no “signed by mentor”.

**Rate:** store `profiles.session_exp_per_hour` (default `0.5`). Solo can edit it on Profile (clamp ~0.1–10, one decimal). `[calculateSessionExp](src/lib/scoring.ts)` should take the hourly rate; session **end** in `[src/app/api/session/route.ts](src/app/api/session/route.ts)` reads the **subject** profile (solo = self; paired mentee unchanged at 0.5; mentor tutorial still 1.5). Client cannot send a one-off rate.

**Note (after the session):** on the existing **Swipe to Claim** sheet in `[SessionTimer.tsx](src/components/timer/SessionTimer.tsx)`:

- Optional short text field (`maxLength` ~32 so it stays one line)
- Same swipe saves the note if filled, or claims with no note if empty
- Persist on `sessions.session_note` via PATCH on `[src/app/api/session/[id]/route.ts](src/app/api/session/[id]/route.ts)`
- Finished log currently shows `Signed by {conductor_nickname}` (`[TaskCard` LogSubtitle](src/components/tasks/TaskCard.tsx)). For solo, put the note in that slot **without** the “Signed by” prefix; skip location consistent/inconsistent
- Suggest previous notes: distinct non-empty `session_note` values already on that user’s ended sessions (pass from dashboard into the timer as a native `<datalist>` / dropdown)

Paired mentor/mentee timers are unchanged.

```mermaid
sequenceDiagram
  participant User
  participant Timer as SessionTimer
  participant API as session API
  User->>Timer: Swipe to Start
  Timer->>API: start no GPS
  User->>Timer: Swipe to End
  Timer->>API: end compute EXP from profile rate
  API-->>Timer: completed session
  User->>Timer: optional note then Swipe to Claim
  Timer->>API: PATCH session_note
```



## Schema

New SQL script (same style as `[scripts/migrate_journey_start_and_requested.sql](scripts/migrate_journey_start_and_requested.sql)`):

- `profiles.is_solo boolean default false`
- `profiles.session_exp_per_hour numeric default 0.5`
- `sessions.session_note text`

Update `[src/types/index.ts](src/types/index.ts)` (`Profile`, `Session`, `SessionLogItem`, `ProfileApiResponse.roleLabel`).

## Out of scope

- Switching an existing mentor/mentee account into solo (or the reverse)
- Attaching a mentor to a solo account later
- A separate recurring-habit tracker
- Changing 20 EXP = 1 gem

