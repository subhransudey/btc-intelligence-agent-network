import { getLatestSignal, getSignalHistory } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const latest = getLatestSignal();
    const history = getSignalHistory(48);
    return Response.json({ latest, history });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
