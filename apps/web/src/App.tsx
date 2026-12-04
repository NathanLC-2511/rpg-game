import { useState } from 'react';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignPrepPage } from './pages/CampaignPrepPage';
import { LiveSessionPage } from './pages/LiveSessionPage';

type ViewState =
  | { view: 'campaigns' }
  | { view: 'prep'; campaignId: string }
  | { view: 'live'; sessionId: string; campaignId: string };

export function App() {
  const [nav, setNav] = useState<ViewState>({ view: 'campaigns' });

  if (nav.view === 'live') {
    return (
      <LiveSessionPage
        sessionId={nav.sessionId}
        campaignId={nav.campaignId}
        onExitSession={() => setNav({ view: 'prep', campaignId: nav.campaignId })}
      />
    );
  }

  if (nav.view === 'prep') {
    return (
      <CampaignPrepPage
        campaignId={nav.campaignId}
        onBack={() => setNav({ view: 'campaigns' })}
        onEnterLiveSession={(sessionId, campaignId) => setNav({ view: 'live', sessionId, campaignId })}
      />
    );
  }

  return <CampaignsPage onOpenCampaign={(campaignId) => setNav({ view: 'prep', campaignId })} />;
}
