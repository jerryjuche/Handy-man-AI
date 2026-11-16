import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const VoiceLabPage = lazy(() =>
  import('./features/admin/ui/VoiceLabPage.tsx').then((m) => ({ default: m.VoiceLabPage }))
);

const isVoiceLab = window.location.pathname === '/dev/voice-lab';

createRoot(document.getElementById('root')!).render(
  isVoiceLab ? (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F1E7]" />}>
      <VoiceLabPage />
    </Suspense>
  ) : (
    <App />
  )
);
