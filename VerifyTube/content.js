function notifyBackend() {
    const videoId = new URLSearchParams(window.location.search).get("v");
    if (videoId) {
        fetch('http://localhost:5000/prefetch', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ url: window.location.href })
        }).then(() => console.log("YT Helper: Pre-fetch triggered."));
    }
}

// Trigger on load and on URL changes (since YouTube doesn't full refresh)
let lastUrl = location.href;
new MutationObserver(() => {
    if (location.href !== lastUrl) {
        lastUrl = location.href;
        notifyBackend();
    }
}).observe(document, {subtree: true, childList: true});

notifyBackend();