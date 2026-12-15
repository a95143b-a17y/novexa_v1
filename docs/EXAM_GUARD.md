# NOVEXA EXAM GUARD

## Scope

EXAM GUARD applies only to assessments whose `assessment_type` is `mock_exam`.
Ordinary `quiz`, `practice`, `diagnostic` and other learning activities are not monitored by this first implementation.

## Implemented baseline

- A learner sees a notice before starting a supervised mock exam.
- The start action creates an integrity session owned by the authenticated learner.
- The browser requests fullscreen from the learner's explicit start click when supported.
- The client records minimal technical signals: page visibility becoming hidden, window losing focus, fullscreen being exited, and pagehide.
- A session is marked finished after successful submission.
- Events are stored with timestamps and session ownership in PostgreSQL.

## Privacy and decision safeguards

- No camera, microphone, screen capture, keystroke logging, face recognition, gaze tracking, emotion inference, or AI-authorship detector is enabled.
- Browser focus/visibility events can have benign causes (notifications, accessibility tools, browser UI, device changes). They are review signals, not proof.
- No event automatically changes a grade, invalidates an attempt, or sanctions a learner.
- A teacher or authorized reviewer must assess context and provide an appeal path before any adverse decision.
- The application cannot prevent a user from closing the browser, switching apps, or powering off a personal device. Fullscreen is a browser feature, not a kiosk lock.
- Camera-based identity verification, if ever considered, must be a separately scoped feature with a documented legal basis, clear notice, age-appropriate consent/guardian process where required, a non-camera alternative, strict retention limits, and human review. It is not part of this implementation.

## Database

Migration `0011_exam_guard.sql` creates:
- `assessment_integrity_sessions`
- `assessment_integrity_events`

The migration is additive and is not applied automatically. Apply it only to a dedicated Preview database after review and backup. Do not apply it to Production as part of this change.

## Deployment and readiness

This PR adds code and a migration only. It does not:
- apply the migration to Neon;
- enable camera or microphone access;
- create a kiosk browser or device-management policy;
- establish that all cheating can be detected;
- merge to main or deploy to Production.

## Next engineering steps

1. Add teacher controls and clear labels for supervised mock exams.
2. Add a reviewer console with event context, retention rules, and appeal workflow.
3. Add automated tests for authorization, event allowlists, session ownership, and quiz exclusion.
4. Perform accessibility, privacy, security, and school-policy reviews before any real assessment use.
