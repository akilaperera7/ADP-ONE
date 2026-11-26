import {dayKey, habitProgress, shiftDay, type FitnessState} from './model';
import {eventStartsOnDate, studyStats} from './academics';
import {occurrenceBounds,zonedTimestamp} from './reminders';

export function widgetSummary(data: FitnessState, now: number) {
  const zone = data.targets.timezone;
  const today = dayKey(new Date(now), zone);
  let next = Infinity;
  for (const event of data.studyEvents) {
    let date = event.date < today ? today : event.date;
    for (let day = 0; day < 15; day++, date = shiftDay(date, 1)) {
      if (!eventStartsOnDate(event, date)) continue;
      const start = occurrenceBounds(event, date, zone)?.start;
      if (start !== undefined && start > now) { next = Math.min(next, start); break; }
      if (event.repeat === 'none') break;
    }
  }
  const habits = habitProgress(data.habitLogs, today, data.customHabits);
  const tasks = [...data.todos, ...data.academicTasks].filter(t => !t.completed).length;
  const expiry = Math.min(now + 4 * 3600000, next, zonedTimestamp(shiftDay(today,1),'00:00',zone) ?? Infinity);
  return {
    event: Number.isFinite(next) ? new Intl.DateTimeFormat('en-GB',{timeZone:zone,month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(next)) : 'No upcoming events',
    tasks: String(tasks), habits: `${habits.completed} / ${habits.total}`,
    study: `${Math.round(studyStats(data.studySessions,today).week / 60)} min`,
    expires: String(Math.floor(expiry / 1000))
  };
}
