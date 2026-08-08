const { useState, useEffect, useContext, useCallback } = React;
const { Star, Play, Plus, Check, Info, ChevronLeft, ChevronRight, Sparkles } = window.LucideIcons;

const HeroBanner = ({ type }) => {
    const { AppContext } = window.UIP;
    const { tmdbKey, dbLanguage, hideAdult, favorites, toggleFavorite, openDetails, favoriteGenre } = useContext(AppContext);
    
    const [items, setItems] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [touchStartX, setTouchStartX] = useState(null);
    const [error, setError] = useState(false);
    
    useEffect(() => {
        let endpoint = `/trending/${type}/day`;
        
        // If the user has a watch history, fetch personalized recommendations
        if (favoriteGenre) { 
            endpoint = `/discover/${type}?with_genres=${favoriteGenre}&sort_by=popularity.desc`; 
        }

        // FIX: Ensure we use '&' if the endpoint already contains a '?' for query parameters
        const separator = endpoint.includes('?') ? '&' : '?';
        const fetchUrl = `https://api.themoviedb.org/3${endpoint}${separator}api_key=${tmdbKey}&language=${dbLanguage}`;

        fetch(fetchUrl)
            .then(res => {
                if (!res.ok) throw new Error("TMDB API Error");
                return res.json();
            })
            .then(data => {
                const validList = (data.results || [])
                    .filter(i => (hideAdult ? !i.adult : true) && i.backdrop_path && i.overview)
                    .slice(0, 10);
                
                setItems(validList);
                setError(false);
            })
            .catch(err => {
                console.error("Hero Banner failed to load:", err);
                setError(true);
            });
            
    }, [type, tmdbKey, dbLanguage, hideAdult, favoriteGenre]);

    const nextSlide = useCallback(() => setCurrentIndex(p => (p + 1) % items.length), [items.length]);
    const prevSlide = useCallback(() => setCurrentIndex(p => (p - 1 + items.length) % items.length), [items.length]);

    // Auto-rotate every 5 seconds
    useEffect(() => {
        if (items.length <= 1) return;
        const timer = setInterval(nextSlide, 5000); 
        return () => clearInterval(timer);
    }, [items, nextSlide]);

    // Drag / Swipe Logic
    const handleDragStart = (e) => setTouchStartX(e.type.includes('mouse') ? e.pageX : e.touches[0].clientX);
    const handleDragEnd = (e) => {
        if (touchStartX === null) return;
        const touchEndX = e.type.includes('mouse') ? e.pageX : e.changedTouches[0].clientX;
        const diff = touchStartX - touchEndX;
        if (diff > 50) nextSlide();
        if (diff < -50) prevSlide();
        setTouchStartX(null);
    };

    if (error) return <div className="h-[38vh] md:h-[45vh] w-full bg-neutral-900 flex items-center justify-center text-gray-500 text-xs">Unable to load recommendations.</div>;
    if (items.length === 0) return <div className="h-[38vh] md:h-[45vh] w-full bg-neutral-900 animate-pulse"></div>;
    
    const heroItem = items[currentIndex];
    const isFav = favorites.some(f => f.id === heroItem.id);

    return (
        <div 
            className="relative w-full h-[38vh] md:h-[45vh] flex flex-col justify-end pb-8 overflow-hidden group cursor-grab active:cursor-grabbing"
            onMouseDown={handleDragStart} onMouseUp={handleDragEnd} onMouseLeave={() => setTouchStartX(null)}
            onTouchStart={handleDragStart} onTouchEnd={handleDragEnd}
        >
            {favoriteGenre && (
                <div className="absolute top-4 right-4 z-20 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-amber-400 flex items-center gap-1.5 shadow-lg pointer-events-none">
                    <Sparkles size={12}/> Recommended for You
                </div>
            )}

            <div className="absolute inset-0 z-0 bg-neutral-900 pointer-events-none">
                {items.map((item, index) => (
                    <img 
                        key={item.id}
                        src={`https://image.tmdb.org/t/p/original${item.backdrop_path || item.poster_path}`} 
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${index === currentIndex ? 'opacity-100' : 'opacity-0'}`} 
                        draggable="false"
                        alt={item.title || item.name}
                    />
                ))}
                <div className="absolute inset-0 hero-gradient"></div>
            </div>

            <button onClick={(e) => { e.stopPropagation(); prevSlide(); }} className="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block hover:bg-black/80"><ChevronLeft size={24}/></button>
            <button onClick={(e) => { e.stopPropagation(); nextSlide(); }} className="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block hover:bg-black/80"><ChevronRight size={24}/></button>

            <div className="relative z-10 px-4 sm:px-8 flex flex-col items-center text-center space-y-3 pointer-events-none">
                <h1 className="text-2xl md:text-4xl font-extrabold text-white drop-shadow-lg">{heroItem.title || heroItem.name}</h1>
                <div className="flex items-center gap-2 text-[10px] sm:text-xs font-semibold text-gray-300">
                    <span className="text-green-500 font-bold">{Math.round((heroItem.vote_average || 0) * 10)}% Match</span>
                    <span className="flex items-center gap-1 text-amber-400"><Star size={10} className="fill-amber-400"/> {heroItem.vote_average ? heroItem.vote_average.toFixed(1) : 'NR'}</span>
                    <span>{(heroItem.release_date || heroItem.first_air_date || '').substring(0,4)}</span>
                    <span className="border border-gray-600 px-1 rounded text-[9px]">HD</span>
                </div>
                
                <div className="flex items-center justify-center gap-4 w-full max-w-sm mt-1 pointer-events-auto">
                    <button onClick={(e) => { e.stopPropagation(); toggleFavorite(heroItem); }} className="flex flex-col items-center gap-1 text-gray-300 hover:text-theme transition-colors">
                        {isFav ? <Check size={20} className="text-theme"/> : <Plus size={20} />}
                        <span className="text-[10px] font-medium">Watchlist</span>
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); openDetails(heroItem); }} className="flex-1 flex items-center justify-center gap-2 bg-white text-black py-2 rounded font-bold hover:bg-gray-200 transition-colors shadow-lg">
                        <Play size={18} className="fill-black" /> Play
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); openDetails(heroItem); }} className="flex flex-col items-center gap-1 text-gray-300 hover:text-white transition-colors">
                        <Info size={20} />
                        <span className="text-[10px] font-medium">Info</span>
                    </button>
                </div>
                
                <div className="flex gap-1.5 mt-2 pt-1 pointer-events-auto">
                    {items.map((_, idx) => (
                        <button key={idx} onClick={(e) => { e.stopPropagation(); setCurrentIndex(idx); }} className={`h-1 rounded-full transition-all duration-300 ${idx === currentIndex ? 'w-5 bg-theme' : 'w-1.5 bg-gray-600 hover:bg-gray-400'}`}></button>
                    ))}
                </div>
            </div>
        </div>
    );
};

window.UIP.HeroBanner = HeroBanner;
