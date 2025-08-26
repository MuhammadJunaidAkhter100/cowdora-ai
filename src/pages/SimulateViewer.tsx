import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { ViewerPanel } from "@/components/viewer/ViewerPanel";
import { supabase } from "@/integrations/supabase/client";

const SimulateViewerPage: React.FC = () => {
  const [streamerId, setStreamerId] = useState<string | null>(null);

  // Resolve streamer_id from URL (?streamer=<uuid>) or from current user's streamer record
  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const sid = params.get('streamer');
        if (sid) {
          setStreamerId(sid);
          return;
        }
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes?.user?.id;
        if (!uid) return;
        const { data: s } = await supabase.from('streamers').select('id').eq('user_id', uid).maybeSingle();
        if (s?.id) setStreamerId(s.id as string);
      } catch (_) {}
    })();
  }, []);

  // Viewer heartbeat: awards +1 point per minute while this page is open
  useEffect(() => {
    if (!streamerId) return;
    const tick = async () => {
      try {
        await supabase.functions.invoke('viewer-heartbeat', { body: { streamer_id: streamerId } });
      } catch (_) {}
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [streamerId]);

  return (
    <>
      <Helmet>
        <title>Simulate Viewer | Crowdora</title>
        <meta name="description" content="Preview the viewer extension panel and simulate interactions." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/simulate-viewer` : '/simulate-viewer'} />
      </Helmet>
      <section>
        <h1 className="text-2xl font-semibold mb-4">Simulate Viewer</h1>
        <div className="flex border rounded-md">
          <ViewerPanel />
        </div>
      </section>
    </>
  );
};

export default SimulateViewerPage;
