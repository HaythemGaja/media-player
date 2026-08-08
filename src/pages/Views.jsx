// Find this block in src/pages/Views.jsx and replace it

const MoviesView = () => {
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
