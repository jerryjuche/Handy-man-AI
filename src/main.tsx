import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { VoiceLabPage } from './features/admin/ui/VoiceLabPage.tsx';
import './index.css';

const isVoiceLab = window.location.pathname === '/dev/voice-lab';

createRoot(document.getElementById('root')!).render(
  isVoiceLab ? <VoiceLabPage /> : <App />
);
