import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { GlobalStyles } from './shared/ui/styles/global-styles';
import { ThemeModeProvider } from './shared/ui/styles/theme-mode';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Elemento #root não encontrado no index.html.');
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeModeProvider>
      <GlobalStyles />
      <App />
    </ThemeModeProvider>
  </StrictMode>,
);
