const { useState, useEffect, useContext, useMemo } = React;
const { Search, X, PlayCircle, Heart, Plus, Trash2, Share2, Clock, PieChart, BarChart2, History, Play, Bell, Server, User, Filter, Settings, Check, Calendar, CalendarDays } = window.LucideIcons;

const MoviesView = () => {
    const { AppContext, HeroBanner, ContinueWatchingRow, MediaRow, ROW_CONFIGS } = window.UIP;
    const { setSeeAllConfig } = useContext(AppContext);
    return (
        <div className="pb-24 animate-in fade-in duration-500 relative">
            <HeroBanner type="movie" />
            <div className="relative z-10">
                <ContinueWatchingRow filterType="movie" />
                {ROW_CONFIGS.movies.map(row => <MediaRow key={row.title} title={row.title} url={row.url} onSeeAll={setSeeAllConfig} />)}
            </div>
        </div>
    );
};

const TvView = () => {
    const { AppContext, HeroBanner, ContinueWatchingRow, NewEpisodesRow, MediaRow, ROW_CONFIGS } = window.UIP;
    const { setSeeAllConfig } = useContext(AppContext);
    return (
        <div className="pb-24 animate-in fade-in duration-500 relative">
            <HeroBanner type="tv" />
            <div className="relative z-10">
                <NewEpisodesRow />
                <ContinueWatchingRow filterType="tv" />
                {ROW_CONFIGS.tv.map(row => <MediaRow key={row.title} title={row.title} url={row.url} onSeeAll={setSeeAllConfig} />)}
            </div>
        </div>
    );
};

const SearchView = () => {
    const { AppContext } = window.UIP;
    const { tmdbKey, dbLanguage, hideAdult, openDetails } = useContext(AppContext);
    const [searchQuery, setSearchQuery] = useState('');
    const [results, setResults] = useState([]);
    
    useEffect(() => {
        if (!searchQuery.trim()) { setResults([]); return; }
        let cancelled = false;
        const handler = setTimeout(() => {
            fetch(`https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&language=${dbLanguage}&query=${encodeURIComponent(searchQuery)}&include_adult=${!hideAdult}`)
                .then(res => res.json()).then(data => { if (!cancelled) setResults((data.results || []).filter(i => i.media_type !== 'person' && (i.backdrop_path || i.poster_path) && (hideAdult ? !i.adult : true))); })
                .catch(() => { if (!cancelled) setResults([]); });
        }, 500);
        return () => { cancelled = true; clearTimeout(handler); };
    }, [searchQuery, tmdbKey, dbLanguage, hideAdult]);

    return (
        <div className="pt-12 pb-24 px-4 max-w-2xl mx-auto min-h-screen animate-in fade-in">
            <div className="bg-[#2b2b2b] flex items-center px-4 py-3 rounded-md mb-6 sticky top-4 z-20 shadow-xl border border-neutral-800 focus-within:border-theme">
                <Search size={20} className="text-gray-400 mr-3" />
                <input type="text" aria-label="Search movies and shows" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search..." className="bg-transparent text-white w-full outline-none placeholder:text-gray-400" />
            </div>
            <div className="space-y-4">
                {results.map(item => (
                    <div key={`${item.media_type}-${item.id}`} tabIndex={0} onClick={() => openDetails(item)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(item); } }} className="flex items-center gap-4 cursor-pointer group hover:bg-[#1e1e1e] p-2 rounded-lg transition-colors border border-transparent hover:border-neutral-800">
                        <img src={`https://image.tmdb.org/t/p/w300${item.backdrop_path || item.poster_path}`} className="w-32 aspect-video object-cover rounded bg-neutral-800" alt="" loading="lazy" />
                        <span className="font-bold text-sm sm:text-base flex-grow line-clamp-2">{item.title || item.name}</span>
                        <PlayCircle size={28} className="text-theme group-hover:scale-110 transition-transform" />
                    </div>
                ))}
            </div>
        </div>
    );
};

// --- TV TIME SCHEDULE VIEW ---
const ScheduleView = () => {
    const { AppContext, LoadingSpinner } = window.UIP;
    const { upcomingEpisodes, loadingNotifications, openDetails } = useContext(AppContext);

    return (
        <div className="pt-12 pb-24 px-4 max-w-3xl mx-auto min-h-screen animate-in fade-in">
            <h1 className="text-2xl font-extrabold mb-2 flex items-center gap-2 text-white"><CalendarDays size={28} className="text-theme"/> Upcoming Schedule</h1>
            <p className="text-sm text-gray-400 mb-8">Keep track of when your favorite shows return.</p>

            {loadingNotifications ? <LoadingSpinner /> : upcomingEpisodes.length === 0 ? (
                <div className="text-center py-12 text-gray-400 bg-[#181818] rounded-xl border border-gray-800 shadow-md">
                    <Calendar size={32} className="mx-auto mb-3 opacity-20" />
                    <p>No upcoming episodes found for your shows.</p>
                </div>
            ) : (
                <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-neutral-800 before:to-transparent">
                    {upcomingEpisodes.map(ep => {
                        const airDate = new Date(ep.nextEpInfo.air_date);
                        const daysUntil = Math.max(0, Math.ceil((airDate - new Date()) / (1000 * 60 * 60 * 24)));
                        const isToday = daysUntil === 0;

                        return (
                            <div key={ep.id} tabIndex={0} onClick={() => openDetails(ep)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(ep); } }} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active cursor-pointer">
                                {/* Timeline Dot */}
                                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-[#0f0f0f] ${isToday ? 'bg-theme shadow-[0_0_15px_var(--theme-color)]' : 'bg-neutral-800'} text-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 transition-transform group-hover:scale-110`}>
                                    {isToday ? <Play size={16} className="fill-white"/> : <Calendar size={16}/>}
                                </div>
                                
                                {/* Card Content */}
                                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl bg-[#181818] border border-gray-800 shadow-lg group-hover:border-theme/50 transition-colors">
                                    <div className="flex gap-4">
                                        <div className="w-16 aspect-[2/3] flex-shrink-0 bg-neutral-900 rounded overflow-hidden shadow-inner">
                                            {ep.Poster && <img src={ep.Poster} className="w-full h-full object-cover" alt="" loading="lazy"/>}
                                        </div>
                                        <div className="flex flex-col justify-center min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${isToday ? 'bg-theme text-white' : 'bg-neutral-800 text-gray-300'}`}>
                                                    {isToday ? 'Airs Today' : `In ${daysUntil} Days`}
                                                </span>
                                            </div>
                                            <h3 className="font-bold text-base text-white line-clamp-1">{ep.Title}</h3>
                                            <p className="text-xs font-medium text-theme">S{ep.nextEpInfo.season_number} E{ep.nextEpInfo.episode_number}</p>
                                            <p className="text-[10px] text-gray-400 mt-1 font-mono">{airDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const ProfileView = () => {
    const { AppContext, GENRE_MAP, DEFAULT_SERVERS, isSafeEmbedUrl } = window.UIP;
    const { 
        historyList, setHistoryList, customLists, setCustomLists, favorites, openDetails, 
        hideAdult, setHideAdult, selectedServerId, setSelectedServerId,
        servers, setServers, appTheme, setAppTheme, THEMES,
        tmdbKey, setTmdbKey, setWatchedEpisodes, notifications, loadingNotifications, launchPlayer
    } = useContext(AppContext);

    const [activeProfileTab, setActiveProfileTab] = useState('watchlist');
    const [newListMode, setNewListMode] = useState(false);
    const [newListName, setNewListName] = useState('');
    const [showNotif, setShowNotif] = useState(false);
    const [customServerName, setCustomServerName] = useState('');
    const [customServerUrl, setCustomServerUrl] = useState('');

    const stats = useMemo(() => {
        let totalMinutes = 0; let typeCount = { tv: 0, movie: 0 }; let genres = {};
        historyList.forEach(item => {
            totalMinutes += item.runtime || (item.Type === 'movie' ? 120 : 45);
            const bucket = item.Type === 'series' ? 'tv' : item.Type;
            typeCount[bucket] = (typeCount[bucket] || 0) + 1;
            if (item.genres) item.genres.forEach(g => { genres[g] = (genres[g] || 0) + 1; });
        });
        const topGenres = Object.entries(genres).sort((a,b) => b[1] - a[1]).slice(0, 3).map(g => GENRE_MAP[g[0]] || "Unknown");
        return { totalHours: Math.floor(totalMinutes / 60), totalDays: (Math.floor(totalMinutes / 60) / 24).toFixed(1), typeCount, topGenres };
    }, [historyList, GENRE_MAP]);

    const handleShareList = (list) => {
        const text = `Check out my list "${list.name}" on Universal Index Player:\n\n` + list.items.map((i, idx) => `${idx + 1}. ${i.Title} (${i.Type})`).join('\n');
        try {
            const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); const copied = document.execCommand('copy'); ta.remove();
            if (!copied) throw new Error('Copy failed');
            alert("List copied to clipboard! Share it with friends.");
        } catch(e) { alert("Could not copy list to clipboard."); }
    };

    const createCustomList = (name) => {
        if (!name.trim()) return;
        setCustomLists(prev => [...prev, { id: Date.now().toString(), name, items: [] }]);
    };

    const handleAddServer = () => {
        if (!customServerName.trim() || !customServerUrl.trim()) return;
        let finalTemplate = customServerUrl.trim();
        if (!finalTemplate.includes('{tmdb}') && !finalTemplate.includes('{imdb}')) {
            const domain = finalTemplate.replace(/^(https?:\/\/)/, '').replace(/\/$/, '');
            finalTemplate = `https://${domain}/embed/{type}/{tmdb}/{s}/{e}`;
        }
        const probeUrl = finalTemplate.replace(/\{type\}|\{tmdb\}|\{imdb\}|\{s\}|\{e\}/g, '1');
        if (!isSafeEmbedUrl(probeUrl)) { alert('Server URL must be an http(s) web address. Example template: https://example.com/embed/{type}/{tmdb}/{s}/{e}'); return; }
        setServers(prev => [...prev, { id: 'server_' + Date.now(), name: customServerName, urlTemplate: finalTemplate }]);
        setCustomServerName(''); setCustomServerUrl('');
    };

    const handleRemoveServer = (id) => {
        if (servers.length <= 1) return;
        const remaining = servers.filter(s => s.id !== id);
        setServers(remaining);
        if (selectedServerId === id) setSelectedServerId(remaining[0].id);
    };

    const handleResetServers = () => {
        setServers(DEFAULT_SERVERS);
        if (!DEFAULT_SERVERS.some(s => s.id === selectedServerId)) setSelectedServerId(DEFAULT_SERVERS[0].id);
    };

    return (
        <div className="pt-10 pb-24 max-w-4xl mx-auto min-h-screen animate-in fade-in">
            <div className="px-6 flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-theme flex items-center justify-center shadow-lg"><User size={32} className="text-white"/></div>
                    <div><h1 className="text-2xl font-bold">Settings</h1><p className="text-sm text-gray-400">{historyList.length} items watched</p></div>
                </div>
                <div className="flex gap-2">
                    <div className="relative">
                        <button onClick={() => setShowNotif(!showNotif)} aria-label="Notifications" aria-expanded={showNotif} className="p-2 bg-[#1e1e1e] rounded-full hover:bg-neutral-800 text-amber-400 relative border border-neutral-800 transition-colors">
                            <Bell size={20} />
                            {notifications.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>}
                        </button>
                        {showNotif && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)}></div>
                                <div className="absolute top-full right-0 mt-2 w-72 bg-[#1e1e1e] border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                                    <div className="p-3 border-b border-gray-700 font-bold text-white flex justify-between items-center">
                                        Notifications
                                        <span className="text-[10px] bg-red-500 px-2 py-0.5 rounded-full">{notifications.length} New</span>
                                    </div>
                                    <div className="max-h-80 overflow-y-auto hide-scrollbar">
                                        {loadingNotifications ? (
                                            <div className="p-4 text-center text-gray-400 text-xs">Loading...</div>
                                        ) : notifications.length === 0 ? (
                                            <div className="p-4 text-center text-gray-400 text-xs">No new episodes</div>
                                        ) : (
                                            notifications.map(n => (
                                                <div key={n.id} tabIndex={0} onClick={() => { openDetails(n); setShowNotif(false); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(n); setShowNotif(false); } }} className="p-3 border-b border-gray-800/50 hover:bg-neutral-800 cursor-pointer flex gap-3 text-left transition-colors">
                                                    <img src={n.Poster} className="w-10 h-14 object-cover rounded shadow" alt="" loading="lazy" />
                                                    <div className="flex flex-col justify-center min-w-0">
                                                        <div className="text-sm font-bold text-white line-clamp-1">{n.Title}</div>
                                                        <div className="text-xs text-red-400 font-medium">S{n.newEpInfo.season_number} E{n.newEpInfo.episode_number}</div>
                                                        <div className="text-[10px] text-gray-400">{new Date(n.newEpInfo.air_date).toLocaleDateString()}</div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                    <button onClick={() => setActiveProfileTab('settings')} aria-label="Settings" className={`p-2 rounded-full transition-colors ${activeProfileTab === 'settings' ? 'bg-theme text-white border border-transparent' : 'bg-[#1e1e1e] hover:bg-neutral-800 text-gray-400 border border-neutral-800'}`}><Settings size={20}/></button>
                </div>
            </div>

            <div className="px-6 flex gap-4 mb-8 border-b border-gray-800 pb-2 overflow-x-auto hide-scrollbar">
                <button onClick={() => setActiveProfileTab('watchlist')} aria-pressed={activeProfileTab === 'watchlist'} className={`pb-2 font-bold whitespace-nowrap outline-none focus-visible:text-white transition-colors ${activeProfileTab === 'watchlist' ? 'text-white border-b-2 border-theme' : 'text-gray-400 hover:text-gray-300'}`}>Watchlist</button>
                <button onClick={() => setActiveProfileTab('lists')} aria-pressed={activeProfileTab === 'lists'} className={`pb-2 font-bold whitespace-nowrap outline-none focus-visible:text-white transition-colors ${activeProfileTab === 'lists' ? 'text-white border-b-2 border-theme' : 'text-gray-400 hover:text-gray-300'}`}>Lists</button>
                <button onClick={() => setActiveProfileTab('history')} aria-pressed={activeProfileTab === 'history'} className={`pb-2 font-bold whitespace-nowrap outline-none focus-visible:text-white transition-colors ${activeProfileTab === 'history' ? 'text-white border-b-2 border-theme' : 'text-gray-400 hover:text-gray-300'}`}>History</button>
                <button onClick={() => setActiveProfileTab('stats')} aria-pressed={activeProfileTab === 'stats'} className={`pb-2 font-bold whitespace-nowrap outline-none focus-visible:text-white transition-colors ${activeProfileTab === 'stats' ? 'text-white border-b-2 border-theme' : 'text-gray-400 hover:text-gray-300'}`}>Stats</button>
            </div>

            <div className="px-6">
                {activeProfileTab === 'watchlist' && (
                    <div className="animate-in fade-in">
                        {favorites.length === 0 ? (
                            <div className="text-center py-12 text-gray-400 bg-[#181818] rounded-xl border border-gray-800"><Heart size={32} className="mx-auto mb-3 opacity-20" /><p>Your watchlist is empty.</p></div>
                        ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
                                {favorites.map(item => (
                                    <div key={item.id} tabIndex={0} onClick={() => openDetails(item)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(item); } }} className="cursor-pointer transition-transform hover:scale-105 focus:scale-105 outline-none">
                                        <img src={item.Poster} className="w-full aspect-[2/3] object-cover rounded-md shadow-lg" alt={item.Title || ''} loading="lazy" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeProfileTab === 'lists' && (
                    <div className="animate-in fade-in space-y-6">
                        {newListMode ? (
                            <div className="bg-[#181818] p-4 rounded-xl border border-gray-800 flex gap-3">
                                <input type="text" autoFocus aria-label="List name" value={newListName} onChange={e => setNewListName(e.target.value)} placeholder="List Name (e.g. Anime)" className="bg-neutral-800 px-4 py-2 rounded outline-none flex-grow border border-transparent focus:border-theme placeholder:text-gray-400" />
                                <button onClick={() => { createCustomList(newListName); setNewListMode(false); setNewListName(''); }} className="bg-theme px-4 py-2 rounded font-bold">Create</button>
                                <button onClick={() => setNewListMode(false)} className="bg-neutral-700 px-4 py-2 rounded">Cancel</button>
                            </div>
                        ) : (
                            <button onClick={() => setNewListMode(true)} className="w-full py-4 border-2 border-dashed border-gray-700 rounded-xl text-gray-400 hover:text-white hover:border-theme flex justify-center items-center gap-2 transition-colors font-bold"><Plus size={20}/> Create New List</button>
                        )}

                        {customLists.map(list => (
                            <div key={list.id} className="bg-[#181818] rounded-xl border border-gray-800 overflow-hidden shadow-lg">
                                <div className="p-4 bg-neutral-900 border-b border-gray-800 flex justify-between items-center">
                                    <h3 className="font-bold text-lg">{list.name} <span className="text-gray-400 text-sm font-normal">({list.items.length})</span></h3>
                                    <div className="flex gap-2">
                                        <button onClick={() => handleShareList(list)} className="p-2 bg-neutral-800 hover:bg-neutral-700 rounded text-theme" title="Copy to share"><Share2 size={16}/></button>
                                        <button onClick={() => setCustomLists(prev => prev.filter(l => l.id !== list.id))} className="p-2 bg-neutral-800 hover:bg-red-900/40 rounded text-red-400" title="Delete List"><Trash2 size={16}/></button>
                                    </div>
                                </div>
                                <div className="p-4 flex overflow-x-auto gap-3 hide-scrollbar">
                                    {list.items.length === 0 ? <p className="text-sm text-gray-400 py-4">No items yet. Add them from a movie's details page.</p> : 
                                        list.items.map(item => (
                                            <img key={item.id} tabIndex={0} onClick={() => openDetails(item)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(item); } }} src={item.Poster} className="w-24 aspect-[2/3] object-cover rounded cursor-pointer hover:opacity-80 transition-opacity shadow-md" alt={item.Title || ''} loading="lazy" />
                                        ))
                                    }
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {activeProfileTab === 'history' && (
                    <div className="animate-in fade-in">
                        {historyList.length === 0 ? (
                            <div className="text-center py-12 text-gray-400 bg-[#181818] rounded-xl border border-gray-800"><History size={32} className="mx-auto mb-3 opacity-20" /><p>History is empty.</p></div>
                        ) : (
                            <div className="space-y-3">
                                {historyList.map(h => (
                                    <div key={h.historyId} className="flex items-center p-3 bg-[#181818] border border-gray-800 rounded-xl">
                                        <img src={h.Poster} className="w-12 h-16 object-cover rounded shadow mr-4" alt="" loading="lazy" />
                                        <div className="flex flex-col flex-grow">
                                            <span className="font-bold text-sm">{h.Title}</span>
                                            <span className="text-xs text-theme font-medium">{(h.Type === 'tv' || h.Type === 'series') ? `S${h.season} E${h.episode}` : 'Movie'}</span>
                                            <span className="text-[10px] text-gray-400 mt-1">{new Date(h.timestamp).toLocaleDateString()}</span>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => launchPlayer(h, h.season, h.episode, h.epTitle)} aria-label={`Play ${h.Title}`} className="p-2 bg-theme-light text-theme hover:bg-theme hover:text-white transition-colors rounded"><Play size={16}/></button>
                                            <button onClick={() => setHistoryList(prev => prev.filter(item => item.historyId !== h.historyId))} aria-label={`Remove ${h.Title} from history`} className="p-2 bg-neutral-800 hover:bg-red-900/40 rounded text-red-400 transition-colors"><Trash2 size={16}/></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeProfileTab === 'stats' && (
                    <div className="animate-in fade-in space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-[#181818] p-5 rounded-xl border border-gray-800 shadow-md">
                                <Clock size={24} className="text-theme mb-2"/>
                                <p className="text-sm text-gray-400 font-medium">Total Watch Time</p>
                                <h2 className="text-3xl font-extrabold mt-1">{stats.totalHours} <span className="text-lg font-medium text-gray-400">hrs</span></h2>
                                <p className="text-xs text-gray-400 mt-1 font-mono">Approx. {stats.totalDays} days</p>
                            </div>
                            <div className="bg-[#181818] p-5 rounded-xl border border-gray-800 shadow-md">
                                <PieChart size={24} className="text-theme mb-2"/>
                                <p className="text-sm text-gray-400 font-medium">Media Preference</p>
                                <div className="flex justify-between items-end mt-2">
                                    <div><span className="text-xl font-bold text-white">{stats.typeCount.movie}</span> <span className="text-[10px] text-gray-400 uppercase">Movies</span></div>
                                    <div><span className="text-xl font-bold text-white">{stats.typeCount.tv}</span> <span className="text-[10px] text-gray-400 uppercase">Shows</span></div>
                                </div>
                            </div>
                        </div>
                        <div className="bg-[#181818] p-5 rounded-xl border border-gray-800">
                            <h3 className="font-bold text-gray-300 mb-4 flex items-center gap-2"><BarChart2 size={18} className="text-theme"/> Top Genres</h3>
                            {stats.topGenres.length === 0 ? <p className="text-sm text-gray-400">Watch more content to see stats.</p> : (
                                <div className="space-y-3">
                                    {stats.topGenres.map((g, i) => (
                                        <div key={i} className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded bg-neutral-800 flex items-center justify-center font-bold text-gray-400">#{i+1}</div>
                                            <div className="flex-grow bg-neutral-800 h-2 rounded-full overflow-hidden"><div className="bg-theme h-full" style={{width: `${100 - (i*20)}%`}}></div></div>
                                            <div className="w-24 text-right text-sm font-bold text-gray-300">{g}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeProfileTab === 'settings' && (
                    <div className="animate-in fade-in space-y-6">
                        <div className="bg-[#181818] p-4 rounded-xl border border-gray-800 shadow-sm">
                            <h2 className="text-base font-bold text-white mb-4">App Theme</h2>
                            <div className="grid grid-cols-2 gap-3">
                                {THEMES.map(t => (
                                    <button key={t.id} onClick={() => setAppTheme(t)} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${appTheme.id === t.id ? 'border-theme bg-theme-light' : 'border-neutral-700 bg-[#2b2b2b] hover:bg-neutral-700'}`}>
                                        <div className="w-5 h-5 rounded-full shadow-inner" style={{ backgroundColor: t.color }}></div>
                                        <span className="text-sm font-bold text-white">{t.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="bg-[#181818] p-4 rounded-xl border border-gray-800 shadow-sm">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-base font-bold text-white flex items-center gap-2"><Server size={18} className="text-theme"/> Default Server</h2>
                                <button onClick={handleResetServers} className="text-xs text-theme hover:opacity-80 font-bold transition-opacity">Reset to Default</button>
                            </div>
                            {servers.length > 0 && (
                                <div className="space-y-2 mb-6">
                                    <p className="text-xs text-gray-400 mb-2">Tap a server below to set it as your default for all playback.</p>
                                    {servers.map(server => {
                                        const isSelected = selectedServerId === server.id;
                                        return (
                                        <div key={server.id} tabIndex={0} onClick={() => setSelectedServerId(server.id)} onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedServerId(server.id); } }} className={`flex justify-between items-center p-3 rounded-lg cursor-pointer transition-colors border ${isSelected ? 'bg-theme-light border-theme' : 'bg-[#2b2b2b] border-transparent hover:bg-neutral-700'}`}>
                                            <div className="flex flex-col overflow-hidden mr-2">
                                                <span className={`text-sm font-bold truncate ${isSelected ? 'text-theme' : 'text-white'}`}>
                                                    {server.name} {isSelected && <span className="text-[9px] ml-2 bg-theme text-white px-2 py-0.5 rounded-full relative -top-0.5 shadow-sm">ACTIVE</span>}
                                                </span>
                                                <span className="text-[10px] text-gray-400 truncate font-mono">{server.urlTemplate}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {isSelected && <Check size={18} className="text-theme"/>}
                                                <button onClick={(e) => { e.stopPropagation(); handleRemoveServer(server.id); }} aria-label={`Remove server ${server.name}`} className="p-1.5 bg-red-900/40 hover:bg-red-600 text-red-500 hover:text-white rounded transition-colors flex-shrink-0"><Trash2 size={14}/></button>
                                            </div>
                                        </div>
                                    )})}
                                </div>
                            )}
                            <div className="space-y-3 border-t border-gray-800 pt-4">
                                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Add Custom Server</h3>
                                <input type="text" aria-label="Server name" placeholder="Server Name" value={customServerName} onChange={e => setCustomServerName(e.target.value)} className="w-full bg-[#2b2b2b] px-3 py-2 rounded outline-none text-sm border border-transparent focus:border-theme placeholder:text-gray-400" />
                                <input type="text" aria-label="Server domain or full embed template" placeholder="Server Domain" value={customServerUrl} onChange={e => setCustomServerUrl(e.target.value)} className="w-full bg-[#2b2b2b] px-3 py-2 rounded outline-none text-sm font-mono border border-transparent focus:border-theme placeholder:text-gray-400" />
                                <button onClick={handleAddServer} className="w-full bg-theme hover:bg-theme-hover py-2 rounded font-bold text-sm text-white transition-colors shadow-lg">Add Server</button>
                            </div>
                        </div>

                        <div className="bg-[#181818] p-4 rounded-xl border border-gray-800 shadow-sm space-y-6">
                            <div className="flex justify-between items-center">
                                <div><span className="font-bold text-sm block text-white">Safe Search (+18)</span><span className="text-xs text-gray-400">Hide adult content in search results.</span></div>
                                <button onClick={() => setHideAdult(!hideAdult)} aria-label="Safe Search" aria-pressed={hideAdult} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${hideAdult ? 'bg-theme' : 'bg-gray-600'}`}><span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${hideAdult ? 'translate-x-6' : 'translate-x-1'}`} /></button>
                            </div>
                            <div>
                                <label htmlFor="tmdb-api-key" className="text-sm font-bold text-gray-300 mb-2 block">TMDB API Key</label>
                                <input id="tmdb-api-key" type="text" value={tmdbKey} onChange={e => setTmdbKey(e.target.value)} className="w-full bg-[#2b2b2b] px-3 py-2 rounded outline-none font-mono text-sm text-gray-300 border border-neutral-700 focus:border-theme" />
                            </div>
                            <button onClick={() => { if(window.confirm("Are you sure? This cannot be undone.")){ setHistoryList([]); setWatchedEpisodes({}); }}} className="w-full bg-red-600/20 hover:bg-red-600/30 text-red-500 py-3 rounded-xl font-bold border border-red-500/20 transition-colors">Wipe All History & Stats Data</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

window.UIP.MoviesView = MoviesView;
window.UIP.TvView = TvView;
window.UIP.SearchView = SearchView;
window.UIP.ScheduleView = ScheduleView;
window.UIP.ProfileView = ProfileView;
