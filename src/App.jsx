const { useState, useEffect, useMemo, useRef, Component } = React;
const { Film, Tv, Search, Settings, Calendar } = window.LucideIcons;

class ErrorBoundary extends Component {
    constructor(props) { super(props); this.state = { hasError: false, errorMsg: '' }; }
    static getDerivedStateFromError(error) { return { hasError: true, errorMsg: error.message }; }
    render() {
        if (this.state.hasError) return <div className="flex h-screen items-center justify-center p-8 text-center text-red-500 font-mono bg-black">UI Crash: {this.state.errorMsg}</div>;
        return this.props.children;
    }
}

const THEMES = [
    { id: 'indigo', name: 'Default', color: '#4f46e5', hover: '#4338ca', light: 'rgba(79,70,229,0.2)' },
    { id: 'netflix', name: 'Netflix', color: '#e50914', hover: '#b81d24', light: 'rgba(229,9,20,0.2)' },
    { id: 'hulu', name: 'Hulu', color: '#1ce783', hover: '#15b868', light: 'rgba(28,231,131,0.2)' },
    { id: 'max', name: 'Max', color: '#9d00ff', hover: '#7a00c7', light: 'rgba(157,0,255,0.2)' },
];

const App = () => {
    const { AppContext, MoviesView, TvView, SearchView, ProfileView, SeeAllView, DetailsModal, PlayerOverlay, ScheduleView, DEFAULT_SERVERS } = window.UIP;

    const [tmdbKey, setTmdbKey] = useState(() => { try { return localStorage.getItem('vaTmdbKey') || '15d2ea6d0dc1d476efbca3eba2b9bbfb'; } catch(e) { return '15d2ea6d0dc1d476efbca3eba2b9bbfb'; } });
    const [selectedServerId, setSelectedServerId] = useState(() => { try { return localStorage.getItem('vaServer') || 'vidsrc2'; } catch(e) { return 'vidsrc2'; } });
    const [dbLanguage, setDbLanguage] = useState(() => { try { return localStorage.getItem('vaLanguage') || 'en-US'; } catch(e) { return 'en-US'; } });
    const [servers, setServers] = useState(() => { try { const saved = localStorage.getItem('vaServers'); const parsed = saved ? JSON.parse(saved) : null; return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SERVERS; } catch(e) { return DEFAULT_SERVERS; } });
    const [appTheme, setAppTheme] = useState(() => { try { const t = JSON.parse(localStorage.getItem('vaTheme')); return t && t.color && t.hover && t.light ? t : THEMES[0]; } catch(e) { return THEMES[0]; } });
    
    const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem('vaFavorites')) || []; } catch(e) { return []; } });
    const [historyList, setHistoryList] = useState(() => { try { return JSON.parse(localStorage.getItem('vaHistory')) || []; } catch(e) { return []; } });
    const [watchedEpisodes, setWatchedEpisodes] = useState(() => { try { return JSON.parse(localStorage.getItem('vaWatched')) || {}; } catch(e) { return {}; } });
    const [customLists, setCustomLists] = useState(() => { try { return JSON.parse(localStorage.getItem('vaCustomLists')) || []; } catch(e) { return []; } });
    const [hideAdult, setHideAdult] = useState(() => { try { const saved = localStorage.getItem('vaHideAdult'); return saved !== null ? JSON.parse(saved) : true; } catch(e) { return true; } });

    const [activeTab, setActiveTab] = useState('movies'); 
    const [seeAllConfig, setSeeAllConfig] = useState(null); 
    const [selectedMedia, setSelectedMedia] = useState(null); 
    const [activePlayerMedia, setActivePlayerMedia] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [upcomingEpisodes, setUpcomingEpisodes] = useState([]); // TV Time tracker state
    const [loadingNotifications, setLoadingNotifications] = useState(false);

    const persist = (key, value) => { try { localStorage.setItem(key, value); } catch(e) {} };
    const showCacheRef = useRef(new Map());

    useEffect(() => {
        document.documentElement.style.setProperty('--theme-color', appTheme.color);
        document.documentElement.style.setProperty('--theme-hover', appTheme.hover);
        document.documentElement.style.setProperty('--theme-light', appTheme.light);
        persist('vaTheme', JSON.stringify(appTheme));
    }, [appTheme]);

    useEffect(() => persist('vaFavorites', JSON.stringify(favorites)), [favorites]);
    useEffect(() => persist('vaHistory', JSON.stringify(historyList)), [historyList]);
    useEffect(() => persist('vaWatched', JSON.stringify(watchedEpisodes)), [watchedEpisodes]);
    useEffect(() => persist('vaCustomLists', JSON.stringify(customLists)), [customLists]);
    useEffect(() => persist('vaHideAdult', JSON.stringify(hideAdult)), [hideAdult]);
    useEffect(() => persist('vaServer', selectedServerId), [selectedServerId]);
    useEffect(() => persist('vaTmdbKey', tmdbKey), [tmdbKey]);
    useEffect(() => persist('vaLanguage', dbLanguage), [dbLanguage]);
    useEffect(() => persist('vaServers', JSON.stringify(servers)), [servers]);

    // TV Time Engine: Fetches both Recent (Notifications) and Future (Schedule) episodes
    useEffect(() => {
        let cancelled = false;
        const fetchShowUpdates = async () => {
            setLoadingNotifications(true);
            try {
                const tvShows = new Map();
                favorites.forEach(item => { if (item.Type === 'tv' || item.Type === 'series') tvShows.set(item.id, item); });
                customLists.forEach(list => list.items.forEach(item => { if (item.Type === 'tv' || item.Type === 'series') tvShows.set(item.id, item); }));
                historyList.forEach(item => { if (item.Type === 'tv' || item.Type === 'series') tvShows.set(item.id, item); });

                if (tvShows.size === 0) {
                    setNotifications([]); setUpcomingEpisodes([]); setLoadingNotifications(false); return;
                }

                const cache = showCacheRef.current;
                const missingIds = [...tvShows.keys()].filter(id => !cache.has(`${dbLanguage}|${id}`));
                const fetched = await Promise.all(missingIds.map(id =>
                    fetch(`https://api.themoviedb.org/3/tv/${id}?api_key=${tmdbKey}&language=${dbLanguage}`).then(res => res.ok ? res.json() : null).catch(() => null)
                ));
                fetched.forEach((show, i) => { if (show) cache.set(`${dbLanguage}|${missingIds[i]}`, show); });
                if (cancelled) return;
                const details = [...tvShows.keys()].map(id => cache.get(`${dbLanguage}|${id}`) || null);
                
                const newEpsList = [];
                const upcomingList = [];
                const sixtyDaysAgo = new Date(); sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
                const today = new Date();

                details.forEach(show => {
                    if (!show) return;
                    const showData = { ...tvShows.get(show.id), Title: show.name, backdrop: show.backdrop_path ? `https://image.tmdb.org/t/p/w780${show.backdrop_path}` : null, Poster: show.poster_path ? `https://image.tmdb.org/t/p/w500${show.poster_path}` : null };
                    
                    // Recent Episodes
                    if (show.last_episode_to_air && show.last_episode_to_air.air_date) {
                        const airDate = new Date(show.last_episode_to_air.air_date);
                        if (airDate >= sixtyDaysAgo && airDate <= today) {
                            const isWatched = watchedEpisodes[show.id]?.[show.last_episode_to_air.season_number]?.includes(show.last_episode_to_air.episode_number);
                            if (!isWatched) newEpsList.push({ ...showData, newEpInfo: show.last_episode_to_air });
                        }
                    }
                    
                    // Future Episodes (Schedule)
                    if (show.next_episode_to_air && show.next_episode_to_air.air_date) {
                        upcomingList.push({ ...showData, nextEpInfo: show.next_episode_to_air });
                    }
                });

                newEpsList.sort((a, b) => new Date(b.newEpInfo.air_date) - new Date(a.newEpInfo.air_date));
                upcomingList.sort((a, b) => new Date(a.nextEpInfo.air_date) - new Date(b.nextEpInfo.air_date));
                
                setNotifications(newEpsList);
                setUpcomingEpisodes(upcomingList);
            } catch (e) { }
            if (!cancelled) setLoadingNotifications(false);
        };
        fetchShowUpdates();
        return () => { cancelled = true; };
    }, [favorites, customLists, historyList, watchedEpisodes, tmdbKey, dbLanguage]);

    const openDetails = (media) => setSelectedMedia(media);
    const closeDetails = () => setSelectedMedia(null);
    
    const markEpisodeWatched = (tmdbId, seasonNum, epNum, isWatched = true) => {
        setWatchedEpisodes(prev => {
            const next = { ...prev };
            if (!next[tmdbId]) next[tmdbId] = {};
            next[tmdbId] = { ...next[tmdbId] };
            if (!next[tmdbId][seasonNum]) next[tmdbId][seasonNum] = [];
            next[tmdbId][seasonNum] = [...next[tmdbId][seasonNum]];
            if (isWatched && !next[tmdbId][seasonNum].includes(epNum)) next[tmdbId][seasonNum].push(epNum);
            else if (!isWatched) next[tmdbId][seasonNum] = next[tmdbId][seasonNum].filter(e => e !== epNum);
            return next;
        });
    };

    const launchPlayer = (item, season = null, episode = null, epTitle = null, fullDetails = null) => {
        const type = item.media_type || item.Type || (item.name ? 'tv' : 'movie');
        setActivePlayerMedia({ tmdbId: item.id, imdbId: item.imdbID || item.external_ids?.imdb_id || fullDetails?.external_ids?.imdb_id, type: type === 'series' ? 'tv' : type, season, episode, title: item.title || item.name || item.Title });
        if ((type === 'tv' || type === 'series') && season != null && episode != null) markEpisodeWatched(item.id, season, episode, true);

        const histId = `${item.id}-${season || '0'}-${episode || '0'}`;
        const newRecord = {
            historyId: histId, id: item.id, imdbID: item.imdbID || item.external_ids?.imdb_id || fullDetails?.external_ids?.imdb_id, Title: item.title || item.name || item.Title, Type: type,
            Poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : item.Poster, backdrop: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : item.backdrop,
            season, episode, epTitle, timestamp: Date.now(), 
            runtime: fullDetails?.runtime || (fullDetails?.episode_run_time?.[0]) || item.runtime || (type === 'movie' ? 120 : 45), 
            genres: fullDetails?.genres?.map(g => g.id) || item.genre_ids || item.genres || [], progress: 10 
        };
        setHistoryList(prev => [newRecord, ...prev.filter(h => h.historyId !== histId)].slice(0, 500));
        closeDetails();
    };

    const handleNextEpisode = () => {
        if (!activePlayerMedia || activePlayerMedia.type !== 'tv') return;
        const nextEpNum = parseInt(activePlayerMedia.episode) + 1;
        markEpisodeWatched(activePlayerMedia.tmdbId, activePlayerMedia.season, nextEpNum, true);
        setActivePlayerMedia(prev => ({ ...prev, episode: nextEpNum }));
        const histId = `${activePlayerMedia.tmdbId}-${activePlayerMedia.season}-${nextEpNum}`;
        setHistoryList(prev => {
            const parentShow = prev.find(h => h.id === activePlayerMedia.tmdbId);
            if(parentShow) return [{...parentShow, historyId: histId, episode: nextEpNum, timestamp: Date.now(), progress: 10}, ...prev.filter(h => h.historyId !== histId)].slice(0,500);
            return prev;
        });
    };

    const toggleFavorite = (item) => setFavorites(prev => prev.some(f => f.id === item.id) ? prev.filter(f => f.id !== item.id) : [{id: item.id, Title: item.title || item.name, Type: item.media_type || (item.name ? 'tv' : 'movie'), Poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : item.Poster, backdrop: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : item.backdrop}, ...prev]);
    const toggleItemInList = (listId, item) => setCustomLists(prev => prev.map(list => { if (list.id !== listId) return list; const exists = list.items.some(i => i.id === item.id); return { ...list, items: exists ? list.items.filter(i => i.id !== item.id) : [...list.items, { id: item.id, Title: item.title || item.name || item.Title, Type: item.media_type || (item.name ? 'tv' : 'movie'), Poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : item.Poster, backdrop: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : item.backdrop }] }; }));

    const contextValue = {
        tmdbKey, setTmdbKey, dbLanguage, setDbLanguage, hideAdult, setHideAdult, selectedServerId, setSelectedServerId, servers, setServers, appTheme, setAppTheme, THEMES,
        favorites, setFavorites, historyList, setHistoryList, watchedEpisodes, setWatchedEpisodes, customLists, setCustomLists,
        activeTab, setActiveTab, seeAllConfig, setSeeAllConfig, selectedMedia, setSelectedMedia, activePlayerMedia, setActivePlayerMedia,
        openDetails, closeDetails, launchPlayer, handleNextEpisode, toggleFavorite, toggleItemInList, markEpisodeWatched, notifications, upcomingEpisodes, loadingNotifications, isRTL: false
    };

    return (
        <ErrorBoundary>
            <AppContext.Provider value={contextValue}>
                <div className="relative w-full h-full min-h-screen pb-20 bg-[#0f0f0f] overflow-x-hidden">
                    {seeAllConfig ? <SeeAllView config={seeAllConfig} onBack={() => setSeeAllConfig(null)} /> : (
                        <>
                            {activeTab === 'movies' && <MoviesView />}
                            {activeTab === 'tv' && <TvView />}
                            {activeTab === 'search' && <SearchView />}
                            {activeTab === 'schedule' && <ScheduleView />}
                            {activeTab === 'settings' && <ProfileView />}
                        </>
                    )}

                    <div className="fixed bottom-0 left-0 right-0 bg-[#0f0f0f]/95 backdrop-blur-md border-t border-white/10 px-4 sm:px-6 py-3 z-40 pb-[max(env(safe-area-inset-bottom),12px)]">
                        <div className="max-w-md mx-auto flex justify-between items-center">
                            {[
                                { id: 'movies', icon: Film, label: 'Movies' },
                                { id: 'tv', icon: Tv, label: 'TV Shows' },
                                { id: 'search', icon: Search, label: 'Search' },
                                { id: 'schedule', icon: Calendar, label: 'Schedule' },
                                { id: 'settings', icon: Settings, label: 'Settings' }
                            ].map(tab => {
                                const Icon = tab.icon;
                                const isActive = activeTab === tab.id;
                                return (
                                    <button key={tab.id} aria-current={isActive ? 'page' : undefined} onClick={() => {setActiveTab(tab.id); setSeeAllConfig(null); window.scrollTo(0,0);}} className={`flex flex-col items-center gap-1 focus:outline-none focus:scale-110 transition-all ${isActive ? 'text-theme' : 'text-gray-400 hover:text-gray-300'}`}>
                                        <Icon size={22} className={isActive ? 'stroke-theme' : ''} />
                                        <span className="text-[10px] font-medium">{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {selectedMedia && <DetailsModal media={selectedMedia} onClose={closeDetails} />}
                    {activePlayerMedia && <PlayerOverlay />}
                </div>
            </AppContext.Provider>
        </ErrorBoundary>
    );
};

window.UIP.App = App;
