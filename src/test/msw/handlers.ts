import { http, HttpResponse } from 'msw';

const SUPABASE_BASE = 'https://uzpcizqamedncddsluqo.supabase.co';

export const handlers = [
  // Streamers lookup by user_id
  http.get(`${SUPABASE_BASE}/rest/v1/streamers`, ({ request }) => {
    const url = new URL(request.url);
    const uid = url.searchParams.get('user_id');
    // Supabase formats filters like user_id=eq.<uuid>
    if (uid && /eq\./.test(uid)) {
      return HttpResponse.json([{ id: 's1' }], { status: 200 });
    }
    return HttpResponse.json([], { status: 200 });
  }),

  // Rewards listing filtered by streamer_id
  http.get(`${SUPABASE_BASE}/rest/v1/rewards`, ({ request }) => {
    const url = new URL(request.url);
    const sid = url.searchParams.get('streamer_id');
    if (sid && /eq\.s1/.test(sid)) {
      // Return a small list
      return HttpResponse.json([
        { id: 'r1', title: 'Shoutout', description: 'Get a shoutout', cost_points: 100, webhook_url: null, is_active: true, streamer_id: 's1', created_at: new Date().toISOString() },
      ], { status: 200, headers: { 'content-range': '0-0/1' } });
    }
    return HttpResponse.json([], { status: 200, headers: { 'content-range': '0-0/0' } });
  }),
];
