const { useState, useEffect, useContext, useMemo } = React;
// Import all required icons
const { X, ArrowLeft, ExternalLink, Play, Film, Clock, User, Plus, Check, ListPlus, CheckCircle2, Circle, PlayCircle, ChevronDown, Cast, Globe, CheckCheck, Copy, Star } = window.LucideIcons;
const { AppContext, LoadingSpinner } = window.UIP;

// ---------------------------------------------------------
// DETAILS MODAL (The large popup when you click a movie/show)
// ---------------------------------------------------------
const DetailsModal = ({ media, onClose }) => {
    // Bring in functions and state from the main App Brain (App.jsx)
    const { tmdbKey, dbLanguage, watchedEpisodes, markEpisodeWatched, favorites, toggleFavorite, customLists, toggleItemInList, launchPlayer, isRTL } = useContext(AppContext);
    
    // Local State for this specific modal
    const [details, setDetails] = useState(null); // Holds extra TMDB data (cast, trailers)
    const [episodes, setEpisodes] = useState([]); // Holds TV episode lists
    const [season, setSeason] = useState(1);
    const [loading, setLoading] = useState(true);
    const [showTrailer, setShowTrailer] = useState(false); 
    const [showListMenu, setShowListMenu] = useState(false); // Controls the "Add to List" dropdown

    const type = media.media_type || media.Type || (media.name ? 'tv' : 'movie');

    // 1. Fetch deep details from TMDB when modal opens
    useEffect(() => {
        setLoading(true);
        fetch(`https://api.themoviedb.org/3/${type}/${media.id}?api_key=${tmdbKey}&language=${dbLanguage}&append_to_response=external_ids,credits,videos`)
            .then(res => res.json()).then(data => {
                setDetails(data);
                if (type === 'tv' && data.seasons?.length > 0) {
                    setSeason(media.season ? parseInt(media.season) : (data.seasons.find(s => s.season_number > 0)?.season_number || 1));
                } else setLoading(false);
            });
    }, [media.id, type, tmdbKey, dbLanguage]);

    // 2. Fetch specific TV episodes if it is a TV show
    useEffect(() => {
        if (type === 'tv' && details) {
            setLoading(true);
            fetch(`https://api.themoviedb.org/3/tv/${media.id}/season/${season}?api_key=${tmdbKey}&language=${dbLanguage}`).then(res => res.json()).then(data => { setEpisodes(data.episodes || []); setLoading(false); });
        }
    }, [season, details, media.id, tmdbKey, dbLanguage]);

    // Show loading spinner until data is ready
    if (!details) return <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center"><LoadingSpinner/></div>;
    
    // Check if this item exists in the user's favorites array
    const isFav = favorites.some(f => f.id === details.id);
    const showWatchedMap = watchedEpisodes[details.id] || {};

    // Helper to find a YouTube trailer
    const videos = details.videos?.results || [];
    const trailer = videos.find(v => v.type === 'Trailer' && v.site === 'YouTube') || videos.find(v => v.site === 'YouTube');

    return (
        <div className="fixed inset-0 z-[60] bg-[#0f0f0f] overflow-y-auto hide-scrollbar animate-in slide-in-from-bottom-4" dir={isRTL ? 'rtl' : 'ltr'}>
            
            {/* Close Button */}
            <button onClick={onClose} className={`fixed top-4 ${isRTL ? 'left-4' : 'right-4'} z-[70] bg-black/60 p-3 rounded-full text-white hover:bg-black/80 backdrop-blur-md transition-all shadow-xl`}><X size={24} /></button>
            
            <div className="w-full max-w-6xl mx-auto bg-[#131313] min-h-screen shadow-2xl relative pb-20 border-x border-neutral-900">
                
                {/* Hero Header / Trailer Player */}
                <div className="relative w-full aspect-video md:h-[500px] bg-black overflow-hidden">
                    {showTrailer && trailer ? (
                        <>
                            <iframe src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1`} className="absolute inset-0 w-full h-full border-0" allowFullScreen allow="autoplay"></iframe>
                            <button onClick={() => setShowTrailer(false)} className={`absolute top-4 ${isRTL ? 'right-4' : 'left-4'} z-20 bg-black/60 p-3 rounded-full text-white hover:bg-black/80 backdrop-blur-md`}><ArrowLeft size={24} /></button>
                        </>
                    ) : (
                        <img src={`https://image.tmdb.org/t/p/w1280${details.backdrop_path || details.poster_path}`} className="w-full h-full object-cover object-center" />
                    )}
                    {!showTrailer && <div className="absolute inset-0 modal-gradient flex items-end p-6 md:p-10 pointer-events-none"><h2 className="text-4xl md:text-6xl font-extrabold text-white drop-shadow-xl">{details.title || details.name}</h2></div>}
                </div>

                <div className="p-4 sm:p-8 md:p-10 space-y-6">
                    
                    {/* Metadata tags (Rating, Year, Duration) */}
                    <div className="flex flex-wrap items-center gap-3 text-sm text-gray-400 font-medium">
                        <span className="text-green-500 font-bold">{Math.round((details.vote_average || 0) * 10)}% Match</span>
                        <span className="flex items-center gap-1 text-amber-400"><Star size={14} className="fill-amber-400"/> {details.vote_average ? details.vote_average.toFixed(1) : 'NR'}</span>
                        <span>{(details.release_date || details.first_air_date || '').substring(0,4)}</span>
                        <span className="border border-gray-600 px-1.5 rounded text-[10px] uppercase">HD</span>
                        {type === 'movie' && details.runtime && <span>{Math.floor(details.runtime/60)}h {details.runtime%60}m</span>}
                    </div>

                    {/* Action Buttons (Play / Trailer) */}
                    <div className="flex gap-3 md:gap-4 max-w-xl">
                        <button onClick={() => launchPlayer(details, type === 'tv' ? season : null, type === 'tv' ? (episodes[0]?.episode_number || 1) : null, null, details)} className="flex-1 flex items-center justify-center gap-2 bg-white text-black py-3 md:py-4 rounded-xl font-bold md:text-lg hover:bg-gray-200 transition-colors shadow-lg">
                            <Play size={22} className="fill-black" /> {type === 'movie' ? 'Play Movie' : 'Start Watching'}
                        </button>
                        {trailer && (
                            <button onClick={() => setShowTrailer(true)} className="flex-1 flex items-center justify-center gap-2 bg-neutral-800 text-white py-3 md:py-4 rounded-xl font-bold md:text-lg hover:bg-neutral-700 transition-colors shadow-lg border border-neutral-700">
                                <Film size={22} /> Trailer
                            </button>
                        )}
                    </div>

                    {/* Synopsis */}
                    <p className="text-sm md:text-base text-gray-300 leading-relaxed max-w-4xl">{details.overview || 'No overview available.'}</p>

                    {/* Cast List RESTORED */}
                    {details.credits?.cast?.length > 0 && (
                        <div className="mt-4 pt-2">
                            <h3 className="font-bold text-sm text-gray-300 mb-3">Cast</h3>
                            <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2">
                                {details.credits.cast.slice(0, 12).map(actor => (
                                    <div key={actor.id} className="flex-shrink-0 w-16 text-center">
                                        <div className="w-16 h-16 mx-auto rounded-full bg-neutral-800 overflow-hidden mb-2 border border-neutral-700">
                                            {actor.profile_path ? <img src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-neutral-500"><User size={20}/></div>}
                                        </div>
                                        <div className="text-[10px] text-gray-200 font-bold leading-tight line-clamp-1">{actor.name}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Watchlist & Custom Lists UI RESTORED */}
                    <div className="flex gap-6 mt-4 pb-4 border-b border-neutral-800 relative">
                        <button onClick={() => toggleFavorite(details)} className="flex flex-col items-center gap-2 text-gray-400 hover:text-white transition-colors">
                            {isFav ? <Check size={24} className="text-white"/> : <Plus size={24} />}
                            <span className="text-[10px] uppercase font-bold tracking-wider">Watchlist</span>
                        </button>
                        
                        <button onClick={() => setShowListMenu(!showListMenu)} className="flex flex-col items-center gap-2 text-gray-400 hover:text-white transition-colors">
                            <ListPlus size={24} />
                            <span className="text-[10px] uppercase font-bold tracking-wider">Add to List</span>
                        </button>

                        {/* Dropdown Menu for saving to custom lists */}
                        {showListMenu && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setShowListMenu(false)}></div>
                                <div className="absolute top-full left-16 mt-2 w-56 bg-[#2b2b2b] border border-gray-700 rounded-lg shadow-2xl overflow-hidden z-50">
                                    <div className="p-3 text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-700">Save to...</div>
                                    {customLists.length === 0 ? (
                                        <div className="p-4 text-xs text-gray-500">No custom lists. Create one in your Profile tab.</div>
                                    ) : customLists.map(list => {
                                        const inList = list.items.some(i => i.id === details.id);
                                        return (
                                        <button key={list.id} onClick={() => toggleItemInList(list.id, details)} className="w-full flex items-center justify-between px-4 py-3 text-sm text-gray-300 hover:bg-neutral-700 hover:text-white transition-colors">
                                            {list.name} {inList && <CheckCircle2 size={16} className="text-indigo-400"/>}
                                        </button>
                                    )})}
                                </div>
                            </>
                        )}
                    </div>

                    {/* TV Show Episode List */}
                    {type === 'tv' && (
                        <div className="mt-6">
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="font-bold text-xl text-white">Episodes</h3>
                                <select value={season} onChange={(e) => setSeason(e.target.value)} className="bg-neutral-800 text-white rounded-lg px-4 py-2 outline-none">
                                    {(details.seasons || []).filter(s => s.season_number > 0).map(s => <option key={s.season_number} value={s.season_number}>Season {s.season_number}</option>)}
                                </select>
                            </div>
                            {loading ? <LoadingSpinner/> : (
                                <div className="space-y-4">
                                    {episodes.map(ep => {
                                        const isEpWatched = showWatchedMap[season]?.includes(ep.episode_number);
                                        return (
                                        <div key={ep.id} className="flex gap-4 p-3 rounded-xl group hover:bg-neutral-800/80 transition-colors relative">
                                            {/* Episode Thumbnail */}
                                            <div onClick={() => launchPlayer(details, season, ep.episode_number, ep.name, details)} className="cursor-pointer relative w-40 aspect-video rounded-lg overflow-hidden bg-neutral-900 shadow-md">
                                                {ep.still_path && <img src={`https://image.tmdb.org/t/p/w300${ep.still_path}`} className={`w-full h-full object-cover opacity-80 group-hover:opacity-100 ${isEpWatched ? 'opacity-40' : ''}`} />}
                                                <div className="absolute inset-0 flex items-center justify-center"><PlayCircle size={32} className="text-white opacity-0 group-hover:opacity-100 transition-all transform scale-75 group-hover:scale-100" /></div>
                                            </div>
                                            {/* Episode Meta */}
                                            <div className="flex flex-col justify-center flex-grow min-w-0">
                                                <div className="flex justify-between items-start">
                                                    <span onClick={() => launchPlayer(details, season, ep.episode_number, ep.name, details)} className={`text-sm md:text-base font-bold line-clamp-1 cursor-pointer text-white ${isEpWatched ? 'text-gray-500' : ''}`}>{ep.episode_number}. {ep.name}</span>
                                                    {/* Mark as Watched Toggle */}
                                                    <button onClick={() => markEpisodeWatched(details.id, season, ep.episode_number, !isEpWatched)} className="text-gray-500 hover:text-white p-1 ml-2 transition-colors">
                                                        {isEpWatched ? <CheckCircle2 size={20} className="text-green-500"/> : <Circle size={20} />}
                                                    </button>
                                                </div>
                                                <p className="text-[10px] font-bold text-indigo-400 mt-1">Aired: {ep.air_date ? new Date(ep.air_date).toLocaleDateString() : 'TBA'}</p>
                                                <p className="text-xs md:text-sm line-clamp-2 text-gray-400 mt-1">{ep.overview}</p>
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

// ---------------------------------------------------------
// PLAYER OVERLAY (The Video Player)
// ---------------------------------------------------------
const PlayerOverlay = () => {
    const { selectedServerId, servers, activePlayerMedia, setActivePlayerMedia } = useContext(AppContext);
    
    if (!activePlayerMedia) return null;
    
    // Process server URL formatting template
    const activeUrl = useMemo(() => {
        const server = servers.find(s => s.id === selectedServerId) || servers[0];
        let formatted = server.urlTemplate.replace(/\{type\}/g, activePlayerMedia.type).replace(/\{tmdb\}/g, activePlayerMedia.tmdbId).replace(/\{imdb\}/g, activePlayerMedia.imdbId || activePlayerMedia.tmdbId);
        if (activePlayerMedia.type === 'tv' || activePlayerMedia.type === 'series') return formatted.replace(/\{s\}/g, activePlayerMedia.season || '').replace(/\{e\}/g, activePlayerMedia.episode || '');
        return formatted.replace(/\/\{s\}\/\{e\}/g, '').replace(/[?&](s|season)=\{s\}&(e|episode)=\{e\}/g, '').replace(/-\{s\}-\{e\}/g, '').replace(/\{s\}/g, '').replace(/\{e\}/g, '').replace(/[?&]$/, '');
    }, [activePlayerMedia, selectedServerId, servers]);

    return (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col animate-in fade-in">
            <div className="flex items-center p-4 bg-gradient-to-b from-black/80 to-transparent absolute top-0 left-0 right-0 z-30 pointer-events-none">
                <button onClick={() => setActivePlayerMedia(null)} className="pointer-events-auto text-white hover:text-gray-300 p-1 mr-4 bg-black/50 rounded-full"><ChevronDown size={28} className="rotate-90"/></button>
                <span className="font-bold text-white text-sm sm:text-base line-clamp-1 drop-shadow-md">{activePlayerMedia.title}</span>
            </div>
            <div className="flex-grow flex flex-col items-center justify-center bg-black pt-14 pb-4 px-0 sm:px-4">
                <div className="w-full aspect-video max-h-[75vh] max-w-6xl mx-auto rounded-lg overflow-hidden shadow-2xl relative bg-neutral-950">
                    <iframe src={activeUrl} className="absolute inset-0 w-full h-full border-0" allowFullScreen></iframe>
                </div>
            </div>
        </div>
    );
};

window.UIP.DetailsModal = DetailsModal;
window.UIP.PlayerOverlay = PlayerOverlay;
