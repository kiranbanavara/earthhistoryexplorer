import Globe from './components/Globe';
import TimeSlider from './components/TimeSlider';
import HistoryPanel from './components/HistoryPanel';
import useStore from './store';

function App() {
  const selectedLocation = useStore((s) => s.selectedLocation);
  const clearSelection = useStore((s) => s.clearSelection);

  return (
    <div className="app" id="app-root">
      {/* Header */}
      <header className="app-header" id="app-header">
        <div className="header-content">
          <div className="logo">
            <span className="logo-icon">🌍</span>
            <h1>Earth History Explorer</h1>
          </div>
          {selectedLocation && (
            <button className="reset-btn" onClick={clearSelection} id="reset-btn">
              <span>✕</span> Reset
            </button>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="app-main">
        {/* Globe */}
        <Globe />

        {/* History Panel */}
        <HistoryPanel />

        {/* Time Slider */}
        <TimeSlider />
      </main>
    </div>
  );
}

export default App;
