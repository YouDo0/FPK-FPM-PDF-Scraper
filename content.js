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
        startPageMode: 'current',
        startPageNumber: 1,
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

    function findPrevButton() {
        return document.querySelector("button.p-paginator-prev");
    }

    // Get current page number from paginator
    function getCurrentPageNumber() {
        // Try to find page info in various formats
        const pageInfoSelectors = [
            ".p-paginator-pages .p-paginator-page.p-paginator-page-current",
            ".p-paginator-current",
            "span.p-paginator-page.p-highlight"
        ];

        for (const selector of pageInfoSelectors) {
            const element = document.querySelector(selector);
            if (element) {
                const pageNum = parseInt(element.textContent.trim());
                if (!isNaN(pageNum)) {
                    return pageNum;
                }
            }
        }

        // Alternative: find all page numbers and get the highlighted one
        const pageElements = document.querySelectorAll(".p-paginator-page");
        for (const el of pageElements) {
            if (el.classList.contains("p-highlight") || el.classList.contains("p-paginator-page-current")) {
                const pageNum = parseInt(el.textContent.trim());
                if (!isNaN(pageNum)) {
                    return pageNum;
                }
            }
        }

        return 1; // Default to page 1 if not found
    }

    // Navigate to specific page using previous/next buttons
    async function navigateToPage(targetPageNumber) {
        const currentPage = getCurrentPageNumber();
        sendStatus(`Current page: ${currentPage}, Target page: ${targetPageNumber}`);

        if (currentPage === targetPageNumber) {
            sendStatus("Already on target page, starting download...");
            return true;
        }

        const pageDiff = targetPageNumber - currentPage;
        const direction = pageDiff > 0 ? "next" : "prev";
        const steps = Math.abs(pageDiff);

        sendStatus(`Navigating ${steps} page(s) ${direction}...`);

        for (let i = 0; i < steps; i++) {
            if (window.CANCELLED) {
                return false;
            }

            const btn = direction === "next" ? findNextButton() : findPrevButton();

            if (!btn || btn.disabled) {
                sendStatus(`Cannot navigate ${direction}. Button not found or disabled.`);
                return false;
            }

            // Click the navigation button
            btn.click();

            // Wait for page to load
            await new Promise(resolve => setTimeout(resolve, settings.buttonDelay));
            await waitForPageLoad(30000);
        }

        sendStatus(`Successfully navigated to page ${targetPageNumber}`);
        return true;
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

    async function waitForSpinnerToAppear(timeout = 5000) {
        const startTime = Date.now();

        return new Promise((resolve) => {
            const interval = setInterval(() => {
                const loading = document.querySelector("div.p-datatable-loading-overlay");
                const isLoading = loading && loading.offsetParent !== null;

                if (isLoading) {
                    clearInterval(interval);
                    resolve(true);
                }

                if (Date.now() - startTime > timeout) {
                    clearInterval(interval);
                    console.warn("⚠️ Timeout: spinner tidak muncul, lanjut saja.");
                    resolve(false); // Spinner didn't appear, proceed anyway
                }
            }, 50);
        });
    }

    let stop = false;
    let page = 1;
    let totalDownloaded = 0;

    try {
        sendStatus("Initializing downloader...");

        // Navigate to specific page if mode is 'specific'
        if (settings.startPageMode === 'specific') {
            const navigated = await navigateToPage(settings.startPageNumber);
            if (!navigated) {
                sendStatus("Failed to navigate to target page. Please check the page number.");
                chrome.runtime.sendMessage({
                    type: "SCRAPER_ERROR",
                    error: "Failed to navigate to target page"
                });
                return;
            }
            // Update page counter to match the target page
            page = settings.startPageNumber;
        } else {
            // Start from current page - get current page number
            page = getCurrentPageNumber();
            sendStatus(`Starting from current page ${page}...`);
        }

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

            // Batch click approach: Click first button to trigger spinner, then click all others rapidly
            if (downloadButtons.length > 0) {
                // Click first button to trigger loading spinner
                downloadButtons[0].click();
                downloadButtons[0].remove();
                sendStatus(`Downloading file ${totalDownloaded + 1} from page ${page}...`);

                // Wait for loading spinner to appear
                await waitForSpinnerToAppear(5000);

                // Quickly click all remaining buttons while spinner is active
                for (let i = 1; i < downloadButtons.length; i++) {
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

                    // Click immediately without delay
                    button.click();
                    button.remove();

                    // Very small delay just to prevent overwhelming (50ms)
                    await new Promise(resolve => setTimeout(resolve, 50));
                }

                // Wait for spinner to finish after all buttons clicked
                await waitForPageLoad(30000);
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

            // Use native click method for next button
            nextBtn.click();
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
