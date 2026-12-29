import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main>
      <h1>Loja Pix</h1>
      <p>Loja de produtos digitais.</p>
    </main>
  </StrictMode>,
);
