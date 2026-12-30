import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { S1AuthProvider } from './auth/S1AuthContext';
import { S1AuthGate } from './auth/S1AuthGate';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <S1AuthProvider>
      <S1AuthGate
        variant="fullPage"
        sectionTitle="北臺公開情報與登陸天候戰情系統"
        showWeatherLink
      >
        <App />
      </S1AuthGate>
    </S1AuthProvider>
  </React.StrictMode>
);
