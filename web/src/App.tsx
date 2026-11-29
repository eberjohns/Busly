import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AddBusPage } from './features/add/AddBusPage';
import { DonePage } from './features/done/DonePage';
import { HomePage } from './features/home/HomePage';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { TeamPage } from './features/team/TeamPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/add" element={<AddBusPage />} />
        <Route path="/edit/:estimateId" element={<AddBusPage />} />
        <Route path="/done" element={<DonePage />} />
        <Route path="/team" element={<TeamPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
