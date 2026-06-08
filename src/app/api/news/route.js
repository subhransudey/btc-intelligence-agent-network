import { getRecentNews, getTopNewsByImportance } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const top = searchParams.get('top') === 'true';

    const news = top ? getTopNewsByImportance(limit) : getRecentNews(limit);
    return Response.json({ news });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
