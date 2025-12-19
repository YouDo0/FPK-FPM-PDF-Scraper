importScripts("xlsx.full.min.js");

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "INIT_EXPORT_LISTENER") {
        chrome.runtime.onMessage.addListener(exportExcelListener);
    }
});

function exportExcelListener(message, sender, sendResponse) {
    if (message.type === "EXPORT_EXCEL") {
        console.log("Exporting data to Excel:", message.data);
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(message.data);
        XLSX.utils.book_append_sheet(wb, ws, "Data");
        XLSX.writeFile(wb, "data.xlsx");

        chrome.runtime.onMessage.removeListener(exportExcelListener);
    }
}

chrome.runtime.onMessage.addListener(exportExcelListener);