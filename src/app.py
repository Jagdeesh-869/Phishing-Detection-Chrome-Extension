from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
from urllib.parse import urlparse

app = Flask(__name__)
CORS(app)

# CONFIGURATION
TUNNEL_DOMAINS = [
    "ngrok.io", "ngrok-free.app", "serveo.net", "localxpose.io", 
    "trycloudflare.com", "localtunnel.me", "pagekite.me", "bit.ly" # bit.ly included to force-test unwrapping
]

def unshorten_url(url):
    try:
        headers = {'User-Agent': 'Mozilla/5.0'}
        response = requests.get(url, headers=headers, timeout=2, stream=True)
        return response.url 
    except:
        return url

@app.route('/scan_link', methods=['POST'])
def scan_link():
    data = request.json
    link = data.get('link', '')
    
    try:
        # 1. Unmask
        final_url = unshorten_url(link)
        
        # 2. Check Tunnels
        domain = urlparse(final_url).netloc
        for tunnel in TUNNEL_DOMAINS:
            if tunnel in domain or tunnel in final_url:
                # THIS EXACT SPELLING IS KEY
                return jsonify({'prediction': 'SUSPICIOUS', 'reason': f'Tunnel detected: {tunnel}'})

        return jsonify({'prediction': 'Safe', 'reason': 'No threats found'})

    except Exception as e:
        return jsonify({'prediction': 'Error', 'reason': str(e)})

if __name__ == '__main__':
    app.run(debug=True, threaded=True)