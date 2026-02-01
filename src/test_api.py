import requests

# 1. The URL of your local server
url = 'http://127.0.0.1:5000/predict_image'

# 2. Open the image file you want to check
# Make sure 'test_image.png' is in the same folder!
image_path = 'test_image.png'

print(f" Sending '{image_path}' to the AI...")

try:
    with open(image_path, 'rb') as img:
        # 3. Send the image to the server
        files = {'file': img}
        response = requests.post(url, files=files)

    # 4. Print the answer
    print("\n--- SERVER RESPONSE ---")
    print(response.json())

except Exception as e:
    print(f"Error: {e}")