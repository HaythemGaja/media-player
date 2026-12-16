const { useState, useEffect, useContext, useCallback } = React;
const { Star, Play, Plus, Check, Info, ChevronLeft, ChevronRight, Sparkles } = window.LucideIcons;

const HeroBanner = ({ type }) => {
    const { AppContext } = window.UIP;
    const { tmdbKey, dbLanguage, hideAdult, favorites, toggleFavorite, openDetails } = useContext(AppContext);
    
    const [items, setItems] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [touchStartX, setTouchStartX] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        // FIXED: Strictly fetch trending so the API never returns empty/black screens
        const endpoint = `/trending/${type}/day`;
        fetch(`https://api.themoviedb.org/3${endpoint}?api_key=${tmdbKey}&language=${dbLanguage}`)
            .then(res => { if (!res.ok) throw new Error(`HTTP Error ${res.status}`); return res.json(); }).then(data => {
                const validList = (data.results || []).filter(i => (hideAdult ? !i.adult : true) && i.backdrop_path && i.overview).slice(0, 10);
                setItems(validList);
            }).catch(e => { console.error("Banner fetch error", e); setFailed(true); });
    }, [type, tmdbKey, dbLanguage, hideAdult]);

    const nextSlide = useCallback(() => setCurrentIndex(p => (p + 1) % items.length), [items.length]);
    const prevSlide = useCallback(() => setCurrentIndex(p => (p - 1 + items.length) % items.length), [items.length]);

    useEffect(() => {
        if (items.length <= 1) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const timer = setInterval(nextSlide, 6000); 
        return () => clearInterval(timer);
    }, [items, nextSlide]);

    const handleDragStart = (e) => setTouchStartX(e.type.includes('mouse') ? e.pageX : e.touches[0].clientX);
    const handleDragEnd = (e) => {
        if (touchStartX === null) return;
        const touchEndX = e.type.includes('mouse') ? e.pageX : e.changedTouches[0].clientX;
        const diff = touchStartX - touchEndX;
        if (diff > 50) nextSlide();
        if (diff < -50) prevSlide();
        setTouchStartX(null);
    };

    if (items.length === 0) return failed ? null : <div className="h-[38vh] md:h-[45vh] w-full bg-neutral-900 animate-pulse"></div>;

    const activeIndex = currentIndex % items.length;
    const heroItem = items[activeIndex];
    const isFav = favorites.some(f => f.id === heroItem.id);

    return (
        <div className="relative w-full h-[38vh] md:h-[45vh] flex flex-col justify-end pb-8 overflow-hidden group cursor-grab active:cursor-grabbing" onMouseDown={handleDragStart} onMouseUp={handleDragEnd} onMouseLeave={() => setTouchStartX(null)} onTouchStart={handleDragStart} onTouchEnd={handleDragEnd}>
            <div className="absolute top-4 right-4 z-20 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold text-white flex items-center gap-1.5 shadow-lg pointer-events-none uppercase tracking-widest border border-white/10">
                Trending {type === 'tv' ? 'Shows' : 'Movies'}
            </div>

            <div className="absolute inset-0 z-0 bg-neutral-900 pointer-events-none">
                {items.map((item, index) => {
                    const nearActive = index === activeIndex || index === (activeIndex + 1) % items.length || index === (activeIndex + items.length - 1) % items.length;
                    return <img key={item.id} src={nearActive ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path || item.poster_path}` : undefined} alt="" className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${index === activeIndex ? 'opacity-100' : 'opacity-0'}`} draggable="false" />;
                })}
                <div className="absolute inset-0 hero-gradient"></div>
            </div>

            <button onClick={(e) => { e.stopPropagation(); prevSlide(); }} aria-label="Previous slide" className="absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hidden sm:block hover:bg-black/80"><ChevronLeft size={24}/></button>
            <button onClick={(e) => { e.stopPropagation(); nextSlide(); }} aria-label="Next slide" className="absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-black/50 p-2 rounded-full text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hidden sm:block hover:bg-black/80"><ChevronRight size={24}/></button>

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
                    <button onClick={(e) => { e.stopPropagation(); openDetails(heroItem); }} className="flex flex-col items-center gap-1 text-gray-300 hover:text-white transition-colors px-2">
                        <Info size={20} />
                        <span className="text-[10px] font-medium">Info</span>
                    </button>
                </div>
                
                <div className="flex gap-1.5 mt-2 pt-1 pointer-events-auto">
                    {items.map((item, idx) => (
                        <button key={idx} aria-label={`Go to slide ${idx + 1}: ${item.title || item.name}`} aria-current={idx === activeIndex ? 'true' : undefined} onClick={(e) => { e.stopPropagation(); setCurrentIndex(idx); }} className="p-2.5 flex items-center justify-center"><span className={`h-1 rounded-full transition-all duration-300 ${idx === activeIndex ? 'w-5 bg-theme' : 'w-1.5 bg-gray-600 hover:bg-gray-400'}`}></span></button>
                    ))}
                </div>
            </div>
        </div>
    );
};

window.UIP.HeroBanner = HeroBanner;
