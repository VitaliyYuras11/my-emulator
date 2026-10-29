import { Navigate, Route, Routes } from 'react-router-dom';
import { SelectionProvider } from './selection';
import { RangeProvider } from './dates';
import { AccountProvider } from './account';
import Layout from './components/Layout';
import ManagerPage from './pages/ManagerPage';
import HistoryPage from './pages/HistoryPage';
import EditorPage from './pages/EditorPage';

export default function App() {
  return (
    <AccountProvider>
    <RangeProvider>
    <SelectionProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/campaigns" replace />} />
          <Route path="/campaigns" element={<ManagerPage level="campaigns" />} />
          <Route path="/adsets" element={<ManagerPage level="adsets" />} />
          <Route path="/ads" element={<ManagerPage level="ads" />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/edit/:level/:id" element={<EditorPage />} />
          <Route path="*" element={<Navigate to="/campaigns" replace />} />
        </Routes>
      </Layout>
    </SelectionProvider>
    </RangeProvider>
    </AccountProvider>
  );
}
