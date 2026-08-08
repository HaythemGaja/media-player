const { useState, useEffect, useContext, useMemo } = React;
const { X, ArrowLeft, ExternalLink, Play, Film, Clock, User, Plus, Check, ListPlus, CheckCircle2, Circle, PlayCircle, ChevronDown, Settings, Server, Star, Cast } = window.LucideIcons;
const { AppContext, LoadingSpinner } = window.UIP;

const DetailsModal = ({ media, onClose }) => {
    // ... [KEEP ALL EXISTING DetailsModal CODE EXACTLY AS IT WAS IN MY PREVIOUS RESPONSE] ...
    // ... [I am truncating DetailsModal here for space, do not delete it from your file!] ...
};

// ---------------------------------------------------------
// PLAYER OVERLAY (Includes Next Ep & Cast Buttons)
// ---------------------------------------------------------
const PlayerOverlay = () => {
    const { selectedServerId, setSelectedServerId, servers, activePlayerMedia, setActivePlayerMedia, handleNextEpisode } = useContext(AppContext);
    const [iframeLoaded, setIframeLoaded] = useState(false);
    const [showServerMenu, setShowServerMenu] = useState(false);
    
    useEffect(() => {
        const handleKeyDown = (e) => { if (e.key === 'Escape') setActivePlayerMedia(null); };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [setActivePlayerMedia]);

    useEffect(() => { setIframeLoaded(false); }, [selectedServerId, activePlayerMedia]);

    if (!activePlayerMedia) return null;
    
    const activeUrl = useMemo(() => {
        const server = servers.find(s => s.id === selectedServerId) || servers[0];
        let formatted = server.urlTemplate
            .replace(/\{type\}/g, activePlayerMedia.type)
            .replace(/\{tmdb\}/g, activePlayerMedia.tmdbId)
            .replace(/\{imdb\}/g, activePlayerMedia.imdbId || activePlayerMedia.tmdbId);
            
        if (activePlayerMedia.type === 'tv' || activePlayerMedia.type === 'series') {
            return formatted.replace(/\{s\}/g, activePlayerMedia.season || '').replace(/\{e\}/g, activePlayerMedia.episode || '');
        }
        return formatted.replace(/\/\{s\}\/\{e\}/g, '').replace(/[?&](s|season)=\{s\}&(e|episode)=\{e\}/g, '').replace(/-\{s\}-\{e\}/g, '').replace(/\{s\}/g, '').replace(/\{e\}/g, '').replace(/[?&]$/, '');
    }, [activePlayerMedia, selectedServerId, servers]);

    const closePlayer = () => setActivePlayerMedia(null);

    // Trigger Native Web Casting
    const handleCast = async () => {
        if ('PresentationRequest' in window) {
            try {
                const request = new PresentationRequest([activeUrl]);
                await request.start();
            } catch(e) { alert("Casting cancelled or failed."); }
        } else {
            alert("Your browser does not support casting directly from this iframe.");
        }
    };

    return (
        <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-center items-center animate-in fade-in" onClick={closePlayer}>
            <div className="relative w-full max-w-5xl mx-auto flex flex-col" onClick={e => e.stopPropagation()}>
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 px-4 gap-4">
                    <span className="font-bold text-white text-sm sm:text-base line-clamp-2 drop-shadow-md flex-grow">
                        {activePlayerMedia.title}
                        {activePlayerMedia.type === 'tv' && ` - S${activePlayerMedia.season} E${activePlayerMedia.episode}`}
                    </span>
                    
                    <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                        
                        {/* 1. CAST TO TV BUTTON */}
                        <button onClick={handleCast} className="p-2 rounded-full bg-neutral-900/80 hover:bg-neutral-800 transition-colors text-gray-300 hover:text-white" title="Cast to TV">
                            <Cast size={18} />
                        </button>

                        {/* 2. NEXT EPISODE BUTTON */}
                        {activePlayerMedia.type === 'tv' && (
                            <button onClick={handleNextEpisode} className="flex items-center gap-1.5 text-gray-300 hover:text-white py-1.5 px-3 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-700 transition-colors">
                                <Play size={16} className="text-theme" />
                                <span className="text-xs font-bold">Next Ep</span>
                            </button>
                        )}

                        {/* 3. SERVER MENU */}
                        <div className="relative">
                            <button onClick={() => setShowServerMenu(!showServerMenu)} className="flex items-center gap-2 text-gray-300 hover:text-white py-1.5 px-3 rounded-full bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-700 transition-colors">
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

                        {/* CLOSE BUTTON */}
                        <button onClick={closePlayer} className="text-gray-400 hover:text-white p-1.5 rounded-full bg-neutral-900/80 hover:bg-red-600 transition-colors" title="Close">
                            <X size={24} />
                        </button>
                    </div>
                </div>

                <div className="relative w-full aspect-video bg-neutral-950 rounded-xl overflow-hidden shadow-2xl border border-neutral-800 flex items-center justify-center">
                    {!iframeLoaded && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center z-0 bg-neutral-900">
                            <LoadingSpinner />
                        </div>
                    )}
                    <iframe 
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

window.UIP.PlayerOverlay = PlayerOverlay;
// Remember to keep DetailsModal in this file above PlayerOverlay!
