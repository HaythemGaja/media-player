const { useState, useEffect, useContext, useMemo, useRef } = React;
const { X, ArrowLeft, ExternalLink, Play, Film, User, Plus, Check, ListPlus, CheckCircle2, Circle, PlayCircle, ChevronDown, Settings, Server, Star, Cast, Calendar, Lock } = window.LucideIcons;

const DetailsModal = ({ media, onClose }) => {
    const { AppContext, LoadingSpinner } = window.UIP;
    const { tmdbKey, dbLanguage, watchedEpisodes, markEpisodeWatched, favorites, toggleFavorite, customLists, toggleItemInList, launchPlayer, isRTL } = useContext(AppContext);
    
    const [details, setDetails] = useState(null); 
    const [episodes, setEpisodes] = useState([]); 
    const [season, setSeason] = useState(1);
    const [loading, setLoading] = useState(true);
    const [showTrailer, setShowTrailer] = useState(false); 
    const [showListMenu, setShowListMenu] = useState(false); 

    const modalRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    useEffect(() => {
        const prevFocus = document.activeElement;
        if (modalRef.current) modalRef.current.focus({ preventScroll: true });
        const onKeyDown = (e) => {
            if (e.key === 'Escape') { onCloseRef.current(); return; }
            if (e.key !== 'Tab' || !modalRef.current) return;
            const focusable = [...modalRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length > 0);
            if (!focusable.length) { e.preventDefault(); return; }
            const first = focusable[0]; const last = focusable[focusable.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current || document.activeElement === document.body)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (document.activeElement === last || document.activeElement === document.body)) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => { document.removeEventListener('keydown', onKeyDown); if (prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); };
    }, []);

    const rawType = media.media_type || media.Type || (media.name ? 'tv' : 'movie');
    const type = rawType === 'series' ? 'tv' : rawType;

    useEffect(() => {
        setLoading(true);
        fetch(`https://api.themoviedb.org/3/${type}/${media.id}?api_key=${tmdbKey}&language=${dbLanguage}&append_to_response=external_ids,credits,videos`)
            .then(res => res.json()).then(data => {
                if (!data || !data.id) throw new Error('Failed to load details');
                setDetails(data);
                if (type === 'tv' && data.seasons?.length > 0) {
                    const nw = media.newEpInfo || media.nextEpInfo;
                    setSeason(media.season ? parseInt(media.season) : (nw?.season_number || data.seasons.find(s => s.season_number > 0)?.season_number || 1));
                } else setLoading(false);
            }).catch(() => setLoading(false));
    }, [media.id, type, tmdbKey, dbLanguage]);

    useEffect(() => {
        if (type === 'tv' && details) {
            let cancelled = false;
            setLoading(true);
            fetch(`https://api.themoviedb.org/3/tv/${media.id}/season/${season}?api_key=${tmdbKey}&language=${dbLanguage}`).then(res => res.json()).then(data => { if (cancelled) return; setEpisodes(data.episodes || []); setLoading(false); }).catch(() => { if (!cancelled) { setEpisodes([]); setLoading(false); } });
            return () => { cancelled = true; };
        }
    }, [season, details, media.id, tmdbKey, dbLanguage]);

    if (!details) return <div ref={modalRef} tabIndex={-1} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center outline-none" onClick={loading ? undefined : onClose}>{loading ? <LoadingSpinner/> : <div className="text-center text-gray-300 px-4"><p className="mb-4">Failed to load details.</p><button onClick={onClose} className="bg-theme px-4 py-2 rounded font-bold text-white">Close</button></div>}</div>;
    
    const isFav = favorites.some(f => f.id === details.id);
    const showWatchedMap = watchedEpisodes[details.id] || {};
    const videos = details.videos?.results || [];
    const trailer = videos.find(v => v.type === 'Trailer' && v.site === 'YouTube') || videos.find(v => v.site === 'YouTube');
    const nwInfo = media.newEpInfo || media.nextEpInfo;
    const startEpisode = nwInfo && Number(season) === nwInfo.season_number ? nwInfo.episode_number : (episodes[0]?.episode_number || 1);

    return (
        <div ref={modalRef} tabIndex={-1} className="fixed inset-0 z-[60] bg-[#0f0f0f] overflow-y-auto hide-scrollbar animate-in slide-in-from-bottom-4 outline-none" dir={isRTL ? 'rtl' : 'ltr'}>
            <button onClick={onClose} aria-label="Close" className={`fixed top-4 ${isRTL ? 'left-4' : 'right-4'} z-[70] bg-black/60 p-3 rounded-full text-white hover:bg-black/80 backdrop-blur-md transition-all shadow-xl`}><X size={24} /></button>
            
            <div className="w-full max-w-6xl mx-auto bg-[#131313] min-h-screen shadow-2xl relative pb-20 border-x border-neutral-900">
                <div className="relative w-full aspect-video md:h-[500px] bg-black overflow-hidden">
                    {showTrailer && trailer ? (
                        <>
                            <iframe title="Trailer" src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1`} className="absolute inset-0 w-full h-full border-0" allowFullScreen allow="autoplay"></iframe>
                            <button onClick={() => setShowTrailer(false)} aria-label="Exit trailer" className={`absolute top-4 ${isRTL ? 'right-4' : 'left-4'} z-20 bg-black/60 p-3 rounded-full text-white hover:bg-black/80 backdrop-blur-md`}><ArrowLeft size={24} /></button>
                        </>
                    ) : (
                        (details.backdrop_path || details.poster_path) ? <img src={`https://image.tmdb.org/t/p/w1280${details.backdrop_path || details.poster_path}`} className="w-full h-full object-cover object-center" alt="" /> : null
                    )}
                    {!showTrailer && <div className="absolute inset-0 modal-gradient flex items-end p-6 md:p-10 pointer-events-none"><h2 className="text-4xl md:text-6xl font-extrabold text-white drop-shadow-xl">{details.title || details.name}</h2></div>}
                </div>

                <div className="p-4 sm:p-8 md:p-10 space-y-6">
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400 font-medium">
                        <span className="text-green-500 font-bold">{Math.round((details.vote_average || 0) * 10)}% Match</span>
                        <span className="flex items-center gap-1 text-amber-400"><Star size={14} className="fill-amber-400"/> {details.vote_average ? details.vote_average.toFixed(1) : 'NR'}</span>
                        <span>{(details.release_date || details.first_air_date || '').substring(0,4)}</span>
                        <span className="border border-gray-600 px-1.5 rounded text-[10px] uppercase">HD</span>
                        {type === 'movie' && details.runtime && <span>{Math.floor(details.runtime/60)}h {details.runtime%60}m</span>}
                    </div>

                    <div className="flex gap-3 md:gap-4 max-w-xl">
                        <button onClick={() => launchPlayer(details, type === 'tv' ? season : null, type === 'tv' ? startEpisode : null, null, details)} className="flex-1 flex items-center justify-center gap-2 bg-white text-black py-3 md:py-4 rounded-xl font-bold md:text-lg hover:bg-gray-200 transition-colors shadow-lg">
                            <Play size={22} className="fill-black" /> {type === 'movie' ? 'Play Movie' : 'Start Watching'}
                        </button>
                        {trailer && (
                            <button onClick={() => setShowTrailer(true)} className="flex-1 flex items-center justify-center gap-2 bg-neutral-800 text-white py-3 md:py-4 rounded-xl font-bold md:text-lg hover:bg-neutral-700 transition-colors shadow-lg border border-neutral-700">
                                <Film size={22} /> Trailer
                            </button>
                        )}
                    </div>

                    <p className="text-sm md:text-base text-gray-300 leading-relaxed max-w-4xl">{details.overview || 'No overview available.'}</p>

                    {details.credits?.cast?.length > 0 && (
                        <div className="mt-4 pt-2">
                            <h3 className="font-bold text-sm text-gray-300 mb-3">Cast</h3>
                            <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2">
                                {details.credits.cast.slice(0, 12).map(actor => (
                                    <div key={actor.cast_id || actor.id} className="flex-shrink-0 w-16 text-center">
                                        <div className="w-16 h-16 mx-auto rounded-full bg-neutral-800 overflow-hidden mb-2 border border-neutral-700">
                                            {actor.profile_path ? <img src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`} className="w-full h-full object-cover" alt="" loading="lazy" /> : <div className="w-full h-full flex items-center justify-center text-neutral-500"><User size={20}/></div>}
                                        </div>
                                        <div className="text-[10px] text-gray-200 font-bold leading-tight line-clamp-1">{actor.name}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex gap-6 mt-4 pb-4 border-b border-neutral-800 relative">
                        <button onClick={() => toggleFavorite(details)} className="flex flex-col items-center gap-2 text-gray-400 hover:text-theme transition-colors">
                            {isFav ? <Check size={24} className="text-theme"/> : <Plus size={24} />}
                            <span className="text-[10px] uppercase font-bold tracking-wider">Watchlist</span>
                        </button>
                        
                        <button onClick={() => setShowListMenu(!showListMenu)} className="flex flex-col items-center gap-2 text-gray-400 hover:text-white transition-colors">
                            <ListPlus size={24} />
                            <span className="text-[10px] uppercase font-bold tracking-wider">Add to List</span>
                        </button>

                        {showListMenu && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setShowListMenu(false)}></div>
                                <div className="absolute top-full left-16 mt-2 w-56 bg-[#2b2b2b] border border-gray-700 rounded-lg shadow-2xl overflow-hidden z-50">
                                    <div className="p-3 text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-700">Save to...</div>
                                    {customLists.length === 0 ? (
                                        <div className="p-4 text-xs text-gray-400">No custom lists. Create one in your Profile tab.</div>
                                    ) : customLists.map(list => {
                                        const inList = list.items.some(i => i.id === details.id);
                                        return (
                                        <button key={list.id} onClick={() => toggleItemInList(list.id, details)} className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-300 hover:bg-neutral-700 hover:text-white transition-colors">
                                            {list.name} {inList && <CheckCircle2 size={16} className="text-theme"/>}
                                        </button>
                                    )})}
                                </div>
                            </>
                        )}
                    </div>

                    {type === 'tv' && (
                        <div className="mt-6">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="font-bold text-xl text-white">Episodes</h3>
                                <select value={season} aria-label="Season" onChange={(e) => setSeason(parseInt(e.target.value))} className="bg-neutral-800 text-white rounded-lg px-4 py-2 outline-none border border-neutral-700 focus:border-theme">
                                    {(details.seasons || []).filter(s => s.season_number > 0).map(s => <option key={s.season_number} value={s.season_number}>Season {s.season_number}</option>)}
                                </select>
                            </div>
                            {loading ? <LoadingSpinner/> : (
                                <div className="space-y-4">
                                    {episodes.map(ep => {
                                        const isEpWatched = showWatchedMap[season]?.includes(ep.episode_number);
                                        
                                        // TV Time Logic: Determine if episode is in the future
                                        const airDate = new Date(ep.air_date);
                                        const isFuture = ep.air_date && airDate > new Date();
                                        const daysUntil = isFuture ? Math.ceil((airDate - new Date()) / (1000 * 60 * 60 * 24)) : 0;

                                        return (
                                        <div key={ep.id} className="flex gap-4 p-3 rounded-xl group hover:bg-neutral-800/80 transition-colors relative border border-transparent hover:border-neutral-800">
                                            <div tabIndex={isFuture ? -1 : 0} onClick={() => !isFuture && launchPlayer(details, season, ep.episode_number, ep.name, details)} onKeyDown={(e) => { if (!isFuture && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); launchPlayer(details, season, ep.episode_number, ep.name, details); } }} className={`relative w-40 aspect-video rounded-lg overflow-hidden bg-neutral-900 shadow-md flex-shrink-0 ${!isFuture ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
                                                {ep.still_path && <img src={`https://image.tmdb.org/t/p/w300${ep.still_path}`} className={`w-full h-full object-cover transition-opacity duration-300 ${isEpWatched ? 'opacity-30' : (isFuture ? 'opacity-40' : 'opacity-80 group-hover:opacity-100')}`} alt="" loading="lazy" />}
                                                
                                                {!isFuture ? (
                                                    <div className="absolute inset-0 flex items-center justify-center"><PlayCircle size={32} className="text-white opacity-0 group-hover:opacity-100 transition-all transform scale-75 group-hover:scale-100" /></div>
                                                ) : (
                                                    <div className="absolute inset-0 flex items-center justify-center bg-black/40"><Lock size={28} className="text-gray-400" /></div>
                                                )}
                                            </div>

                                            <div className="flex flex-col justify-center flex-grow min-w-0">
                                                <div className="flex justify-between items-start">
                                                    <span onClick={() => !isFuture && launchPlayer(details, season, ep.episode_number, ep.name, details)} className={`text-sm md:text-base font-bold line-clamp-1 ${!isFuture ? 'cursor-pointer hover:underline text-white' : 'text-gray-400'} ${isEpWatched ? 'text-gray-400' : ''}`}>
                                                        {ep.episode_number}. {ep.name}
                                                    </span>
                                                    {!isFuture && (
                                                        <button onClick={() => markEpisodeWatched(details.id, season, ep.episode_number, !isEpWatched)} aria-label={isEpWatched ? `Mark episode ${ep.episode_number} as unwatched` : `Mark episode ${ep.episode_number} as watched`} aria-pressed={isEpWatched} className="text-gray-500 hover:text-white p-1 ml-2 transition-colors">
                                                            {isEpWatched ? <CheckCircle2 size={20} className="text-green-500"/> : <Circle size={20} />}
                                                        </button>
                                                    )}
                                                </div>
                                                <p className="text-[10px] font-bold text-theme mt-1 uppercase tracking-wide">
                                                    {isFuture ? `AIRS IN ${daysUntil} DAY${daysUntil === 1 ? '' : 'S'} (${airDate.toLocaleDateString()})` : `Aired: ${ep.air_date ? airDate.toLocaleDateString() : 'TBA'}`}
                                                </p>
                                                <p className="text-xs md:text-sm line-clamp-2 mt-1 leading-relaxed text-gray-400">
                                                    {ep.overview || (isFuture ? 'Synopsis will be revealed after airing.' : 'No synopsis available.')}
                                                </p>
                                            </div>
                                        </div>
                                    )})}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const PlayerOverlay = () => {
    const { AppContext, LoadingSpinner, isSafeEmbedUrl } = window.UIP;
    const { selectedServerId, setSelectedServerId, servers, activePlayerMedia, setActivePlayerMedia, handleNextEpisode } = useContext(AppContext);
    
    const [iframeLoaded, setIframeLoaded] = useState(false);
    const [showServerMenu, setShowServerMenu] = useState(false);
    
    useEffect(() => {
        const handleKeyDown = (e) => { if (e.key === 'Escape') setActivePlayerMedia(null); };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [setActivePlayerMedia]);

    const playerRef = useRef(null);
    useEffect(() => {
        const prevFocus = document.activeElement;
        if (playerRef.current) playerRef.current.focus({ preventScroll: true });
        const onKeyDown = (e) => {
            if (e.key !== 'Tab' || !playerRef.current) return;
            const focusable = [...playerRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(el => el.getClientRects().length > 0);
            if (!focusable.length) { e.preventDefault(); return; }
            const first = focusable[0]; const last = focusable[focusable.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === playerRef.current || document.activeElement === document.body)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (document.activeElement === last || document.activeElement === document.body)) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => { document.removeEventListener('keydown', onKeyDown); if (prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); };
    }, []);

    useEffect(() => { setIframeLoaded(false); }, [selectedServerId, activePlayerMedia]);

    const activeServer = servers.find(s => s.id === selectedServerId) || servers[0];

    const activeUrl = useMemo(() => {
        if (!activePlayerMedia || !activeServer) return '';
        let formatted = activeServer.urlTemplate
            .replace(/\{type\}/g, activePlayerMedia.type)
            .replace(/\{tmdb\}/g, activePlayerMedia.tmdbId)
            .replace(/\{imdb\}/g, activePlayerMedia.imdbId || activePlayerMedia.tmdbId);
            
        if (activePlayerMedia.type === 'tv' || activePlayerMedia.type === 'series') {
            return formatted.replace(/\{s\}/g, activePlayerMedia.season || '').replace(/\{e\}/g, activePlayerMedia.episode || '');
        }
        return formatted.replace(/\/\{s\}\/\{e\}/g, '').replace(/-\{s\}-\{e\}/g, '').replace(/&(s|season)=\{s\}/g, '').replace(/&(e|episode)=\{e\}/g, '').replace(/\?(s|season)=\{s\}&/g, '?').replace(/\?(e|episode)=\{e\}&/g, '?').replace(/[?&](s|season)=\{s\}/g, '').replace(/[?&](e|episode)=\{e\}/g, '').replace(/\{s\}/g, '').replace(/\{e\}/g, '').replace(/[?&]$/, '');
    }, [activePlayerMedia, selectedServerId, servers]);

    if (!activePlayerMedia) return null;

    if (!activeServer) return (
        <div ref={playerRef} tabIndex={-1} className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center px-4 outline-none" onClick={() => setActivePlayerMedia(null)}>
            <p className="text-gray-300 text-center">No streaming servers configured. Tap to close, then add one in Settings.</p>
        </div>
    );

    if (!activeUrl || !isSafeEmbedUrl(activeUrl)) return (
        <div ref={playerRef} tabIndex={-1} className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center px-4 outline-none" onClick={() => setActivePlayerMedia(null)}>
            <p className="text-gray-300 text-center">This server URL was blocked because it is not an http(s) web address. Tap to close, then fix or remove it in Settings.</p>
        </div>
    );

    const closePlayer = () => setActivePlayerMedia(null);

    const handleCast = async () => {
        if ('PresentationRequest' in window) {
            try {
                const request = new PresentationRequest([activeUrl]);
                await request.start();
            } catch(e) { alert("Casting cancelled or failed."); }
        } else {
            alert("Your browser does not support casting directly from this player.");
        }
    };

    return (
        <div ref={playerRef} tabIndex={-1} className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-center items-center animate-in fade-in outline-none" onClick={closePlayer}>
            <div className="relative w-full max-w-5xl mx-auto flex flex-col" onClick={e => e.stopPropagation()}>
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 px-4 gap-4">
                    <span className="font-bold text-white text-sm sm:text-base line-clamp-2 drop-shadow-md flex-grow">
                        {activePlayerMedia.title}
                        {activePlayerMedia.type === 'tv' && ` - S${activePlayerMedia.season} E${activePlayerMedia.episode}`}
                    </span>
                    
                    <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                        <button onClick={handleCast} className="p-2 rounded-full bg-neutral-900/80 hover:bg-neutral-800 transition-colors text-gray-300 hover:text-white" title="Cast to TV"><Cast size={18} /></button>

                        {activePlayerMedia.type === 'tv' && activePlayerMedia.episode != null && (
                            <button onClick={handleNextEpisode} className="flex items-center gap-1.5 text-gray-300 hover:text-white py-1.5 px-3 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-700 transition-colors">
                                <Play size={16} className="text-theme" />
                                <span className="text-xs font-bold">Next Ep</span>
                            </button>
                        )}

                        <div className="relative">
                            <button onClick={() => setShowServerMenu(!showServerMenu)} aria-label="Select server" className="flex items-center gap-2 text-gray-300 hover:text-white py-1.5 px-3 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-700 transition-colors">
                                <Server size={16} className="text-theme" />
                                <span className="text-xs font-bold hidden sm:inline">Server</span>
                            </button>
                            
                            {showServerMenu && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setShowServerMenu(false)}></div>
                                    <div className="absolute top-full right-0 mt-2 w-56 bg-[#1e1e1e] border border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                                        <div className="p-3 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-700">Select Source</div>
                                        <div className="max-h-60 overflow-y-auto hide-scrollbar p-1">
                                            {servers.map(s => (
                                                <button key={s.id} onClick={() => { setSelectedServerId(s.id); setShowServerMenu(false); }} className={`w-full flex items-center justify-between px-3 py-2.5 text-xs rounded-lg transition-colors ${selectedServerId === s.id ? 'bg-theme-light text-theme font-bold' : 'text-gray-300 hover:bg-neutral-800 hover:text-white'}`}>
                                                    <span className="truncate pr-2">{s.name}</span>
                                                    {selectedServerId === s.id && <Check size={14} className="flex-shrink-0" />}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        <button onClick={closePlayer} className="text-gray-400 hover:text-white p-1.5 rounded-full bg-neutral-900/80 hover:bg-red-600 transition-colors" title="Close"><X size={24} /></button>
                    </div>
                </div>

                <div className="relative w-full aspect-video bg-neutral-950 rounded-xl overflow-hidden shadow-2xl border border-neutral-800 flex items-center justify-center">
                    {!iframeLoaded && <div className="absolute inset-0 flex flex-col items-center justify-center z-0 bg-neutral-900"><LoadingSpinner /></div>}
                    <iframe 
                        title={activePlayerMedia.title ? `Video player: ${activePlayerMedia.title}` : 'Video player'}
                        src={activeUrl} 
                        className={`absolute inset-0 w-full h-full border-0 z-10 transition-opacity duration-500 ${iframeLoaded ? 'opacity-100' : 'opacity-0'}`}
                        allow="autoplay *; fullscreen *; encrypted-media *"
                        referrerPolicy="origin"
                        loading="eager"
                        allowFullScreen
                        onLoad={() => setIframeLoaded(true)}
                    ></iframe>
                </div>
            </div>
        </div>
    );
};

window.UIP.DetailsModal = DetailsModal;
window.UIP.PlayerOverlay = PlayerOverlay;
