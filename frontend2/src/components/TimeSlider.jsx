import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import useStore from '../store';

// Era definitions with ranges and colors
const ERAS = [
    { name: 'Geological', start: -4500000000, end: -10000, color: '#8b5e3c' },
    { name: 'Ancient', start: -10000, end: 500, color: '#c4a35a' },
    { name: 'Medieval', start: 500, end: 1500, color: '#6b8e6b' },
    { name: 'Early Modern', start: 1500, end: 1800, color: '#5a7fa5' },
    { name: 'Industrial', start: 1800, end: 1945, color: '#7a6a9a' },
    { name: 'Modern', start: 1945, end: 2025, color: '#4ecdc4' },
];

// Logarithmic transform to handle the massive time range
function yearToSlider(year) {
    // Map from [-4.5B, 2025] to [0, 1000] using logarithmic scale
    const minYear = -4500000000;
    const maxYear = 2025;

    if (year >= 0) {
        // Linear for CE years (last 10% of slider)
        return 900 + (year / maxYear) * 100;
    } else if (year >= -10000) {
        // Linear-ish for ancient (800-900)
        return 800 + ((year + 10000) / 10000) * 100;
    } else {
        // Logarithmic for geological time (0-800)
        const logMin = Math.log10(Math.abs(minYear));
        const logMax = Math.log10(10000); // transition point
        const logVal = Math.log10(Math.abs(year));
        return ((logMin - logVal) / (logMin - logMax)) * 800;
    }
}

function sliderToYear(value) {
    const minYear = -4500000000;
    const maxYear = 2025;

    if (value >= 900) {
        // CE years
        return Math.round(((value - 900) / 100) * maxYear);
    } else if (value >= 800) {
        // Ancient BCE
        return Math.round(((value - 800) / 100) * 10000 - 10000);
    } else {
        // Geological
        const logMin = Math.log10(Math.abs(minYear));
        const logMax = Math.log10(10000);
        const logVal = logMin - (value / 800) * (logMin - logMax);
        return -Math.round(Math.pow(10, logVal));
    }
}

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

function getEraForYear(year) {
    for (const era of ERAS) {
        if (year >= era.start && year < era.end) {
            return era;
        }
    }
    return ERAS[ERAS.length - 1];
}

export default function TimeSlider() {
    const selectedYear = useStore((s) => s.selectedYear);
    const setSelectedYear = useStore((s) => s.setSelectedYear);
    const selectedLocation = useStore((s) => s.selectedLocation);
    const fetchHistory = useStore((s) => s.fetchHistory);
    const sliderRef = useRef(null);

    const sliderValue = useMemo(() => yearToSlider(selectedYear), [selectedYear]);
    const currentEra = useMemo(() => getEraForYear(selectedYear), [selectedYear]);
    const fillPercent = sliderValue / 10;

    const handleChange = useCallback((e) => {
        const val = parseFloat(e.target.value);
        const year = sliderToYear(val);
        setSelectedYear(year);
    }, [setSelectedYear]);

    const handleMouseUp = useCallback(() => {
        if (selectedLocation) {
            fetchHistory();
        }
    }, [selectedLocation, fetchHistory]);

    // Era marker positions for the track
    const eraMarkers = useMemo(() => {
        return ERAS.map(era => ({
            ...era,
            leftPercent: yearToSlider(era.start) / 10,
            widthPercent: (yearToSlider(era.end) - yearToSlider(era.start)) / 10,
        }));
    }, []);

    return (
        <div className="time-slider-container" id="time-slider">
            <div className="time-slider-header">
                <div className="time-slider-icon">⏱</div>
                <h3>Time Explorer</h3>
                <div className="current-year" style={{ color: currentEra.color }}>
                    {formatYear(selectedYear)}
                </div>
            </div>

            <div className="slider-wrapper">
                {/* Era segments background */}
                <div className="era-track">
                    {eraMarkers.map(era => (
                        <div
                            key={era.name}
                            className="era-segment"
                            style={{
                                left: `${era.leftPercent}%`,
                                width: `${era.widthPercent}%`,
                                backgroundColor: era.color,
                                opacity: era.name === currentEra.name ? 0.6 : 0.2,
                            }}
                        />
                    ))}
                </div>

                <input
                    ref={sliderRef}
                    type="range"
                    min="0"
                    max="1000"
                    step="1"
                    value={sliderValue}
                    onChange={handleChange}
                    onMouseUp={handleMouseUp}
                    onTouchEnd={handleMouseUp}
                    className="time-slider"
                    id="time-slider-input"
                    style={{
                        '--fill-percent': `${fillPercent}%`,
                        '--era-color': currentEra.color,
                    }}
                />
            </div>

            {/* Era labels */}
            <div className="era-labels">
                {ERAS.map(era => (
                    <div
                        key={era.name}
                        className={`era-label ${era.name === currentEra.name ? 'active' : ''}`}
                        style={{
                            left: `${era.leftPercent + era.widthPercent / 2}%`,
                            color: era.name === currentEra.name ? era.color : undefined,
                        }}
                    >
                        {era.name}
                    </div>
                ))}
            </div>
        </div>
    );
}
