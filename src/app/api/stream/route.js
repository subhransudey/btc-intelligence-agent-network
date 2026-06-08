import { getDashboardSummary } from '@/lib/database/queries.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const encoder = new TextEncoder();
    let closed = false;

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (data) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
          } catch (e) {
            closed = true;
          }
        };

        // Send initial data
        try {
          const summary = getDashboardSummary();
          sendEvent({ type: 'init', data: summary, timestamp: new Date().toISOString() });
        } catch (e) {
          sendEvent({ type: 'error', message: 'Failed to load initial data' });
        }

        // Poll every 5 seconds
        const interval = setInterval(() => {
          if (closed) {
            clearInterval(interval);
            return;
          }
          try {
            const summary = getDashboardSummary();
            sendEvent({ type: 'update', data: summary, timestamp: new Date().toISOString() });
          } catch (e) {
            // DB might be busy, skip this tick
          }
        }, 5000);

        // Cleanup on close
        const cleanup = () => {
          closed = true;
          clearInterval(interval);
        };

        // Auto-close after 5 minutes to prevent stale connections
        setTimeout(() => {
          cleanup();
          try { controller.close(); } catch (e) {}
        }, 300000);
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
