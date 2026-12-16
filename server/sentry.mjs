import * as Sentry from '@sentry/node';

// No SENTRY_DSN, no init: every Sentry call below becomes a no-op and nothing is sent.
if (process.env.SENTRY_DSN) Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.VERCEL_ENV || 'development',
  sendDefaultPii: false,
  tracesSampleRate: 0.1,
  enableLogs: true,
  integrations: [Sentry.consoleLoggingIntegration({levels:['warn','error']})],
});

// Report a fixed-vocabulary failure (never the raw error: it can hold provider messages),
// then flush before the serverless function freezes.
export async function report(step) {
  if (!process.env.SENTRY_DSN) return;
  Sentry.captureException(new Error('Analysis failure: '+step));
  await Sentry.flush(2000);
}
