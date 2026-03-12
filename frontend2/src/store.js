import { create } from 'zustand';

const useStore = create((set, get) => ({
    // Selected location on globe
    selectedLocation: null, // { lat, lon }

    // Selected year from time slider
    selectedYear: 2000,

    // Historical data from API
    historyData: null,

    // Loading state
    isLoading: false,

    // Error state
    error: null,

    // Globe rotation state
    isRotating: true,

    // Actions
    setSelectedLocation: (location) => set({ selectedLocation: location }),

    setSelectedYear: (year) => set({ selectedYear: year }),

    setIsRotating: (rotating) => set({ isRotating: rotating }),

    clearSelection: () => set({
        selectedLocation: null,
        historyData: null,
        error: null,
        isRotating: true,
    }),

    // Fetch history from backend
    fetchHistory: async () => {
        const { selectedLocation, selectedYear } = get();
        if (!selectedLocation) return;

        set({ isLoading: true, error: null });

        try {
            const response = await fetch('http://localhost:8000/history', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    lat: selectedLocation.lat,
                    lon: selectedLocation.lon,
                    year: selectedYear,
                }),
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const data = await response.json();
            set({ historyData: data, isLoading: false });
        } catch (err) {
            set({
                error: err.message || 'Failed to fetch history',
                isLoading: false,
                historyData: null,
            });
        }
    },
}));

export default useStore;
