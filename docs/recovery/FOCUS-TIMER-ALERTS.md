# Optional iPhone focus timer alerts

The timer runs locally and restores from its recorded timestamps whether or not alerts are configured. Lock-screen delivery is a separate, optional feature. It requires the user to open ADP One from their iPhone Home Screen and enable Web Push for that account and device.

## Staging rollout (do not run without an authorized release)

1. Use the existing revision-stamped private staging build. Supply `--focus-alerts` as the third argument to `scripts/prepare-r2-free-staging.mjs <full sha> application` to include the SQLite Durable Object class and binding. Omit the option for a build without the feature. After the class has been migrated, keep its migration lineage and binding in future staging uploads; disable the `FOCUS_ALERTS_ENABLED` variable instead of deleting the class for rollback.
2. Keep the existing Adp One Web Push VAPID pair, private reminder secret, and protected staging access. No additional key, scheduled trigger, D1 table, R2 bucket, or new public endpoint is needed. The internal delivery path returns 404 at the public staging ingress.
3. On the iPhone, opt in in Settings → Notifications. First verify one manual test, then start a short focus timer and lock the phone. Also test pause, resume, reset, and tapping the message back into Academics. Never sign a live user up for alerts without their opt-in.

## Behavior

- Transition requests are authenticated with the expected account, verify ownership of the exact subscribed endpoint, and accept a revision (epoch milliseconds) on every action. One alarm may be armed per owner and device. An older revision cannot reschedule a canceled or completed alert.
- The alarm checks device ownership, expiration and opt-in again at delivery. Turning notifications off or moving the endpoint to another account prevents a not-yet-dispatched alert. The message is generic; do not put subject or topic in the payload. This requested timer signal is independent of ordinary reminders and their scheduler; iPhone Focus controls still apply.
- The alert requires a network connection when the timer transition is submitted and a reachable iPhone at delivery. It is not a guaranteed exact-time alarm. Delayed jobs beyond two minutes are dropped, ambiguous sends are not retried, and a pause at the same moment as dispatch cannot recall a message already submitted. Start/resume on a device with no permission or offline still runs the local timer.
- Local tests: `node --test tests/focus-timer-alarm.test.mjs`, `pnpm run build`, prepare the revision-stamped artifact with the staging generator and `--focus-alerts`, then run `node scripts/qa/focus-timer-alarm-fixture.mjs`. The latter uses a disposable, isolated Worker database and a fake push provider, not a physical iPhone.
