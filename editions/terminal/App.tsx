import { useEffect } from 'react';
import { ContentProvider } from '../../shared/content/ContentProvider';
import { Toaster } from '../../shared/ui/toaster';
import Terminal from './components/Terminal';
import { ThemeProvider } from './theme-provider';
import TemplateSwitcher from '../../shared/ui/TemplateSwitcher';
import './styles/terminal.css';

const App = () => {
  // Set dark theme on load
  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.style.setProperty('color-scheme', 'dark');
  }, []);

  return (
    <ThemeProvider defaultTheme="dark" storageKey="portfolio-theme">
      <ContentProvider>
        <div className="min-h-screen bg-black terminal-container">
          <Terminal />
          <Toaster />
          <TemplateSwitcher />
        </div>
      </ContentProvider>
    </ThemeProvider>
  );
};

export default App;