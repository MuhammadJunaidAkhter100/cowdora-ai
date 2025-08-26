import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

export type WidgetLayout = {
  sentimentChart: boolean;
  sentimentTrends: boolean;
  viewerRetention: boolean;
  cohorts: boolean;
  viewerJourney: boolean;
};

interface Props {
  value: WidgetLayout;
  onChange: (v: WidgetLayout) => void;
}

const WidgetsManager: React.FC<Props> = ({ value, onChange }) => {
  const [saving, setSaving] = useState(false);

  const toggle = (key: keyof WidgetLayout) => {
    const next = { ...value, [key]: !value[key] };
    onChange(next);
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u?.user?.id;
      if (!uid) return;
      await supabase.from('dashboard_widgets').upsert({ user_id: uid, layout: value }, { onConflict: 'user_id' });
    } finally { setSaving(false); }
  };

  return (
    <Card className="card-gaming border-2 border-border/50">
      <CardHeader>
        <CardTitle className="text-sm">Customize Dashboard Widgets</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {(
          [
            ['sentimentChart','Real-time Sentiment'],
            ['sentimentTrends','Sentiment Trends'],
            ['viewerRetention','Viewer Retention'],
            ['cohorts','Cohorts Weekly'],
            ['viewerJourney','Viewer Journey'],
          ] as [keyof WidgetLayout, string][]
        ).map(([k,label]) => (
          <div key={k} className="flex items-center justify-between p-2 rounded-lg border border-border/50">
            <Label htmlFor={k} className="text-sm">{label}</Label>
            <Switch id={k} checked={value[k]} onCheckedChange={() => toggle(k)} />
          </div>
        ))}
        <div className="col-span-full flex justify-end">
          <Button onClick={save} disabled={saving} variant="secondary">{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default WidgetsManager;
