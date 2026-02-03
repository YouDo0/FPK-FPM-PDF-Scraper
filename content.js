// Listen for start scraping message
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "START_SCRAPING") {
        startDownloading();
        sendResponse({ status: "Download started" });
    } else if (message.type === "CANCEL_SCRAPING") {
        window.CANCELLED = true;
        sendResponse({ status: "Cancellation received" });
    }
    return true;
});

async function startDownloading() {
    // Get settings from window (set by popup.js)
    const settings = window.SCRAPER_SETTINGS || {
        loadingMode: 'auto',
        waitTime: 3000,
        buttonDelay: 500
    };

    // Global flag for cancellation
    window.CANCELLED = false;

    // Send status update to popup
    const sendStatus = (message) => {
        chrome.runtime.sendMessage({
            type: "SCRAPER_STATUS",
            status: message
        });
    };

    function findNextButton() {
        return document.querySelector("button.p-paginator-next");
    }

    async function waitForPageLoad(timeout = 30000) {
        const startTime = Date.now();

        return new Promise((resolve) => {
            const interval = setInterval(() => {
                const loading = document.querySelector("div.p-datatable-loading-overlay");
                const stillLoading = loading && loading.offsetParent !== null;

                if (!stillLoading) {
                    clearInterval(interval);
                    resolve(true);
                }

                if (Date.now() - startTime > timeout) {
                    clearInterval(interval);
                    console.warn("⚠️ Timeout: halaman masih loading, lanjut download yang ada.");
                    resolve(false);
                }
            }, 500);
        });
    }

    let stop = false;
    let page = 1;
    let totalDownloaded = 0;

    try {
        sendStatus("Initializing downloader...");

        while (!stop && !window.CANCELLED) {
            // Check for cancellation
            if (window.CANCELLED) {
                sendStatus("Download cancelled");
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            sendStatus(`Processing page ${page}...`);

            const loaded = await waitForPageLoad(30000);
            if (!loaded) {
                sendStatus("Page load timeout, stopping...");
                stop = true;
                break;
            }

            // Check for cancellation after page load
            if (window.CANCELLED) {
                sendStatus("Download cancelled");
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            // Find all download buttons with specific classes
            const downloadButtons = document.querySelectorAll(".p-element.p-ripple.mr-1.p-button-danger.m-1.p-button.p-button-icon-only.ng-star-inserted");

            if (downloadButtons.length === 0) {
                sendStatus(`No download buttons found on page ${page}`);
            } else {
                sendStatus(`Found ${downloadButtons.length} download button(s) on page ${page}...`);
            }

            // Click each download button with a delay
            for (let i = 0; i < downloadButtons.length; i++) {
                if (window.CANCELLED) {
                    sendStatus("Download cancelled");
                    chrome.runtime.sendMessage({
                        type: "SCRAPER_COMPLETE",
                        cancelled: true
                    });
                    return;
                }

                const button = downloadButtons[i];
                sendStatus(`Downloading file ${totalDownloaded + i + 1} from page ${page}...`);

                // Simulate human-like click interaction
                button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
                await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 50));
                button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
                button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

                // Remove button from DOM to prevent re-clicking on next page
                button.remove();

                // Wait a bit between clicks to avoid overwhelming the browser
                await new Promise(resolve => setTimeout(resolve, settings.buttonDelay));
            }

            totalDownloaded += downloadButtons.length;
            sendStatus(`Downloaded ${totalDownloaded} file(s) from ${page} page(s)`);

            const nextBtn = findNextButton();

            if (!nextBtn || nextBtn.disabled) {
                sendStatus("Last page reached");
                stop = true;
                break;
            }

            // Check for cancellation before clicking next
            if (window.CANCELLED) {
                sendStatus("Download cancelled");
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            // Simulate human-like click for next button
            nextBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
            await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 50));
            nextBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
            nextBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
            page += 1;
        }

        if (!window.CANCELLED) {
            sendStatus(`Download completed! Total files downloaded: ${totalDownloaded}`);
            chrome.runtime.sendMessage({
                type: "SCRAPER_COMPLETE",
                totalDownloaded: totalDownloaded
            });
        }
    } catch (error) {
        sendStatus(`Error: ${error.message}`);
        chrome.runtime.sendMessage({
            type: "SCRAPER_ERROR",
            error: error.message
        });
    }
}
