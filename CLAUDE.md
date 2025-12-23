# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Chrome extension called "Coretax Scraper FPK/FPM" (version 1.2) that scrapes tax data from web tables and exports it to Excel format. The extension is designed to work with Indonesian tax system (Coretax) web pages to extract FPK (Faktur Pajak Keluaran) and FPM (Faktur Pajak Masukan) data.

## Architecture

The extension follows the standard Chrome Manifest V3 architecture:

- **manifest.json**: Extension configuration (Manifest V3, version 1.2)
- **popup.html/popup.js**: Extension popup UI with export button
- **content.js**: Content script that performs web scraping and pagination
- **background.js**: Service worker that handles Excel file generation using SheetJS
- **style.css**: Styling for the popup interface
- **xlsx.full.min.js**: SheetJS library for Excel file generation
- **.gitignore**: Git ignore file for excluding unnecessary files

## Key Components

### Content Script (content.js)
- Handles table scraping with data validation logic
- Implements automatic pagination by clicking "Next" buttons
- Validates data completeness by checking column counts match
- Includes timeout mechanisms for both page loading and data validation
- Waits for table data to fully load before proceeding

### Background Service Worker (background.js)
- Receives scraped data from content script
- Uses SheetJS library to convert data to Excel format
- Automatically downloads the generated Excel file as "data.xlsx"
- Manages message listeners for export operations

### Data Validation Logic
The scraper specifically looks for tax-related table columns:
- "Nomor Faktur Pajak" (Tax Invoice Number)
- "Status Faktur" (Invoice Status)
- "Masa Pajak" (Tax Period)

The scraper validates data completeness by ensuring that:
- All three required columns are present in the table
- The count of non-empty values in each column matches
- Only proceeds with export when data validation passes

## Common Development Tasks

### Loading the Extension
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked" and select the extension directory

### Testing the Extension
1. Navigate to a web page with tax data tables
2. Click the extension icon to open the popup
3. Click "Export Excel" to start scraping
4. The extension will automatically paginate through all available pages
5. Excel file will be downloaded automatically

### Modifying Table Scraping Logic
- Edit `content.js` to change which table elements are targeted
- Modify headers array in the validation logic for different table structures
- Adjust timeout values for different page load times

### Changing Export Format
- Modify `background.js` to change file naming or format options
- SheetJS library supports various export formats beyond XLSX

## Recent Changes (Version 1.2)

- Added "Masa Pajak" column support for tax period tracking
- Removed "Masa Pajak Pengkreditan" column handling
- Improved data validation to check for completeness across all required columns
- Updated validation logic to only require three core columns

## Troubleshooting

### Common Issues and Solutions

1. **Extension not loading**:
   - Ensure Manifest V3 is supported in your Chrome version (Chrome 88+)
   - Check for permission conflicts in `chrome://extensions/`

2. **No data exported**:
   - Verify the table contains all three required columns
   - Check browser console for validation errors
   - Ensure data is fully loaded before clicking export

3. **Pagination issues**:
   - The extension looks for "Next" buttons to continue pagination
   - If pagination stops early, check if the Next button selector needs updating

4. **Export file not downloading**:
   - Check browser download permissions
   - Ensure pop-ups are allowed for the extension
   - Verify SheetJS library is properly loaded

## Important Notes

- The extension uses specific permissions: `scripting`, `activeTab`, and `downloads`
- The content script is configured to run on `<all_urls>` but primarily targets Coretax pages
- SheetJS is loaded as a web-accessible resource for the background script
- The content script includes robust error handling and timeouts
- Data validation ensures complete dataset export before file generation
- The extension automatically downloads the Excel file as "data.xlsx" after scraping completes