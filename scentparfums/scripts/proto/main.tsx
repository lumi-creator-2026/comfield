// Point d'entrée du prototype autonome : l'expérience complète, rendue côté client.
import { createRoot } from 'react-dom/client';
import Experience from '@/components/Experience';

createRoot(document.getElementById('scent-root')!).render(<Experience />);
