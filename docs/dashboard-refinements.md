# Dashboard refinements — 28 October 2026

Bottom navigation: Career, Training, Overview, Nutrition, Progress. Progress is an independent hash route. Overview no longer embeds progress. Compact overview summaries retain their existing shortcuts.

The quote appears directly below the top bar across the app. Settings saves it in account-scoped nutrition targets; an empty quote hides the banner. Saving nutrition targets preserves the current quote. The initial quote is original, unattributed text.

Routine cardio defaults to 30 minutes on the treadmill, including existing routines through migration 0005. Routine settings can adjust or disable it. New sessions copy the plan duration and persist a separate completion boolean through the existing workout journal and revision checks. Historical sessions default to zero cardio and are not reclassified. Cardio never contributes to lifted volume or strength sets.

Nutrition keeps the four primary nutrient cards and places sugar, sodium and ten vitamins/minerals in a closed disclosure. Optional label fields live in the saved food editor. Missing values remain unknown; partial daily totals show entry coverage. Quantities and recipes scale micronutrients, preserving historical entry snapshots.

## Storage

D1 migration 0005 adds nullable JSON text fields to foods and legacy meal entries, quote text to targets, and cardio fields to routines/workouts. It is schema-only. The Sites publisher applies it before the Worker update.

Supabase migration `nutrition_log_micronutrients` was applied to project `lhzexsvndgondbcwljom`:

```sql
ALTER TABLE public.nutrition_logs ADD COLUMN micronutrients jsonb;
ALTER TABLE public.nutrition_logs ADD CONSTRAINT nutrition_logs_micronutrients_object
  CHECK (micronutrients IS NULL OR jsonb_typeof(micronutrients) = 'object');
```

Existing user-scoped RLS policies are unchanged. Verification confirmed the JSONB column, object constraint, enabled RLS and owner-scoped SELECT/INSERT/UPDATE/DELETE policies. Existing unrelated advisor: leaked-password protection disabled (https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Validation

- TypeScript no-emit check and production build passed.
- 32 data integrity checks, nutrition adapter checks and 13 workout reliability checks passed.
- Tests cover quote persistence/account isolation, 30-minute routine defaults, cardio round-trip without adding strength volume, micronutrient storage/scaling, historical snapshots and unknown values.
- Desktop preview verified navigation, compact cards, quote editing and target-save preservation, Progress contrast, collapsed/expanded nutrition details, and sample-workout cardio completion.
- No live personal workout or nutrition records were created for QA. Mobile layout has five equal dock columns and two-column compact summary cards; a physical mobile viewport was not exercised.
