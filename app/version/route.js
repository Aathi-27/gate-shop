// Which revision is this deployment actually running?
// Vercel sets VERCEL_GIT_COMMIT_SHA for every deployment, including previews, so a gate can bind its
// verdict to a commit instead of to whatever happens to be answering.
export const dynamic = 'force-dynamic';

const startedAt = new Date().toISOString();

export function GET() {
  return Response.json({
    build: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || process.env.SOURCE_COMMIT || 'unknown',
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
    started_at: startedAt,
  });
}
