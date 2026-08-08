// Find the ProfileView component in Views.jsx and replace it completely with this:

const ProfileView = () => {
    const { 
        historyList, setHistoryList, customLists, setCustomLists, favorites, openDetails, 
        hideAdult, setHideAdult, selectedServerId, setSelectedServerId,
        servers, setServers, appTheme, setAppTheme, THEMES,
        tmdbKey, setTmdbKey, setWatchedEpisodes, notifications, loadingNotifications 
    } = useContext(AppContext);

    const [activeProfileTab, setActiveProfileTab] = useState('watchlist');
    const [newListMode, setNewListMode] = useState(false);
    const [newListName, setNewListName] = useState('');
    const [showNotif, setShowNotif] = useState(false);
    
    const [customServerName, setCustomServerName] = useState('');
    const [customServerUrl, setCustomServerUrl] = useState('');

    const stats = useMemo(() => {
        let totalMinutes = 0;
        let typeCount = { tv: 0, movie: 0 };
        historyList.forEach(item => {
            totalMinutes += item.runtime || (item.Type === 'movie' ? 120 : 45);
            typeCount[item.Type] = (typeCount[item.Type] || 0) + 1;
        });
        return { 
            totalHours: Math.floor(totalMinutes / 60), 
            totalDays: (Math.floor(totalMinutes / 60) / 24).toFixed(1), 
            typeCount 
        };
    }, [historyList]);

    const handleAddServer = () => {
        if (!customServerName.trim() || !customServerUrl.trim()) return;
        let finalTemplate = customServerUrl.trim();
        if (!finalTemplate.includes('{tmdb}') && !finalTemplate.includes('{imdb}')) {
            const domain = finalTemplate.replace(/^(https?:\/\/)/, '').replace(/\/$/, '');
            finalTemplate = `https://${domain}/embed/{type}/{tmdb}/{s}/{e}`;
        }
        setServers(prev => [...prev, { id: 'server_' + Date.now(), name: customServerName, urlTemplate: finalTemplate }]);
        setCustomServerName(''); setCustomServerUrl('');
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
                        <button onClick={() => setShowNotif(!showNotif)} className="p-2 bg-[#1e1e1e] rounded-full hover:bg-neutral-800 text-amber-400 relative">
                            <Bell size={20} />
                            {notifications.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>}
                        </button>
                        {showNotif && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)}></div>
                                <div className="absolute top-full right-0 mt-2 w-72 bg-[#1e1e1e] border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                                    <div className="p-3 border-b border-gray-700 font-bold text-white">Notifications</div>
                                    <div className="max-h-80 overflow-y-auto hide-scrollbar">
                                        {notifications.map(n => (
                                            <div key={n.id} onClick={() => openDetails(n)} className="p-3 border-b border-gray-800/50 hover:bg-neutral-800 cursor-pointer flex gap-3 text-left">
                                                <img src={n.Poster} className="w-10 h-14 object-cover rounded" />
                                                <div className="flex flex-col justify-center min-w-0">
                                                    <div className="text-sm font-bold text-white line-clamp-1">{n.Title}</div>
                                                    <div className="text-xs text-red-400 font-medium">S{n.newEpInfo.season_number} E{n.newEpInfo.episode_number}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                    <button onClick={() => setActiveProfileTab('settings')} className={`p-2 rounded-full transition-colors ${activeProfileTab === 'settings' ? 'bg-theme text-white' : 'bg-[#1e1e1e] hover:bg-neutral-800 text-gray-400'}`}><Settings size={20}/></button>
                </div>
            </div>

            <div className="px-6 flex gap-4 mb-8 border-b border-gray-800 pb-2 overflow-x-auto hide-scrollbar">
                <button onClick={() => setActiveProfileTab('watchlist')} className={`pb-2 font-bold whitespace-nowrap outline-none ${activeProfileTab === 'watchlist' ? 'text-white border-b-2 border-theme' : 'text-gray-500'}`}>Watchlist</button>
                <button onClick={() => setActiveProfileTab('lists')} className={`pb-2 font-bold whitespace-nowrap outline-none ${activeProfileTab === 'lists' ? 'text-white border-b-2 border-theme' : 'text-gray-500'}`}>Lists</button>
                <button onClick={() => setActiveProfileTab('history')} className={`pb-2 font-bold whitespace-nowrap outline-none ${activeProfileTab === 'history' ? 'text-white border-b-2 border-theme' : 'text-gray-500'}`}>History</button>
            </div>

            <div className="px-6">
                
                {/* ... existing watchlist and history tabs remain the same ... */}

                {activeProfileTab === 'settings' && (
                    <div className="animate-in fade-in space-y-6">
                        
                        {/* 1. APP THEME SELECTOR */}
                        <div className="bg-[#181818] p-4 rounded-xl border border-gray-800">
                            <h2 className="text-base font-bold text-white mb-4">App Theme</h2>
                            <div className="grid grid-cols-2 gap-3">
                                {THEMES.map(t => (
                                    <button 
                                        key={t.id} 
                                        onClick={() => setAppTheme(t)}
                                        className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${appTheme.id === t.id ? 'border-theme bg-theme-light' : 'border-neutral-700 bg-[#2b2b2b] hover:bg-neutral-700'}`}
                                    >
                                        <div className="w-5 h-5 rounded-full shadow-inner" style={{ backgroundColor: t.color }}></div>
                                        <span className="text-sm font-bold text-white">{t.name}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 2. SERVER SETTINGS */}
                        <div className="bg-[#181818] p-4 rounded-xl border border-gray-800">
                            <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4"><Server size={18} className="text-theme"/> Servers</h2>
                            {servers.length > 0 && (
                                <div className="space-y-2 mb-6">
                                    {servers.map(server => (
                                        <div key={server.id} onClick={() => setSelectedServerId(server.id)} className={`flex justify-between items-center p-3 rounded-lg cursor-pointer border ${selectedServerId === server.id ? 'bg-theme-light border-theme' : 'bg-[#2b2b2b] border-transparent'}`}>
                                            <div className="flex flex-col overflow-hidden mr-2">
                                                <span className={`text-sm font-bold truncate ${selectedServerId === server.id ? 'text-theme' : 'text-white'}`}>{server.name}</span>
                                                <span className="text-[10px] text-gray-400 truncate font-mono">{server.urlTemplate}</span>
                                            </div>
                                            {selectedServerId === server.id && <Check size={18} className="text-theme"/>}
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="space-y-3 border-t border-gray-800 pt-4">
                                <h3 className="text-xs font-bold text-gray-400 uppercase">Add Custom Server</h3>
                                <input type="text" placeholder="Server Name" value={customServerName} onChange={e => setCustomServerName(e.target.value)} className="w-full bg-[#2b2b2b] px-3 py-2 rounded outline-none text-sm" />
                                <input type="text" placeholder="Server Domain" value={customServerUrl} onChange={e => setCustomServerUrl(e.target.value)} className="w-full bg-[#2b2b2b] px-3 py-2 rounded outline-none text-sm font-mono" />
                                <button onClick={handleAddServer} className="w-full bg-theme hover:bg-theme-hover py-2 rounded font-bold text-sm text-white">Add Server</button>
                            </div>
                        </div>

                    </div>
                )}
            </div>
        </div>
    );
};

window.UIP.ProfileView = ProfileView;
