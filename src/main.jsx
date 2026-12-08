import React from 'react';import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';
import 'leaflet/dist/leaflet.css';import './index.css';import {Provider} from './store.jsx';import App from './App.jsx';
createRoot(document.getElementById('root')).render(<BrowserRouter><Provider><App/></Provider></BrowserRouter>);
