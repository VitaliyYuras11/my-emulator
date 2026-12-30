import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { installDemoApi } from './demoApi';
import './styles.css';

if (import.meta.env.MODE === 'demo') {
  installDemoApi();
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
