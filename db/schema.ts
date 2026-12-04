import {sql} from 'drizzle-orm';
import {sqliteTable,text,integer,real,primaryKey,foreignKey,index,uniqueIndex,check} from 'drizzle-orm/sqlite-core';
const key=()=>({ownerId:text('owner_id').notNull(),id:text('id').notNull()});
const owned=(t:any)=>[primaryKey({columns:[t.ownerId,t.id]})];
const nutrients=()=>({calories:real('calories').notNull(),protein:real('protein').notNull(),carbs:real('carbs').notNull(),fat:real('fat').notNull(),fiber:real('fiber').notNull(),sugar:real('sugar'),sodium:real('sodium'),micronutrients:text('micronutrients')});
export const profiles=sqliteTable('profiles',{ownerId:text('owner_id').primaryKey(),email:text('email').notNull(),createdAt:integer('created_at').notNull()});
export const profileImportReceipts=sqliteTable('profile_import_receipts',{...key()},owned);
export const calendarImportReceipts=sqliteTable('calendar_import_receipts',{...key()},owned);
export const trainingImportReceipts=sqliteTable('training_import_receipts',{...key()},owned);
export const habitLogs=sqliteTable('habit_logs',{...key(),date:text('date').notNull(),habitId:text('habit_id').notNull(),value:integer('value').notNull()},t=>[
 ...owned(t),uniqueIndex('idx_habit_logs_owner_date_habit').on(t.ownerId,t.date,t.habitId),
 check('habit_logs_canonical_id',sql`${t.id} = ${t.date} || '_' || ${t.habitId}`),
 check('habit_logs_valid_habit',sql`${t.habitId} IN ('pushups','pullups','supplements_am','supplements_pm','healthy_eating','steps','prayer_am','prayer_pm')`),
 check('habit_logs_valid_value',sql`typeof(${t.value}) = 'integer' AND ${t.value} >= 0 AND ${t.value} <= CASE WHEN ${t.habitId} = 'steps' THEN 100000 WHEN ${t.habitId} IN ('pushups','pullups') THEN 1000 ELSE 1 END`),
]);
export const todos=sqliteTable('todos',{...key(),text:text('text').notNull(),completed:integer('completed',{mode:'boolean'}).notNull(),createdAt:integer('created_at').notNull()},t=>[
 ...owned(t),index('idx_todos_owner_created_at').on(t.ownerId,t.createdAt),
 check('todos_valid_text',sql`length(trim(${t.text})) BETWEEN 1 AND 500`),check('todos_valid_completed',sql`${t.completed} IN (0,1)`),
 check('todos_valid_created_at',sql`typeof(${t.createdAt}) = 'integer' AND ${t.createdAt} BETWEEN 0 AND 8640000000000000`),
]);
export const exercises=sqliteTable('exercises',{...key(),name:text('name').notNull(),muscle:text('muscle').notNull(),equipment:text('equipment').notNull(),notes:text('notes').notNull()},owned);
export const routines=sqliteTable('routines',{...key(),cardioIncline:real('cardio_incline'),cardioSpeed:real('cardio_speed'),cardioMinutes:integer('cardio_minutes').notNull().default(30),name:text('name').notNull(),description:text('description').notNull()},owned);
export const routineDays=sqliteTable('routine_days',{ownerId:text('owner_id').notNull(),routineId:text('routine_id').notNull(),day:integer('day').notNull()},t=>[primaryKey({columns:[t.ownerId,t.routineId,t.day]}),foreignKey({columns:[t.ownerId,t.routineId],foreignColumns:[routines.ownerId,routines.id]}).onDelete('cascade')]);
export const routineExercises=sqliteTable('routine_exercises',{...key(),routineId:text('routine_id').notNull(),exerciseId:text('exercise_id').notNull(),position:integer('position').notNull(),sets:integer('sets').notNull(),reps:integer('reps').notNull(),weight:real('weight').notNull(),rest:integer('rest').notNull(),notes:text('notes').notNull(),rpe:real('rpe'),rir:real('rir')},t=>[...owned(t),foreignKey({columns:[t.ownerId,t.routineId],foreignColumns:[routines.ownerId,routines.id]}).onDelete('cascade'),foreignKey({columns:[t.ownerId,t.exerciseId],foreignColumns:[exercises.ownerId,exercises.id]})]);
export const workouts=sqliteTable('workouts',{...key(),cardioMinutes:integer('cardio_minutes').notNull().default(0),cardioCompleted:integer('cardio_completed',{mode:'boolean'}).notNull().default(false),templateId:text('template_id'),name:text('name').notNull(),date:text('date').notNull(),startedAt:integer('started_at').notNull(),finishedAt:integer('finished_at'),status:text('status').notNull(),revision:integer('revision').notNull(),updateToken:text('update_token').notNull()},t=>[...owned(t),index('idx_workouts_owner_date').on(t.ownerId,t.date),uniqueIndex('idx_workouts_active_owner').on(t.ownerId).where(sql`status = 'active'`)]);
export const workoutExercises=sqliteTable('workout_exercises',{...key(),workoutId:text('workout_id').notNull(),exerciseId:text('exercise_id').notNull(),position:integer('position').notNull(),rest:integer('rest').notNull(),notes:text('notes').notNull()},t=>[...owned(t),foreignKey({columns:[t.ownerId,t.workoutId],foreignColumns:[workouts.ownerId,workouts.id]}).onDelete('cascade'),foreignKey({columns:[t.ownerId,t.exerciseId],foreignColumns:[exercises.ownerId,exercises.id]})]);
export const workoutSets=sqliteTable('workout_sets',{...key(),workoutExerciseId:text('workout_exercise_id').notNull(),position:integer('position').notNull(),weight:real('weight').notNull(),reps:integer('reps').notNull(),rpe:real('rpe'),rir:real('rir'),completed:integer('completed',{mode:'boolean'}).notNull()},t=>[...owned(t),foreignKey({columns:[t.ownerId,t.workoutExerciseId],foreignColumns:[workoutExercises.ownerId,workoutExercises.id]}).onDelete('cascade')]);
export const measurements=sqliteTable('measurements',{...key(),date:text('date').notNull(),weight:real('weight'),bodyFat:real('body_fat'),waist:real('waist'),chest:real('chest'),arms:real('arms'),thighs:real('thighs'),hips:real('hips'),notes:text('notes').notNull()},t=>[...owned(t),uniqueIndex('idx_measurements_owner_date').on(t.ownerId,t.date)]);
export const foods=sqliteTable('foods',{...key(),name:text('name').notNull(),brand:text('brand').notNull(),unit:text('unit').notNull(),servingSize:real('serving_size').notNull(),source:text('source').notNull(),confidence:text('confidence').notNull(),...nutrients()},owned);
export const recipes=sqliteTable('recipes',{...key(),name:text('name').notNull(),portions:real('portions').notNull(),notes:text('notes').notNull()},owned);
export const recipeIngredients=sqliteTable('recipe_ingredients',{...key(),recipeId:text('recipe_id').notNull(),foodId:text('food_id').notNull(),quantity:real('quantity').notNull(),position:integer('position').notNull()},t=>[...owned(t),foreignKey({columns:[t.ownerId,t.recipeId],foreignColumns:[recipes.ownerId,recipes.id]}).onDelete('cascade'),foreignKey({columns:[t.ownerId,t.foodId],foreignColumns:[foods.ownerId,foods.id]})]);
export const mealEntries=sqliteTable('meal_entries',{...key(),date:text('date').notNull(),meal:text('meal').notNull(),foodId:text('food_id'),recipeId:text('recipe_id'),name:text('name').notNull(),brand:text('brand').notNull(),quantity:real('quantity').notNull(),unit:text('unit').notNull(),source:text('source').notNull(),confidence:text('confidence').notNull(),...nutrients()},t=>[...owned(t),index('idx_meals_owner_date').on(t.ownerId,t.date)]);
export const nutritionTargets=sqliteTable('nutrition_targets',{weightPaceGuide:text('weight_pace_guide'),homeWidgets:text('home_widgets').notNull().default('nutrition,weight,habits'),theme:text('theme').notNull().default('dark'),quote:text('quote').notNull().default('Small steps, repeated daily, become lasting progress.'),ownerId:text('owner_id').primaryKey(),calories:real('calories').notNull(),protein:real('protein').notNull(),carbs:real('carbs').notNull(),fat:real('fat').notNull(),fiber:real('fiber').notNull(),weight:real('weight'),weeklyWorkouts:integer('weekly_workouts').notNull(),timezone:text('timezone').notNull()});

export const academicTasks=sqliteTable('academic_tasks',{...key(),inProgress:integer('in_progress',{mode:'boolean'}).notNull().default(false),title:text('title').notNull(),subject:text('subject').notNull(),dueDate:text('due_date').notNull(),priority:text('priority').notNull(),completed:integer('completed',{mode:'boolean'}).notNull(),createdAt:integer('created_at').notNull()},t=>[...owned(t),index('idx_academic_tasks_owner_due').on(t.ownerId,t.dueDate)]);
export const studyEvents=sqliteTable('study_events',{...key(),endDate:text('end_date').notNull().default(''),location:text('location').notNull().default(''),reminderMinutes:integer('reminder_minutes'),title:text('title').notNull(),subject:text('subject').notNull(),date:text('date').notNull(),startTime:text('start_time').notNull(),endTime:text('end_time').notNull(),repeat:text('repeat').notNull(),repeatUntil:text('repeat_until').notNull(),kind:text('kind').notNull(),notes:text('notes').notNull(),color:text('color').notNull().default('')},t=>[...owned(t),index('idx_study_events_owner_date').on(t.ownerId,t.date)]);
export const studySessions=sqliteTable('study_sessions',{...key(),date:text('date').notNull(),subject:text('subject').notNull(),topic:text('topic').notNull(),seconds:integer('seconds').notNull(),startedAt:integer('started_at').notNull(),finishedAt:integer('finished_at').notNull(),source:text('source').notNull()},t=>[...owned(t),index('idx_study_sessions_owner_date').on(t.ownerId,t.date)]);

// Additive notification storage; never modifies fitness/study records.
export const reminderPreferences=sqliteTable('reminder_preferences',{ownerId:text('owner_id').primaryKey(),value:text('value').notNull(),updatedAt:integer('updated_at').notNull()});
export const pushSubscriptions=sqliteTable('push_subscriptions',{id:text('id').primaryKey(),ownerId:text('owner_id').notNull(),subscription:text('subscription').notNull(),createdAt:integer('created_at').notNull()},t=>[index('idx_push_owner').on(t.ownerId)]);
export const reminderReceipts=sqliteTable('reminder_receipts',{ownerId:text('owner_id').notNull(),id:text('id').notNull(),read:integer('read').notNull().default(0),dismissed:integer('dismissed').notNull().default(0),snoozedUntil:integer('snoozed_until')},t=>[primaryKey({columns:[t.ownerId,t.id]})]);
export const pushDeliveries=sqliteTable('push_deliveries',{subscriptionId:text('subscription_id').notNull(),reminderId:text('reminder_id').notNull(),status:text('status').notNull(),attempts:integer('attempts').notNull().default(0),leaseUntil:integer('lease_until').notNull().default(0),updatedAt:integer('updated_at').notNull()},t=>[primaryKey({columns:[t.subscriptionId,t.reminderId]})]);
export const reminderHealth=sqliteTable('reminder_health',{id:text('id').primaryKey(),lastRun:integer('last_run').notNull()});

export const financeDocuments=sqliteTable('finance_documents',{ownerId:text('owner_id').primaryKey(),value:text('value').notNull(),revision:integer('revision').notNull().default(0),updatedAt:integer('updated_at').notNull()});
export const courseDocuments=sqliteTable('course_documents',{ownerId:text('owner_id').notNull(),subject:text('subject').notNull(),value:text('value').notNull(),revision:integer('revision').notNull().default(0)},t=>[primaryKey({columns:[t.ownerId,t.subject]})]);

export const cardioSessions = sqliteTable('cardio_sessions', {
  ...key(), date:text('date').notNull(), minutes:real('minutes').notNull(),
  speed:real('speed'), incline:real('incline'), distance:real('distance'), calories:real('calories')
}, owned);

export const customHabits = sqliteTable('custom_habits', {
  ...key(), label:text('label').notNull(), period:text('period').notNull(),
  target:integer('target').notNull(), unit:text('unit').notNull(), startDate:text('start_date').notNull()
}, owned);
export const customHabitLogs = sqliteTable('custom_habit_logs', {
  ...key(), date:text('date').notNull(), habitId:text('habit_id').notNull(), value:integer('value').notNull()
}, t=>[...owned(t),uniqueIndex('idx_custom_habit_day').on(t.ownerId,t.date,t.habitId)]);

export const hydrationEntries=sqliteTable('hydration_entries',{...key(),date:text('date').notNull(),amountMl:integer('amount_ml'),deleted:integer('deleted').notNull().default(0)},t=>[...owned(t),index('idx_hydration_owner_day').on(t.ownerId,t.date,t.deleted),check('hydration_valid_event',sql`typeof(${t.deleted}) = 'integer' AND ${t.deleted} IN (0,1) AND ((${t.amountMl} IS NULL AND ${t.deleted} = 1) OR (typeof(${t.amountMl}) = 'integer' AND ${t.amountMl} BETWEEN 1 AND 5000))`)]);

export const recoverySnapshots=sqliteTable('recovery_snapshots',{
  ...key(),kind:text('kind').notNull(),createdAt:integer('created_at').notNull(),payload:text('payload').notNull()
},owned);
export const recoverySettings=sqliteTable('recovery_settings',{
  ownerId:text('owner_id').primaryKey(),automatic:integer('automatic',{mode:'boolean'}).notNull().default(false)
});

export const projectDocuments=sqliteTable('project_documents',{
  ...key(),value:text('value').notNull(),revision:integer('revision').notNull(),archived:integer('archived').notNull().default(0)
},t=>[...owned(t),index('idx_project_archive').on(t.ownerId,t.archived)]);
export const courseUploads=sqliteTable('course_uploads',{
  ...key(),subject:text('subject').notNull(),objectKey:text('object_key').notNull(),originalName:text('original_name').notNull(),
  contentType:text('content_type').notNull(),sizeBytes:integer('size_bytes').notNull(),sha256:text('sha256').notNull(),
  state:text('state').notNull(),createdAt:integer('created_at').notNull(),revision:integer('revision').notNull()
},t=>[...owned(t),index('idx_course_uploads').on(t.ownerId,t.subject,t.state)]);
