(async () => {
    const scrapeTable = async () => {
        const timeout = 10000; // maks 10 detik
        const interval = 300;  // cek setiap 300 ms
        let elapsed = 0;

        let headers = [];
        let rows = [];

        while (elapsed < timeout) {
            // fokus ke tbody saja, bukan semua tr
            rows = Array.from(document.querySelectorAll("table tbody tr"));

            // cek jumlah cell terisi di kolom "Nomor Faktur Pajak" vs "Status Faktur"
            const headerRow = document.querySelector("table thead tr");
            if (headerRow) {
                headers = Array.from(headerRow.querySelectorAll("th")).map(th => th.innerText.trim());
                const nomorFakturIdx = headers.indexOf("Nomor Faktur Pajak");
                const statusFakturIdx = headers.indexOf("Status Faktur");
                const masaPajakIdx = headers.indexOf("Masa Pajak");
                const masaPajakPengkreditanIdx = headers.indexOf("Masa Pajak Pengkreditan");

                if (nomorFakturIdx !== -1 && statusFakturIdx !== -1 && masaPajakIdx !== -1 && masaPajakPengkreditanIdx !== -1) {
                    let nomorFakturCount = 0;
                    let statusFakturCount = 0;
                    let masaPajakCount = 0;
                    let masaPajakCountCredited = 0;
                    let masaPajakPengkreditanCount = 0;
                    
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
                        if (cells[masaPajakIdx] && cells[masaPajakIdx].innerText.trim() === "CREDITED") {
                            masaPajakCountCredited++;
                        }
                        if (
                            cells[masaPajakPengkreditanIdx] && cells[masaPajakPengkreditanIdx].innerText.trim() !== "" && cells[statusFakturIdx].innerText.trim() === "CREDITED") {
                            masaPajakPengkreditanCount++;
                        }
                    });

                    // cek apakah count "Nomor Faktur Pajak" sama dengan count "Status Faktur" dan > 0
                    if (nomorFakturCount > 0 && nomorFakturCount === statusFakturCount && nomorFakturCount === masaPajakCount && masaPajakCountCredited === masaPajakPengkreditanCount) {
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

    while (!stop) {
        const loaded = await waitForPageLoad(30000);
        if (!loaded) {
            stop = true;
            break;
        }

        const tableData = await scrapeTable();

        allData.push(...tableData);

        const nextBtn = findNextButton();

        if (!nextBtn || nextBtn.disabled) {
            stop = true;
            break;
        }

        nextBtn.click();
        page += 1;
    }
    
    chrome.runtime.sendMessage({ type: "EXPORT_EXCEL", data: allData });
})();
