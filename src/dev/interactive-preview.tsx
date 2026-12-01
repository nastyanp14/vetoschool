import { createRoot } from 'react-dom/client';
import '../index.css';
if (import.meta.env.DEV) {
  void import('./InteractivePreview').then(({ default: InteractivePreview }) => {
    createRoot(document.getElementById('root')!).render(<InteractivePreview />);
  });
}
