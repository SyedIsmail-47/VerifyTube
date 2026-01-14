from flask import Flask, request, jsonify
from flask_cors import CORS
from youtube_transcript_api import YouTubeTranscriptApi
import google.generativeai as genai
import re
import os
from dotenv import load_dotenv

app = Flask(__name__)
CORS(app)

api_key = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=api_key)
model = genai.GenerativeModel('gemini-2.5-flash')

# In-memory storage for transcripts
transcript_cache = {}

def extract_id(url):
    match = re.search(r"(?:v=|\/)([0-9A-Za-z_-]{11}).*", url)
    return match.group(1) if match else None

@app.route('/prefetch', methods=['POST'])
def prefetch():
    data = request.json
    video_id = extract_id(data.get('url'))
    print("1")
    
    if not video_id:
        print("2")
        return jsonify({"success": False, "error": "Invalid Video ID"}), 400

    try:
        transcript_list = YouTubeTranscriptApi.fetch_transcript(video_id)
        transcript_text = " ".join([entry.text for entry in transcript_list])
        transcript_cache[video_id] = transcript_text
        print("3")
        return jsonify({"success": True, "cached": True})
    except Exception as e:
        # Save the specific error (e.g., TranscriptsDisabled)
        transcript_cache[video_id] = f"UNAVAILABLE: {str(e)}"
        print("4")
        return jsonify({"success": False, "cached": False, "error": "Transcript not available"})

@app.route('/summarize', methods=['POST'])
def handle_summary():
    data = request.json
    video_id = extract_id(data.get('url'))
    
    # Retrieve from cache
    transcript = transcript_cache.get(video_id)
    
    if not transcript:
        return jsonify({"result": "No transcript pre-fetched. Please refresh the page."}), 404
    if transcript.startswith("ERROR:"):
        return jsonify({"result": "Transcript unavailable for this video (Captions might be disabled)."}), 400

    prompt = f"Summarize this video transcript professionally in bullet points:\n\n{transcript[:10000]}"
    response = model.generate_content(prompt)
    return jsonify({"result": response.text})

@app.route('/clickbait', methods=['POST'])
def handle_clickbait():
    data = request.json
    print(f"\n--- DEBUG: Incoming Clickbait Check: {data} ---")
    
    video_id = extract_id(data.get('url'))
    title = data.get('title', 'No Title Provided')
    transcript = transcript_cache.get(video_id)
    
    prompt = f"""
    Analyze this video for clickbait:
    Title: {title}
    Transcript Excerpt: {transcript[:5000] if transcript else 'No transcript available'}
    
    Provide a JSON response with:
    1. "rating": A number from 1-10.
    2. "explanation": A detailed reason why you gave this rating.
    """
    
    print("--- DEBUG: Sending Clickbait Prompt to Gemini ---")
    response = model.generate_content(prompt)
    
    return {"result": response.text}

if __name__ == '__main__':
    app.run(port=5000, debug=True)