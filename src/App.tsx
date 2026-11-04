import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { SelectionProvider } from './selection';
import { RangeProvider } from './dates';
import { AccountProvider, useAccount } from './account';
import Layout from './components/Layout';
import ManagerPage from './pages/ManagerPage';
import HistoryPage from './pages/HistoryPage';
import EditorPage from './pages/EditorPage';
import CreativeLibraryPage from './pages/CreativeLibraryPage';
import { editorPath } from './editorRoutes';

function LegacyEditorRedirect() {
  const { level, id = '' } = useParams();
  const { account } = useAccount();
  if (level !== 'campaigns' && level !== 'adsets' && level !== 'ads') return <Navigate to="/campaigns" replace />;
  return <Navigate to={editorPath(level, id, account.accountId)} replace />;
}

function PageLoading() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setShow(false), 1600);
    return () => window.clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <div className="page-loading-box"><b>Loading...</b><span className="page-spinner" /></div>
    </div>
  );
}

export default function App() {
  return (
    <AccountProvider>
    <RangeProvider>
    <SelectionProvider>
      <PageLoading />
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/campaigns" replace />} />
          <Route path="/campaigns" element={<ManagerPage level="campaigns" />} />
          <Route path="/adsets" element={<ManagerPage level="adsets" />} />
          <Route path="/ads" element={<ManagerPage level="ads" />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/creative-library" element={<CreativeLibraryPage />} />
          <Route path="/manage/campaigns/edit/:mode?" element={<EditorPage />} />
          <Route path="/manage/adsets/edit/:mode?" element={<EditorPage />} />
          <Route path="/manage/ads/edit/:mode?" element={<EditorPage />} />
          <Route path="/edit/:level/:id" element={<LegacyEditorRedirect />} />
          <Route path="*" element={<Navigate to="/campaigns" replace />} />
        </Routes>
      </Layout>
    </SelectionProvider>
    </RangeProvider>
    </AccountProvider>
  );
}
