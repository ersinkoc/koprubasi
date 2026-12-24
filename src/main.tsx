import { createRoot } from 'react-dom/client';
import '@fontsource-variable/overpass/wght.css';
import './styles.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);
