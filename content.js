// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "START_SCRAPING") {
        startDownloading();
        sendResponse({ status: "Download started" });
    } else if (message.type === "CANCEL_SCRAPING") {
        window.CANCELLED = true;
        // Notify background to cancel tracking
        chrome.runtime.sendMessage({ type: "RESET_DOWNLOADS" });
        sendResponse({ status: "Cancellation received" });
    } else if (message.type === "ALL_DOWNLOADS_COMPLETE") {
        // Resolve the downloads wait promise
        if (window.DOWNLOADS_RESOLVE) {
            window.DOWNLOADS_RESOLVE(message.completed);
        }
    } else if (message.type === "DOWNLOAD_COMPLETE") {
        // Individual download progress update
        console.log(`Download ${message.completed}/${message.expected} complete: ${message.filename}`);
    } else if (message.type === "DOWNLOAD_FAILED") {
        console.warn(`Download failed: ${message.error}`);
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

    // Get table row count - this determines how many files we expect to download
    function getTableRowCount() {
        // Try to find table rows in various PrimeNG table selectors
        const tableSelectors = [
            "table.p-datatable-table tbody tr",
            ".p-datatable-tbody tr",
            "tbody tr.ng-star-inserted"
        ];

        for (const selector of tableSelectors) {
            const rows = document.querySelectorAll(selector);
            if (rows.length > 0) {
                console.log(`Found ${rows.length} table rows using selector: ${selector}`);
                return rows.length;
            }
        }

        return 0;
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

    // Wait for all downloads to complete - NO TIMEOUT, waits for exact count
    async function waitForDownloadsToComplete(expectedCount) {
        sendStatus(`Waiting for ${expectedCount} download(s) to complete (no timeout)...`);

        return new Promise((resolve) => {
            // Store resolve function to be called by message listener
            window.DOWNLOADS_RESOLVE = (count) => {
                sendStatus(`All ${count}/${expectedCount} download(s) completed!`);
                resolve(count);
            };

            // Tell background script to track downloads
            chrome.runtime.sendMessage({
                type: "EXPECT_DOWNLOADS",
                count: expectedCount
            });

            // Then tell it to wait
            chrome.runtime.sendMessage({
                type: "WAIT_FOR_DOWNLOADS",
                timeout: undefined // No timeout - wait until all downloads complete
            });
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
                chrome.runtime.sendMessage({ type: "RESET_DOWNLOADS" });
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
                chrome.runtime.sendMessage({ type: "RESET_DOWNLOADS" });
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            // Get table row count to know how many downloads to expect
            const rowCount = getTableRowCount();

            // Find all download buttons with specific classes
            const downloadButtons = document.querySelectorAll(".p-element.p-ripple.p-button-danger.p-button.p-button-icon-only.ng-star-inserted");

            if (downloadButtons.length === 0) {
                sendStatus(`No download buttons found on page ${page}`);
            } else {
                sendStatus(`Found ${downloadButtons.length} download button(s) on page ${page}...`);
            }

            // NEW: Direct click all buttons - no spinner waiting
            if (downloadButtons.length > 0) {   
                sendStatus(`Clicking all ${downloadButtons.length} download button(s)...`);

                // Click all buttons directly without waiting for spinner
                for (let i = 0; i < downloadButtons.length; i++) {
                    if (window.CANCELLED) {
                        sendStatus("Download cancelled");
                        chrome.runtime.sendMessage({ type: "RESET_DOWNLOADS" });
                        chrome.runtime.sendMessage({
                            type: "SCRAPER_COMPLETE",
                            cancelled: true
                        });
                        return;
                    }

                    const button = downloadButtons[i];
                    sendStatus(`Clicking download button ${i + 1}/${downloadButtons.length}...`);

                    // Click immediately
                    button.click();
                    button.remove();

                    // Small delay to prevent overwhelming (100ms)
                    await new Promise(resolve => setTimeout(resolve, 100));
                }

                // Use table row count as expected download count
                const expectedDownloads = rowCount > 0 ? rowCount : downloadButtons.length;
                sendStatus(`Expecting ${expectedDownloads} file(s) based on table row count...`);

                // Wait for all downloads to complete (no timeout - waits for exact count)
                const completedCount = await waitForDownloadsToComplete(expectedDownloads);
                sendStatus(`Verified ${completedCount}/${expectedDownloads} file(s) downloaded successfully.`);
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
                chrome.runtime.sendMessage({ type: "RESET_DOWNLOADS" });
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
