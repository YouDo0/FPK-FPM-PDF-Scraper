// Background service worker for PDF downloader extension
// Handles download tracking and coordination with content script

// Download tracking state per tab
const downloadTracker = {};

// Initialize tracker for a tab
function initTracker(tabId) {
    if (!downloadTracker[tabId]) {  
        downloadTracker[tabId] = {
            expected: 0,
            completed: 0,
            failed: 0,
            resolver: null
        };
    }
    return downloadTracker[tabId];
}

// Clean up tracker for a tab
function cleanupTracker(tabId) {
    delete downloadTracker[tabId];
}

// Listen for download state changes
chrome.downloads.onChanged.addListener((delta) => {
    if (delta.state && delta.state.current === 'complete') {
        chrome.downloads.search({ id: delta.id }, (items) => {
            if (items.length > 0) {
                const item = items[0];

                // Find which tab initiated this download
                // We'll match by checking all trackers and notifying content scripts
                Object.keys(downloadTracker).forEach(tabId => {
                    const tracker = downloadTracker[tabId];
                    if (tracker && tracker.expected > 0 && tracker.completed < tracker.expected) {
                        // Check if this is a PDF file
                        if (item.filename && item.filename.endsWith('.pdf')) {
                            tracker.completed++;

                            // Notify content script of progress
                            chrome.tabs.sendMessage(parseInt(tabId), {
                                type: "DOWNLOAD_COMPLETE",
                                filename: item.filename,
                                completed: tracker.completed,
                                expected: tracker.expected
                            }).catch(() => {
                                // Tab may be closed, ignore error
                            });

                            // Check if all downloads are complete
                            if (tracker.completed >= tracker.expected && tracker.resolver) {
                                tracker.resolver(tracker.completed);
                            }
                        }
                    }
                });
            }
        });
    } else if (delta.state && (delta.state.current === 'interrupted' || delta.state.current === 'cancelled')) {
        // Handle failed downloads
        Object.keys(downloadTracker).forEach(tabId => {
            const tracker = downloadTracker[tabId];
            if (tracker) {
                tracker.failed++;
                chrome.tabs.sendMessage(parseInt(tabId), {
                    type: "DOWNLOAD_FAILED",
                    error: delta.error || "Download failed"
                }).catch(() => {
                    // Tab may be closed, ignore error
                });
            }
        });
    }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const tabId = sender.tab ? sender.tab.id : null;

    if (message.type === "EXPECT_DOWNLOADS") {
        // Set expected download count for this tab
        if (tabId) {
            const tracker = initTracker(tabId);
            tracker.expected = message.count;
            tracker.completed = 0;
            tracker.failed = 0;
            sendResponse({ status: "Tracking " + message.count + " downloads" });
        }
    } else if (message.type === "WAIT_FOR_DOWNLOADS") {
        // Wait for all expected downloads to complete
        if (tabId) {
            const tracker = initTracker(tabId);

            // Create a promise that resolves when all downloads complete
            new Promise((resolve) => {
                // Set timeout in case downloads never complete
                const timeout = setTimeout(() => {
                    if (tracker.resolver) {
                        tracker.resolver = null;
                        resolve({ timeout: true, completed: tracker.completed });
                    }
                }, message.timeout || 60000);

                // Set resolver to be called when downloads complete
                tracker.resolver = (completed) => {
                    clearTimeout(timeout);
                    tracker.resolver = null;
                    resolve({ completed: completed, timeout: false });
                };

                // Check if already complete (race condition)
                if (tracker.completed >= tracker.expected) {
                    clearTimeout(timeout);
                    tracker.resolver = null;
                    resolve({ completed: tracker.completed, timeout: false });
                }
            }).then((result) => {
                chrome.tabs.sendMessage(tabId, {
                    type: "ALL_DOWNLOADS_COMPLETE",
                    completed: result.completed,
                    expected: tracker.expected,
                    timeout: result.timeout
                }).catch(() => {
                    // Tab may be closed
                });
            });

            sendResponse({ status: "Waiting for downloads" });
        }
    } else if (message.type === "RESET_DOWNLOADS") {
        // Reset tracker for this tab
        if (tabId) {
            const tracker = initTracker(tabId);
            tracker.expected = 0;
            tracker.completed = 0;
            tracker.failed = 0;
            tracker.resolver = null;
            sendResponse({ status: "Tracker reset" });
        }
    } else if (message.type === "SCRAPER_STATUS") {
        // Forward status messages to popup (for when popup is open)
        chrome.runtime.sendMessage(message).catch(() => {});
    } else if (message.type === "SCRAPER_COMPLETE") {
        // Forward completion messages to popup
        chrome.runtime.sendMessage(message).catch(() => {});
    } else if (message.type === "SCRAPER_ERROR") {
        // Forward error messages to popup
        chrome.runtime.sendMessage(message).catch(() => {});
    }

    return true; // Keep message channel open for async response
});

// Clean up trackers when tabs are closed
chrome.tabs.onRemoved.addListener((tabId) => {
    cleanupTracker(tabId);
});
