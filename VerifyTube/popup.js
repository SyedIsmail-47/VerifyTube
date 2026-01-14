document.addEventListener('DOMContentLoaded', async () => {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url.includes("youtube.com/watch")) {
        document.getElementById('videoDashboard').style.display = 'none';
        document.getElementById('noVideo').style.display = 'block';
        return;
    }

    const videoTitle = tab.title.replace(" - YouTube", "");
    document.getElementById('displayTitle').innerText = videoTitle;

    const sumBtn = document.getElementById('sumBtn');
    const clickBtn = document.getElementById('clickBtn');
    const loader = document.getElementById('loader');

    try {
        const checkRes = await fetch('http://localhost:5000/prefetch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: tab.url })
        });
        const status = await checkRes.json();
        console.log(status)

        if (!status.success) {
            // Disable buttons and show error
            sumBtn.disabled = true;
            clickBtn.disabled = true;
            sumBtn.style.opacity = "0.5";
            clickBtn.style.opacity = "0.5";

            const errorMsg = document.createElement('div');
            errorMsg.style.color = "var(--danger)";
            errorMsg.style.marginTop = "10px";
            errorMsg.style.textAlign = "center";
            errorMsg.style.fontSize = "12px";
            errorMsg.innerText = "⚠️ Transcript unavailable for this video.";
            document.querySelector('.btn-group').appendChild(errorMsg);
        }
    } catch (err) {
        console.error("Could not connect to backend server.");
    }

    // Helper to toggle loading UI
    const setUIState = (isLoading) => {
        loader.style.display = isLoading ? 'block' : 'none';
        sumBtn.disabled = isLoading;
        clickBtn.disabled = isLoading;
        if (isLoading) {
            document.getElementById('summaryResult').style.display = 'none';
            document.getElementById('clickbaitResult').style.display = 'none';
        }
    };

    // Summarize Logic
    sumBtn.onclick = async () => {
        setUIState(true);
        try {
            const res = await fetch('http://localhost:5000/summarize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: tab.url })
            });
            const data = await res.json();

            const resultEl = document.getElementById('summaryResult');
            resultEl.innerText = data.result || data.error;
            resultEl.style.display = 'block';
        } catch (err) {
            alert("Error connecting to Python backend. Is it running?");
        } finally {
            setUIState(false);
        }
    };

    // Clickbait Logic
    clickBtn.onclick = async () => {
        setUIState(true);
        try {
            const res = await fetch('http://localhost:5000/clickbait', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: tab.url, title: videoTitle })
            });

            const data = await res.json();
            let rawText = data.result;

            // 1. Clean the string: Remove markdown code blocks if they exist
            // This regex looks for ```json ... ``` or just ``` ... ```
            const jsonString = rawText.replace(/```json|```/g, "").trim();

            try {
                // 2. Parse the cleaned string into a JSON object
                const parsedData = JSON.parse(jsonString);

                // 3. Extract the data accurately
                const rating = parsedData.rating || "N/A";
                const explanation = parsedData.explanation || "No explanation provided.";

                // 4. Update the UI
                document.getElementById('ratingVal').innerText = rating;
                document.getElementById('explanationText').innerText = explanation;

                // Adjust circle color based on rating severity
                const ratingCircle = document.getElementById('ratingVal');
                if (rating >= 7) {
                    ratingCircle.style.background = "var(--danger)";
                } else if (rating >= 4) {
                    ratingCircle.style.background = "#fbbc04"; // Yellow/Orange
                } else {
                    ratingCircle.style.background = "var(--secondary)";
                }

            } catch (parseError) {
                console.error("JSON Parsing failed, falling back to regex", parseError);
                // Fallback: If AI fails to give valid JSON, use regex as a backup
                const ratingMatch = rawText.match(/"rating":\s*(\d+)/) || rawText.match(/\d+/);
                document.getElementById('ratingVal').innerText = ratingMatch ? ratingMatch[1] || ratingMatch[0] : "N/A";
                document.getElementById('explanationText').innerText = rawText;
            }

            document.getElementById('clickbaitResult').style.display = 'block';

        } catch (err) {
            alert("Error connecting to backend.");
            console.error(err);
        } finally {
            setUIState(false);
        }
    };

    document.getElementById('seeMoreBtn').onclick = () => {
        const text = document.getElementById('explanationText');
        text.style.display = text.style.display === 'none' ? 'block' : 'none';
    };
});