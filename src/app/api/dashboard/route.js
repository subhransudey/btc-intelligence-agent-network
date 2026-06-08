import { getDashboardSummary } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const summary = getDashboardSummary();
    return Response.json(summary);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
