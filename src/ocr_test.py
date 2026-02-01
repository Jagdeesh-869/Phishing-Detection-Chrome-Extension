import pytesseract
from PIL import Image

# 1. Connect Python to the Tesseract tool you just installed
# We use the exact path you just verified in the terminal
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

def scan_image(image_path):
    print(f"Scanning '{image_path}'...")
    try:
        # 2. Open the image file
        img = Image.open(image_path)
        
        # 3. Extract text
        text = pytesseract.image_to_string(img)
        
        print("--- RESULT ---")
        if text.strip():
            return text
        else:
            return "No text found. Try a clearer image."
            
    except Exception as e:
        return f"Error: {e}"

# This part runs when you start the file
if __name__ == "__main__":
    # Ensure you have a file named 'test_image.png' in the same folder!
    print(scan_image("test_image.png"))