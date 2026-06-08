import { getLatestReport, getReportHistory } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');

    const latest = getLatestReport(type || null);
    const history = getReportHistory(10);
    return Response.json({ latest, history });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
