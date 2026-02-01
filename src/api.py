from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import requests
from urllib.parse import urlparse
import string
import nltk
from nltk.corpus import stopwords
from nltk.stem.porter import PorterStemmer
import os

# --- NEW IMPORTS FOR OCR ---
import base64
from io import BytesIO
from PIL import Image
import pytesseract

# ---------------------------------------------------------
# ⚠️ TESSERACT CONFIGURATION
# If on Windows, you usually need to uncomment the line below:
# pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
# ---------------------------------------------------------

app = Flask(__name__)
CORS(app)
ps = PorterStemmer()

# --- LOAD AI MODELS ---
try:
    # Ensure these paths are correct relative to api.py
    tfidf = pickle.load(open('../models/vectorizer.pkl', 'rb'))
    model = pickle.load(open('../models/model.pkl', 'rb'))
    print("System: AI Models Loaded Successfully")
except:
    print("System: Warning - AI Models missing. Predictions will fail.")
    tfidf, model = None, None

def transform_text(text):
    text = text.lower()
    text = nltk.word_tokenize(text)
    y = []
    for i in text:
        if i.isalnum():
            y.append(i)
    text = y[:]
    y.clear()
    for i in text:
        if i not in stopwords.words('english') and i not in string.punctuation:
            y.append(ps.stem(i))
    return " ".join(y)

# --- SHARED ANALYSIS FUNCTION (Used by Text and Image) ---
def analyze_content(text):
    if not model: return "Error", "AI model is not loaded"
    
    # If text is empty or too short (gibberish/lines)
    if not text or len(text.strip()) < 5:
        return "Safe", "No readable text found to analyze"

    try:
        # 1. Preprocess
        transformed_text = transform_text(text)
        # 2. Vectorize
        vector_input = tfidf.transform([transformed_text])
        # 3. Predict
        result = model.predict(vector_input)[0]
        
        if result == 1:
            return "Phishing", "Suspicious language detected by AI"
        else:
            return "Safe", "Content appears clean"
    except Exception as e:
        return "Error", str(e)

# --- TUNNEL BLOCKLIST ---
TUNNEL_DOMAINS = [
    "ngrok.io", "ngrok-free.app", "serveo.net", "localxpose.io", 
    "trycloudflare.com", "localtunnel.me", "pagekite.me", "localhost.run", 
    "zrok.io", "pinggy.io", "telebit.io", "bit.ly", "tinyurl.com"
]

def unshorten_url(url):
    try:
        headers = {'User-Agent': 'Mozilla/5.0'}
        # Follow redirects to unmask shorteners
        response = requests.get(url, headers=headers, timeout=2, stream=True)
        return response.url 
    except:
        return url

# --- API ENDPOINTS ---

# 1. LINK SCANNER (Tunnel Check)
@app.route('/scan_link', methods=['POST'])
def scan_link():
    data = request.json
    link = data.get('link', '')
    try:
        final_url = unshorten_url(link)
        domain = urlparse(final_url).netloc.lower()
        
        for tunnel in TUNNEL_DOMAINS:
            if tunnel in domain or tunnel in final_url:
                return jsonify({'prediction': 'SUSPICIOUS', 'reason': f'Tunnel Detected: {tunnel}'})
                
        return jsonify({'prediction': 'Safe', 'reason': 'No hidden tunnels found'})
    except Exception as e:
        return jsonify({'prediction': 'Error', 'reason': str(e)})

# 2. TEXT SCANNER (Email Body / Paragraphs)
@app.route('/predict', methods=['POST'])
def predict():
    data = request.json
    text = data.get('text', '')
    pred, reason = analyze_content(text)
    return jsonify({'prediction': pred, 'reason': reason})

# 3. IMAGE SCANNER (OCR + AI)
@app.route('/scan_image', methods=['POST'])
def scan_image():
    try:
        data = request.json
        image_data = data.get('image', '')

        # Handle Base64 header
        if "," in image_data:
            image_data = image_data.split(",")[1]
        
        # Convert to Image
        img_bytes = base64.b64decode(image_data)
        img = Image.open(BytesIO(img_bytes))

        # Perform OCR (Read Text)
        extracted_text = pytesseract.image_to_string(img)
        print(f"System: OCR Read -> {extracted_text[:60]}...") # Log first 60 chars

        # Analyze the extracted text
        pred, reason = analyze_content(extracted_text)
        
        return jsonify({
            'prediction': pred, 
            'reason': reason,
            'extracted_text': extracted_text[:100] # Return snippet
        })

    except Exception as e:
        print("OCR Error:", e)
        return jsonify({'prediction': 'Error', 'reason': 'Could not process image'})

if __name__ == '__main__':
    # Ensure NLTK data is downloaded
    try:
        nltk.data.find('tokenizers/punkt')
    except LookupError:
        nltk.download('punkt')
        nltk.download('stopwords')
        
    app.run(debug=True, threaded=True)