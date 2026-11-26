# Nutrition storage

Signed-in requests validate the Supabase session through Auth, then pass that same access token to the Data API. The owner is always the validated user ID, never client input. Token refresh is propagated through HttpOnly cookies, including failed downstream requests.

`public.nutrition_logs` is the source for new diary entries. Reads merge these with pre-existing D1 meal entries by ID, preferring Supabase. Existing D1 entries remain editable in their original storage. Saved foods, recipes, targets, workouts and measurements continue using D1.

The remote migration `nutrition_log_app_fields` added food_id, recipe_id, quantity, unit, brand, fiber_g, sugar_g, sodium_mg and confidence. Existing fields and rows were preserved. Imported logs without saved-food references can be resized using their stored nutrient snapshot. Unknown fiber is marked explicitly; the displayed fiber total includes only known values.

RLS must remain enabled with SELECT/INSERT/UPDATE/DELETE policies enforcing auth.uid() = user_id. The server uses only the publishable key plus the user's access token, never a service-role key. There is no automatic chat ingestion: records already written into this table for the user's ID appear on refresh and periodic sync.

Verification: `node tests/nutrition-logs.test.mjs`, `node tests/data.test.mjs`, and `node node_modules/typescript/bin/tsc --noEmit`.
