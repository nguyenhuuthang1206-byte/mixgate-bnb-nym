import React from 'react';
import ReactDOM from 'react-dom/client';
import { installLeakGuard, LeakGuardController } from './core/leakGuard';
import App from './App';
import './styles/app.css';

// Install Nym's browser leak guard BEFORE any component or RPC client mounts.
const leakGuard: LeakGuardController = installLeakGuard({ failClosed: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App leakGuard={leakGuard} />
  </React.StrictMode>
);
