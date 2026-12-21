import * as Sentry from '@sentry/node';

// No SENTRY_DSN, no init: every Sentry call below becomes a no-op and nothing is sent.
if (process.env.SENTRY_DSN) Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.VERCEL_ENV || 'development',
  // v11 collects by default: turn off everything that could carry a clip, cookie or address.
  dataCollection: {userInfo:false, cookies:false, httpHeaders:false, httpBodies:[], urlQueryParams:false,
    genAI:{inputs:false,outputs:false}, stackFrameVariables:false},
  tracesSampleRate: 0.1,
  enableLogs: true,
  integrations: [Sentry.consoleLoggingIntegration({levels:['warn','error']})],
});

// Report a fixed-vocabulary failure (never the raw error: it can hold provider messages),
// then flush before the serverless function freezes.
export async function report(step) {
  if (!process.env.SENTRY_DSN) return;
  // Every report is raised here, so the stack trace is always the same. Group by step
  // instead, or an expired key and a bad clip would land in one issue.
  Sentry.captureException(new Error('Analysis failure: '+step),
    {fingerprint:['analysis-failure',step], tags:{'analysis.step':step}});
  await Sentry.flush(2000);
}
