// Must be first: installs the browser stand-in for the Electron bridge
// (no-op inside Electron, where the real preload bridge already exists).
import './web-bridge.js';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
