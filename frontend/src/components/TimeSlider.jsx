import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import useStore from '../store';

// 4 Time Periods as requested
const PERIODS = [
    { id: 'geo', name: 'Geological (4.5B - 10K BCE)', start: -4500000000, end: -10000, color: '#8b5e3c' },
    { id: 'ancient', name: 'Ancient & Medieval (10K BCE - 1500 CE)', start: -10000, end: 1500, color: '#c4a35a' },
    { id: 'early_mod', name: 'Early Modern (1500 CE - 1900 CE)', start: 1500, end: 1900, color: '#5a7fa5' },
    { id: 'modern', name: 'Modern (1900 CE - Present)', start: 1900, end: 2025, color: '#4ecdc4' },
];

function formatYear(year) {
    if (year <= -1000000000) {
        return `${(Math.abs(year) / 1e9).toFixed(1)}B years ago`;
    } else if (year <= -1000000) {
        return `${(Math.abs(year) / 1e6).toFixed(1)}M years ago`;
    } else if (year <= -10000) {
        return `${(Math.abs(year) / 1e3).toFixed(0)}K years ago`;
    } else if (year < 0) {
        return `${Math.abs(year)} BCE`;
    } else {
        return `${year} CE`;
    }
}

export default function TimeSlider() {
    const selectedYear = useStore((s) => s.selectedYear);
    const setSelectedYear = useStore((s) => s.setSelectedYear);
    const selectedLocation = useStore((s) => s.selectedLocation);
    const fetchHistory = useStore((s) => s.fetchHistory);
    const sliderRef = useRef(null);

    // Determine initial active period based on store year, fallback to geo
    const initialPeriod = PERIODS.find(p => selectedYear >= p.start && selectedYear < p.end) || PERIODS[0];
    const [activePeriodId, setActivePeriodId] = useState(initialPeriod.id);

    const activePeriod = useMemo(() => PERIODS.find(p => p.id === activePeriodId), [activePeriodId]);

    // Handle period selection
    const handlePeriodChange = (periodId) => {
        setActivePeriodId(periodId);
        const period = PERIODS.find(p => p.id === periodId);
        // Reset slider to the start of the new period
        setSelectedYear(period.start);
    };

    // Linear mapping for specific period slider
    const handleChange = useCallback((e) => {
        const percent = parseFloat(e.target.value) / 1000;
        let year;
        
        if (activePeriod.id === 'geo') {
            // Logarithmic scale for geological (massive range)
            const logMin = Math.log10(Math.abs(activePeriod.start)); // 4.5B
            const logMax = Math.log10(Math.abs(activePeriod.end));    // 10K
            const logVal = logMin - percent * (logMin - logMax);
            year = -Math.round(Math.pow(10, logVal));
        } else {
            // Linear scale for other periods
            year = Math.round(activePeriod.start + percent * (activePeriod.end - activePeriod.start));
        }
        setSelectedYear(year);
    }, [activePeriod, setSelectedYear]);

    const handleMouseUp = useCallback(() => {
        if (selectedLocation) {
            fetchHistory();
        }
    }, [selectedLocation, fetchHistory]);

    // Calculate slider value (0-1000) from current year within active period
    const sliderValue = useMemo(() => {
        if (selectedYear < activePeriod.start || selectedYear > activePeriod.end) {
            return 0; // Out of bounds of current view
        }
        if (activePeriod.id === 'geo') {
            const logMin = Math.log10(Math.abs(activePeriod.start));
            const logMax = Math.log10(Math.abs(activePeriod.end));
            const logVal = Math.log10(Math.abs(selectedYear));
            return ((logMin - logVal) / (logMin - logMax)) * 1000;
        } else {
            return ((selectedYear - activePeriod.start) / (activePeriod.end - activePeriod.start)) * 1000;
        }
    }, [selectedYear, activePeriod]);

    const fillPercent = sliderValue / 10;

    return (
        <div className="time-slider-container" id="time-slider">
            <div className="time-slider-header">
                <div className="time-slider-icon">⏱</div>
                <h3>Time Explorer</h3>
                <div className="current-year" style={{ color: activePeriod.color }}>
                    {formatYear(selectedYear)}
                </div>
            </div>

            {/* Radio Buttons for Periods */}
            <div className="period-selector">
                {PERIODS.map(period => (
                    <label 
                        key={period.id} 
                        className={`period-radio ${activePeriodId === period.id ? 'active' : ''}`}
                        style={{ '--radio-color': period.color }}
                    >
                        <input
                            type="radio"
                            name="timePeriod"
                            value={period.id}
                            checked={activePeriodId === period.id}
                            onChange={() => handlePeriodChange(period.id)}
                        />
                        <span>{period.name}</span>
                    </label>
                ))}
            </div>

            <div className="slider-wrapper">
                <input
                    ref={sliderRef}
                    type="range"
                    min="0"
                    max="1000"
                    step="1"
                    value={sliderValue || 0}
                    onChange={handleChange}
                    onMouseUp={handleMouseUp}
                    onTouchEnd={handleMouseUp}
                    className="time-slider"
                    id="time-slider-input"
                    style={{
                        '--fill-percent': `${fillPercent}%`,
                        '--era-color': activePeriod.color,
                        marginTop: '1rem'
                    }}
                />
            </div>
            
            <div className="era-labels" style={{justifyContent: 'space-between', marginTop: '0.5rem', opacity: 0.6}}>
                <span>{formatYear(activePeriod.start)}</span>
                <span>{formatYear(activePeriod.end)}</span>
            </div>
        </div>
    );
}
