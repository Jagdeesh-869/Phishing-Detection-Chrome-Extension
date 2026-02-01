// extension/content.js

// =========================================================
// 1. TOOLTIP UI SETUP (Clean - No Icons)
// =========================================================
const tooltip = document.createElement("div");
Object.assign(tooltip.style, {
    position: "fixed",
    backgroundColor: "#222", // Dark background
    color: "#fff",
    padding: "12px",
    borderRadius: "6px",
    zIndex: "1000000",
    display: "none",
    border: "1px solid #444",
    fontFamily: "Segoe UI, Arial, sans-serif",
    boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
    maxWidth: "350px",
    pointerEvents: "none",
    lineHeight: "1.4",
    fontSize: "13px"
});
document.body.appendChild(tooltip);

let timer;
let currentElement = null;

// Helper to show tooltip
function showTooltip(x, y, title, subtitle, isBad, type) {
    tooltip.style.display = "block";
    tooltip.style.left = (x + 15) + "px";
    tooltip.style.top = (y + 15) + "px";
    
    // Bright Green (#00C851) or Red (#ff4444)
    const color = isBad ? "#ff4444" : "#00C851"; 

    tooltip.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:5px;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #555; padding-bottom:5px; margin-bottom:2px;">
                <strong style="color:${color}; font-size:14px; letter-spacing:0.5px; text-transform:uppercase;">
                    ${title}
                </strong>
                <span style="font-size:10px; background:#333; color:#ccc; padding:2px 6px; border-radius:4px;">${type}</span>
            </div>
            <span style="color:#eee;">${subtitle}</span>
        </div>
    `;
}

// =========================================================
// 2. MAIN EVENT LISTENER
// =========================================================
document.addEventListener("mouseover", (event) => {
    const target = event.target;

    // A. IMAGE DETECTION
    if (target.tagName === "IMG") {
        if (target.width > 40 && target.height > 40) {
            handleImageHover(event, target);
            return;
        }
    }

    // B. LINK DETECTION (Inside Email)
    const linkNode = target.closest("a");
    if (linkNode && linkNode.href && linkNode.href.startsWith("http")) {
        if (!linkNode.href.includes("mail.google.com") && !linkNode.href.includes("#")) {
            if (target.tagName !== "IMG") {
                handleLinkHover(event, linkNode);
                return;
            }
        }
    }

    // C. TEXT ROW DETECTION (Inbox & Body)
    const rowNode = target.closest("tr") || target.closest("p") || target.closest("span[data-legacy-message-id]");
    if (rowNode) {
        const text = rowNode.innerText.trim();
        // Limit 10 chars so even short emails are scanned
        if (text.length > 10 && target.tagName !== "IMG" && !linkNode) { 
            handleTextHover(event, rowNode, text, "Text Scanner");
            return;
        }
    }
});

// =========================================================
// 3. LOGIC HANDLERS
// =========================================================

// --- HANDLER A: IMAGE SCANNER ---
function handleImageHover(event, imgNode) {
    if (currentElement === imgNode && tooltip.style.display === "block") return;
    currentElement = imgNode;
    
    // Normal cursor while waiting
    imgNode.style.setProperty("cursor", "wait", "important");

    if (imgNode.dataset.scanned === "true") {
        const isBad = imgNode.dataset.isDangerous === "true";
        showTooltip(event.clientX, event.clientY, imgNode.dataset.prediction, imgNode.dataset.reason, isBad, "Image Scanner");
        imgNode.style.setProperty("cursor", isBad ? "not-allowed" : "default", "important");
        return;
    }

    clearTimeout(timer);
    timer = setTimeout(() => {
        showTooltip(event.clientX, event.clientY, "Scanning...", "Analyzing visual content...", false, "Image Scanner");

        let payload = "";
        try {
            // Try reading pixels first
            const canvas = document.createElement("canvas");
            canvas.width = imgNode.naturalWidth || imgNode.width;
            canvas.height = imgNode.naturalHeight || imgNode.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(imgNode, 0, 0);
            payload = canvas.toDataURL("image/png");
        } catch (e) {
            // If browser blocks access, send URL instead
            payload = imgNode.src; 
        }

        fetch("http://127.0.0.1:5000/scan_image", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: payload })
        })
        .then(res => {
            if (!res.ok) throw new Error("Server Error");
            return res.json();
        })
        .then(data => {
            const isDangerous = data.prediction === "Phishing";
            imgNode.dataset.scanned = "true";
            imgNode.dataset.prediction = data.prediction;
            imgNode.dataset.reason = data.reason;
            imgNode.dataset.isDangerous = isDangerous;

            showTooltip(event.clientX, event.clientY, data.prediction, data.reason, isDangerous, "Image Scanner");

            if (isDangerous) {
                imgNode.style.border = "6px solid red";
                imgNode.style.setProperty("cursor", "not-allowed", "important");
            } else {
                imgNode.style.border = "4px solid #00C851"; // Green border
                imgNode.style.setProperty("cursor", "default", "important");
            }
        })
        .catch(err => {
            console.error(err);
            showTooltip(event.clientX, event.clientY, "Server Offline", "Is api.py running?", true, "Error");
            imgNode.style.setProperty("cursor", "help", "important");
        });
    }, 800);
}

// --- HANDLER B: LINK SCANNER ---
function handleLinkHover(event, linkNode) {
    if (currentElement === linkNode && tooltip.style.display === "block") return;
    currentElement = linkNode;
    
    // Progress cursor for loading
    linkNode.style.setProperty("cursor", "progress", "important");

    if (linkNode.dataset.scanned === "true") {
        const isBad = linkNode.dataset.isDangerous === "true";
        showTooltip(event.clientX, event.clientY, linkNode.dataset.prediction, linkNode.dataset.reason, isBad, "Link Guard");
        linkNode.style.setProperty("cursor", isBad ? "not-allowed" : "pointer", "important");
        return;
    }

    clearTimeout(timer);
    timer = setTimeout(() => {
        showTooltip(event.clientX, event.clientY, "Scanning Link...", "Checking destination...", false, "Link Guard");
        
        fetch("http://127.0.0.1:5000/scan_link", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ link: linkNode.href })
        })
        .then(res => res.json())
        .then(data => {
            const pred = data.prediction.toUpperCase();
            const isDangerous = (pred === "SUSPICIOUS" || pred === "DANGEROUS");

            linkNode.dataset.scanned = "true";
            linkNode.dataset.prediction = pred;
            linkNode.dataset.reason = data.reason;
            linkNode.dataset.isDangerous = isDangerous;

            showTooltip(event.clientX, event.clientY, pred, data.reason, isDangerous, "Link Guard");

            if (isDangerous) {
                linkNode.style.backgroundColor = "rgba(255,0,0,0.2)";
                linkNode.style.borderBottom = "3px solid red";
                linkNode.style.setProperty("cursor", "not-allowed", "important"); 
                
                linkNode.addEventListener("click", (e) => {
                    e.preventDefault(); e.stopPropagation();
                    alert("SECURITY BLOCK: Tunnel Detected.\n\n" + data.reason);
                }, {capture: true});
            } else {
                // VISIBLE GREEN HIGHLIGHT FOR SAFE LINKS
                linkNode.style.backgroundColor = "rgba(0, 200, 81, 0.2)"; 
                linkNode.style.borderBottom = "2px solid #00C851"; 
                linkNode.style.setProperty("cursor", "pointer", "important");
            }
        })
        .catch(err => {
            showTooltip(event.clientX, event.clientY, "Server Offline", "Is api.py running?", true, "Error");
        });
    }, 300);
}

// --- HANDLER C: TEXT SCANNER ---
function handleTextHover(event, element, text, label) {
    if (currentElement === element && tooltip.style.display === "block") return;
    currentElement = element;
    
    // Normal cursor
    element.style.setProperty("cursor", "default", "important");

    if (element.dataset.scanned === "true") {
        const isBad = element.dataset.isDangerous === "true";
        showTooltip(event.clientX, event.clientY, element.dataset.prediction, element.dataset.reason, isBad, label);
        return;
    }

    clearTimeout(timer);
    timer = setTimeout(() => {
        fetch("http://127.0.0.1:5000/predict", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text })
        })
        .then(res => res.json())
        .then(data => {
            const isDangerous = data.prediction === "Phishing";

            element.dataset.scanned = "true";
            element.dataset.prediction = data.prediction;
            element.dataset.reason = data.reason;
            element.dataset.isDangerous = isDangerous;
            
            showTooltip(event.clientX, event.clientY, data.prediction, data.reason, isDangerous, label);

            if (isDangerous) {
                // RED ALERT
                element.style.backgroundColor = "rgba(255, 0, 0, 0.1)"; 
                element.style.borderLeft = "6px solid red";
            } else {
                // GREEN SAFE (Fully Visible)
                element.style.backgroundColor = "rgba(0, 200, 81, 0.15)"; 
                element.style.borderLeft = "6px solid #00C851"; 
            }
        })
        .catch(err => {
             // Silently fail for text to avoid spamming user
        });
    }, 600);
}

// 4. RESET
document.addEventListener("mouseout", (event) => {
    const target = event.target;
    if (target.tagName === "IMG" || target.closest("a") || target.closest("tr") || target.closest("p")) {
        clearTimeout(timer);
        tooltip.style.display = "none";
        currentElement = null;
    }
});