const { createRoot } = window;

// Wait slightly to guarantee all modules have fully compiled and attached to window.UIP
setTimeout(() => {
    if (window.UIP && window.UIP.App) {
        const root = createRoot(document.getElementById('root'));
        root.render(window.React.createElement(window.UIP.App));
    } else {
        document.getElementById('root').innerHTML = `<div class="flex h-screen items-center justify-center bg-black text-red-500 font-mono text-center px-4">Critical Error: App Component is missing. Make sure your App.jsx file is saved correctly.</div>`;
    }
}, 200);
