
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/services/supabase/supabase.js';

const DAILY_POEMS_KEY = 'daily-poems-by-date';
const SOURCE_NAME = 'straatpoezie_nl';

/** Today's date in the Netherlands (YYYY-MM-DD), so the poems change at Dutch midnight. */
const getDutchDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date());

/** Returns the poems cached for the given date, or null when there are none. */
const readCachedPoems = (date) => {
    try {
        const cached = JSON.parse(sessionStorage.getItem(DAILY_POEMS_KEY));
        return cached?.date === date ? cached.poems : null;
    } catch {
        return null;
    }
};

const fetchRandomPoems = () => supabase.rpc('get_random_poems_by_source', { source_name: SOURCE_NAME });

/** The three poems the database picks for this date: the same for every visitor. */
const fetchPoemsOfTheDay = async (date) => {
    const result = await supabase.rpc('get_daily_poems', { source_name: SOURCE_NAME, dag: date });
    if (!result.error && result.data?.length) return result;

    console.error('Gedichten van de dag niet beschikbaar, willekeurige gedichten opgehaald:', result.error);
    return fetchRandomPoems();
};

/**
 * Hook to manage fetching and re-fetching daily street poems.
 * The first load shows the fixed poems of the day; a manual refetch shows random ones.
 * Caches the poems in sessionStorage to maintain consistency during a session.
 */
export const useDailyPoems = () => {
    const [dailyPoems, setDailyPoems] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchDailyStreetPoems = useCallback(async ({ random = false } = {}) => {
        setIsLoading(true);
        try {
            const today = getDutchDate();

            // Check for poems cached today first, unless random poems are requested
            const cachedPoems = random ? null : readCachedPoems(today);
            if (cachedPoems) {
                setDailyPoems(cachedPoems);
                return;
            }

            const { data, error } = random ? await fetchRandomPoems() : await fetchPoemsOfTheDay(today);

            if (error) {
                console.error('Fout bij het ophalen van de straatgedichten:', error);
                return;
            }

            // Transform data to include lines and preserve original content
            const transformedData = data.map(poem => {
                let lines = [];
                if (poem.content) {
                    lines = poem.content.split(/<br\s*\/?>/i).map(line => line.trim());
                }
                return {
                    ...poem,
                    lines: lines,
                    originalContent: poem.content
                };
            });

            // Cache the new poems in sessionStorage
            sessionStorage.setItem(DAILY_POEMS_KEY, JSON.stringify({ date: today, poems: transformedData }));
            setDailyPoems(transformedData);
        } catch (err) {
            console.error('Onverwachte fout bij ophalen gedichten:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Initial fetch on mount
    useEffect(() => {
        fetchDailyStreetPoems();
    }, [fetchDailyStreetPoems]);

    // Function to manually replace the poems with random ones
    const refetchDailyPoems = useCallback(
        () => fetchDailyStreetPoems({ random: true }),
        [fetchDailyStreetPoems]
    );

    return { dailyPoems, isLoading, refetchDailyPoems };
};
