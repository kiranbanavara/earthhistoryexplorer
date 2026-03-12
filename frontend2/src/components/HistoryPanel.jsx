import { useEffect } from 'react';
import useStore from '../store';

const SECTION_ICONS = {
    geology: '🪨',
    culture: '🏛️',
    kingdom: '👑',
    religion: '🕊️',
    events: '⚡',
};

const SECTION_LABELS = {
    geology: 'Geology',
    culture: 'People & Culture',
    kingdom: 'Kingdom / Political',
    religion: 'Religion',
    events: 'Major Events',
};

function SectionCard({ sectionKey, content }) {
    if (!content || (Array.isArray(content) && content.length === 0)) return null;

    const icon = SECTION_ICONS[sectionKey] || '📜';
    const label = SECTION_LABELS[sectionKey] || sectionKey;

    return (
        <div className="section-card" id={`section-${sectionKey}`}>
            <div className="section-header">
                <span className="section-icon">{icon}</span>
                <h4>{label}</h4>
            </div>
            <div className="section-content">
                {Array.isArray(content) ? (
                    <ul>
                        {content.map((event, i) => (
                            <li key={i}>{event}</li>
                        ))}
                    </ul>
                ) : (
                    <p>{content}</p>
                )}
            </div>
        </div>
    );
}

export default function HistoryPanel() {
    const historyData = useStore((s) => s.historyData);
    const isLoading = useStore((s) => s.isLoading);
    const error = useStore((s) => s.error);
    const selectedLocation = useStore((s) => s.selectedLocation);
    const selectedYear = useStore((s) => s.selectedYear);
    const fetchHistory = useStore((s) => s.fetchHistory);

    // Fetch when location or year changes
    useEffect(() => {
        if (selectedLocation) {
            fetchHistory();
        }
    }, [selectedLocation, selectedYear]);

    if (!selectedLocation) {
        return (
            <div className="history-panel empty" id="history-panel">
                <div className="empty-state">
                    <div className="empty-icon">🌍</div>
                    <h3>Select a Location</h3>
                    <p>Click anywhere on the globe to explore its history through time</p>
                </div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="history-panel loading" id="history-panel">
                <div className="loading-state">
                    <div className="spinner" />
                    <p>Exploring history...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="history-panel error" id="history-panel">
                <div className="error-state">
                    <div className="error-icon">⚠️</div>
                    <h3>Connection Error</h3>
                    <p>{error}</p>
                    <p className="error-hint">
                        Make sure the backend server is running on port 8000
                    </p>
                </div>
            </div>
        );
    }

    if (!historyData) return null;

    const { summary } = historyData;

    return (
        <div className="history-panel populated" id="history-panel">
            <div className="panel-header">
                <div className="location-badge">
                    <span className="badge-icon">📍</span>
                    <span>{historyData.location}</span>
                </div>
            </div>

            <div className="sections-grid">
                <SectionCard sectionKey="geology" content={summary.geology} />
                <SectionCard sectionKey="culture" content={summary.culture} />
                <SectionCard sectionKey="kingdom" content={summary.kingdom} />
                <SectionCard sectionKey="religion" content={summary.religion} />
                <SectionCard sectionKey="events" content={summary.events} />
            </div>
        </div>
    );
}
