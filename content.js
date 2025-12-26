// Listen for start scraping message
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "START_SCRAPING") {
        startScraping();
        sendResponse({ status: "Scraping started" });
    } else if (message.type === "CANCEL_SCRAPING") {
        window.CANCELLED = true;
        sendResponse({ status: "Cancellation received" });
    }
    return true;
});

async function startScraping() {
    // Get settings from window (set by popup.js)
    const settings = window.SCRAPER_SETTINGS || {
        loadingMode: 'auto',
        waitTime: 3000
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

    const scrapeTable = async () => {
        const timeout = settings.waitTime;
        const interval = 300;  // cek setiap 300 ms
        let elapsed = 0;

        let headers = [];
        let rows = [];

        while (elapsed < timeout && !window.CANCELLED) {
            // Check for cancellation
            if (window.CANCELLED) {
                throw new Error("Scraping cancelled by user");
            }

            // fokus ke tbody saja, bukan semua tr
            rows = Array.from(document.querySelectorAll("table tbody tr"));

            // cek jumlah cell terisi di kolom "Nomor Faktur Pajak" vs "Status Faktur"
            const headerRow = document.querySelector("table thead tr");
            if (headerRow) {
                headers = Array.from(headerRow.querySelectorAll("th")).map(th => th.innerText.trim());
                const nomorFakturIdx = headers.indexOf("Nomor Faktur Pajak");
                const statusFakturIdx = headers.indexOf("Status Faktur");
                const masaPajakIdx = headers.indexOf("Masa Pajak");

                if (nomorFakturIdx !== -1 && statusFakturIdx !== -1 && masaPajakIdx !== -1) {
                    let nomorFakturCount = 0;
                    let statusFakturCount = 0;
                    let masaPajakCount = 0;

                    rows.forEach(row => {
                        const cells = Array.from(row.querySelectorAll("td"));
                        if (cells[nomorFakturIdx] && cells[nomorFakturIdx].innerText.trim() !== "") {
                            nomorFakturCount++;
                        }
                        if (cells[statusFakturIdx] && cells[statusFakturIdx].innerText.trim() !== "") {
                            statusFakturCount++;
                        }
                        if (cells[masaPajakIdx] && cells[masaPajakIdx].innerText.trim() !== "") {
                            masaPajakCount++;
                        }
                    });

                    // cek apakah count "Nomor Faktur Pajak" sama dengan count "Status Faktur" dan > 0
                    if (nomorFakturCount > 0 && nomorFakturCount === statusFakturCount && nomorFakturCount === masaPajakCount && settings.loadingMode === 'auto') {
                        console.log("data exported!")
                        // kalau sudah valid, langsung scrape & return
                        let data = rows.map(row =>
                            Array.from(row.querySelectorAll("td")).map(cell => cell.innerText.trim())
                        );
                        data.unshift(headers);

                        return data
                    } else {
                    }
                }
            }

            // belum valid → tunggu 300 ms, lalu cek lagi
            await new Promise(res => setTimeout(res, interval));
            elapsed += interval;
        }

        console.warn("⚠️ Timeout 10 detik: jumlah data tidak sesuai. Ambil apa adanya.");

        // fallback: ambil isi terakhir apa adanya (bisa jadi belum valid)
        let data = rows.map(row =>
            Array.from(row.querySelectorAll("td")).map(cell => cell.innerText.trim())
        );
        data.unshift(headers);

        return data;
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
                    console.warn("⚠️ Timeout: halaman masih loading, lanjut export data yang ada.");
                    resolve(false); // lanjut dengan data yang sudah ada
                }
            }, 500);
        });
    }

    let allData = [];
    let stop = false;
    let page = 1;

    try {
        sendStatus("Initializing scraper...");

        while (!stop && !window.CANCELLED) {
            // Check for cancellation
            if (window.CANCELLED) {
                sendStatus("Exporting collected data...");
                chrome.runtime.sendMessage({
                    type: "EXPORT_EXCEL",
                    data: allData,
                    totalRows: allData.length - (page > 1 ? page - 1 : 0),
                    totalPages: page,
                    cancelled: true
                });
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            sendStatus(`Scraping page ${page}...`);

            const loaded = await waitForPageLoad(30000);
            if (!loaded) {
                sendStatus("Page load timeout, stopping...");
                stop = true;
                break;
            }

            // Check for cancellation after page load
            if (window.CANCELLED) {
                sendStatus("Exporting collected data...");
                chrome.runtime.sendMessage({
                    type: "EXPORT_EXCEL",
                    data: allData,
                    totalRows: allData.length - (page > 1 ? page - 1 : 0),
                    totalPages: page,
                    cancelled: true
                });
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            const tableData = await scrapeTable();

            // Remove header row from subsequent pages (except first page)
            if (page > 1 && tableData.length > 0) {
                tableData.shift(); // Remove header row
            }

            allData.push(...tableData);
            sendStatus(`Collected ${allData.length - (page > 1 ? page - 1 : 0)} rows from ${page} page(s)`);

            const nextBtn = findNextButton();

            if (!nextBtn || nextBtn.disabled) {
                sendStatus("Last page reached");
                stop = true;
                break;
            }

            // Check for cancellation before clicking next
            if (window.CANCELLED) {
                sendStatus("Exporting collected data...");
                chrome.runtime.sendMessage({
                    type: "EXPORT_EXCEL",
                    data: allData,
                    totalRows: allData.length - (page > 1 ? page - 1 : 0),
                    totalPages: page,
                    cancelled: true
                });
                chrome.runtime.sendMessage({
                    type: "SCRAPER_COMPLETE",
                    cancelled: true
                });
                return;
            }

            nextBtn.click();
            page += 1;
        }

        if (!window.CANCELLED) {
            sendStatus("Exporting data...");
            chrome.runtime.sendMessage({
                type: "EXPORT_EXCEL",
                data: allData,
                totalRows: allData.length - (page > 1 ? page - 1 : 0),
                totalPages: page
            });
        }
    } catch (error) {
        if (error.message === "Scraping cancelled by user") {
            sendStatus("Exporting collected data...");
            chrome.runtime.sendMessage({
                type: "EXPORT_EXCEL",
                data: allData,
                totalRows: allData.length - (page > 1 ? page - 1 : 0),
                totalPages: page,
                cancelled: true
            });
            chrome.runtime.sendMessage({
                type: "SCRAPER_COMPLETE",
                cancelled: true
            });
        } else {
            sendStatus(`Error: ${error.message}`);
            chrome.runtime.sendMessage({
                type: "SCRAPER_ERROR",
                error: error.message
            });
        }
    }
}
