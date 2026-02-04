// Handle radio button changes
document.querySelectorAll('input[name="startPageMode"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const specificPageGroup = document.getElementById('specificPageGroup');
        if (this.value === 'specific') {
            specificPageGroup.style.display = 'block';
        } else {
            specificPageGroup.style.display = 'none';
        }
    });
});

document.querySelectorAll('input[name="loadingMode"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const manualWaitGroup = document.getElementById('manualWaitGroup');
        if (this.value === 'manual') {
            manualWaitGroup.style.display = 'block';
        } else {
            manualWaitGroup.style.display = 'none';
        }
    });
});

// Store current scraping state
let isScraping = false;

// Check if scraping is in progress when popup opens
async function checkScrapingState() {
    const result = await chrome.storage.local.get(["isScraping"]);
    if (result.isScraping === true) {
        isScraping = true;  // Set local variable immediately
        const scrapeBtn = document.getElementById("scrape");
        const cancelBtn = document.getElementById("cancel");
        const statusDiv = document.getElementById("status");
        const configGroup = document.querySelector(".config-group");
        const radioLabels = document.querySelectorAll(".radio-label");

        // Show cancel button immediately
        scrapeBtn.style.display = "none";
        cancelBtn.style.display = "inline-block";
        statusDiv.style.display = "block";
        statusDiv.classList.add("recording");
        configGroup.style.opacity = "0.5";
        configGroup.style.pointerEvents = "none";
        radioLabels.forEach(label => {
            label.style.pointerEvents = "none";
        });

        updateStatus('<span class="recording-indicator"></span>Downloading in progress...');
    }
}

// Call check on popup load
checkScrapingState();

// Update UI based on downloading state
async function updateUI(scrapingInProgress) {
    isScraping = scrapingInProgress;
    // Store state in chrome.storage for popup persistence
    await chrome.storage.local.set({ isScraping: scrapingInProgress });

    const scrapeBtn = document.getElementById("scrape");
    const cancelBtn = document.getElementById("cancel");
    const statusDiv = document.getElementById("status");
    const configGroup = document.querySelector(".config-group");
    const radioLabels = document.querySelectorAll(".radio-label");

    if (scrapingInProgress) {
        scrapeBtn.style.display = "none";
        cancelBtn.style.display = "inline-block";
        statusDiv.style.display = "block";
        statusDiv.classList.add("recording");
        // Disable settings
        configGroup.style.opacity = "0.5";
        configGroup.style.pointerEvents = "none";
        radioLabels.forEach(label => {
            label.style.pointerEvents = "none";
        });
    } else {
        scrapeBtn.style.display = "inline-block";
        cancelBtn.style.display = "none";
        statusDiv.style.display = "none";
        statusDiv.classList.remove("recording", "success", "error");
        // Enable settings
        configGroup.style.opacity = "1";
        configGroup.style.pointerEvents = "auto";
        radioLabels.forEach(label => {
            label.style.pointerEvents = "auto";
        });
    }
}

// Update status message with optional type
function updateStatus(message, type = "recording") {
    const statusDiv = document.getElementById("status");
    statusDiv.className = "status " + type;
    statusDiv.innerHTML = message;
}

document.getElementById("scrape").addEventListener("click", async () => {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Get user settings
    const startPageMode = document.querySelector('input[name="startPageMode"]:checked').value;
    const startPageNumber = document.getElementById('startPageNumber').value;
    const loadingMode = document.querySelector('input[name="loadingMode"]:checked').value;
    const waitTime = document.getElementById('waitTime').value;
    const buttonDelay = document.getElementById('buttonDelay').value;

    // Update UI to show downloading in progress
    updateUI(true);
    updateStatus('<span class="recording-indicator"></span>Starting downloader...');

    // Execute content script with settings
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (startPageMode, startPageNumber, loadingMode, waitTime, buttonDelay) => {
            // Store settings in window for content script to access
            window.SCRAPER_SETTINGS = {
                startPageMode: startPageMode,
                startPageNumber: parseInt(startPageNumber),
                loadingMode: loadingMode,
                waitTime: parseInt(waitTime),
                buttonDelay: parseInt(buttonDelay)
            };
        },
        args: [startPageMode, startPageNumber, loadingMode, waitTime, buttonDelay]
    }, () => {
        // Content script is already running from manifest.json, just send the message
        chrome.tabs.sendMessage(tab.id, { type: "START_SCRAPING" });
    });
});

// Cancel button handler
document.getElementById("cancel").addEventListener("click", async () => {
    if (!isScraping) return;

    updateStatus('<span class="recording-indicator"></span>Cancelling...');

    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Send cancel message to content script
    chrome.tabs.sendMessage(tab.id, { type: "CANCEL_SCRAPING" }, (response) => {
        // Reset UI after cancellation
        setTimeout(() => {
            updateUI(false);
            updateStatus("");
        }, 1000);
    });
});

// Listen for status updates from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "SCRAPER_STATUS") {
        updateStatus('<span class="recording-indicator"></span>' + message.status, "recording");
    } else if (message.type === "SCRAPER_COMPLETE") {
        updateStatus("Export completed successfully!", "success");
        setTimeout(() => {
            updateUI(false);
            updateStatus("");
        }, 3000);
    } else if (message.type === "SCRAPER_ERROR") {
        updateStatus("Error: " + message.error, "error");
        setTimeout(() => {
            updateUI(false);
            updateStatus("");
        }, 5000);
    }
});

// Note: Tab update/remove listeners removed to prevent multiple listener issues
// and to allow proper state restoration when popup is reopened during scraping
