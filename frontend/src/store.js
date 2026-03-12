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

        // Abort previous request if it's still running
        if (get().currentAbortController) {
            get().currentAbortController.abort('New request started');
        }

        const controller = new AbortController();
        set({ isLoading: true, error: null, currentAbortController: controller });

        // Backup timeout to prevent hanging forever if backend is stuck
        const timeoutId = setTimeout(() => {
            if (get().currentAbortController === controller) {
                controller.abort('Timeout reached');
            }
        }, 60000);

        try {
            const response = await fetch('http://127.0.0.1:8000/history', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    lat: selectedLocation.lat,
                    lon: selectedLocation.lon,
                    year: selectedYear,
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }

            const data = await response.json();
            
            // Only update state if this is still the active request
            if (get().currentAbortController === controller) {
                set({ historyData: data, isLoading: false, currentAbortController: null });
            }
        } catch (err) {
            clearTimeout(timeoutId);
            
            // Ignore abort errors caused by new requests
            if (err.name === 'AbortError') return;

            if (get().currentAbortController === controller) {
                set({
                    error: err.message || 'Failed to fetch history',
                    isLoading: false,
                    historyData: null,
                    currentAbortController: null
                });
            }
        }
    },
}));

export default useStore;
