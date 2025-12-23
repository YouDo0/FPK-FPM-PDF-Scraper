# Chrome Extension UI Guide

This guide explains the UI design patterns, colors, and styling used in the Orderbook Scraper Chrome extension. Use this as a reference to create consistent UIs for other Chrome extensions.

## Overview

The extension follows a clean, minimal design with:
- Fixed width popup (350px)
- Light color scheme with subtle borders
- Material Design inspired colors
- Clear visual hierarchy
- Responsive form elements

## Color Palette

### Primary Colors
```css
/* Primary Green (Start/Action buttons) */
--primary-green: #4CAF50;
--primary-green-hover: #45a049;

/* Primary Red (Stop/Danger buttons) */
--primary-red: #f44336;
--primary-red-hover: #da190b;

/* Primary Blue (Export/Info buttons) */
--primary-blue: #2196F3;
--primary-blue-hover: #1976D2;
```

### Status Colors
```css
/* Success Status */
--success-bg: #d4edda;
--success-text: #155724;

/* Error Status */
--error-bg: #f8d7da;
--error-text: #721c24;

/* Info/Recording Status */
--info-bg: #cce7ff;
--info-text: #004085;
```

### Neutral Colors
```css
/* Text Colors */
--text-primary: #333333;
--text-secondary: #666666;
--text-muted: #888888;

/* Background Colors */
--bg-primary: #ffffff;
--bg-secondary: #f8f9fa;
--bg-input: #ffffff;

/* Border Colors */
--border-light: #e0e0e0;
--border-default: #dddddd;

/* Disabled State */
--disabled-bg: #cccccc;
```

## Layout Structure

### Container
```css
body {
  width: 350px;
  min-height: 400px;
  font-family: Arial, sans-serif;
  padding: 15px;
  margin: 0;
  box-sizing: border-box;
}
```

### Header Section
```css
.header {
  text-align: center;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-default);
}

.header h3 {
  margin: 0 0 5px 0;
  font-size: 16px;
  color: var(--text-primary);
}

.header p {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
```

### Configuration Groups
```css
.config-group {
  background-color: var(--bg-secondary);
  padding: 15px;
  border-radius: 4px;
  margin-bottom: 15px;
  border: 1px solid var(--border-light);
}
```

## Typography

### Font Hierarchy
```css
/* Main Title */
h3 {
  font-size: 16px;
  font-weight: normal;
  color: var(--text-primary);
}

/* Section Title */
h4 {
  font-size: 14px;
  color: var(--text-primary);
  margin: 0 0 10px 0;
}

/* Labels */
label {
  font-size: 14px;
  color: var(--text-primary);
  font-weight: 500;
  margin-bottom: 5px;
}

/* Body Text */
body, p {
  font-family: Arial, sans-serif;
  font-size: 13px;
}

/* Help Text */
.help-text {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 5px;
  font-style: italic;
}
```

## Form Elements

### Input Fields
```css
.interval-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--border-default);
  border-radius: 4px;
  font-size: 14px;
  box-sizing: border-box;
  background-color: var(--bg-input);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.interval-input:focus {
  outline: none;
  border-color: var(--primary-green);
  box-shadow: 0 0 0 2px rgba(76, 175, 80, 0.2);
}
```

### Input Groups
```css
.interval-input-group {
  margin-bottom: 15px;
}

.interval-input-group label {
  display: block;
  margin-bottom: 5px;
}
```

## Buttons

### Primary Action Buttons
```css
.control-buttons {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.control-buttons button {
  flex: 1;
  padding: 10px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background-color 0.2s;
  color: white;
}

/* Start Button */
.start-btn {
  background-color: var(--primary-green);
}

.start-btn:hover:not(:disabled) {
  background-color: var(--primary-green-hover);
}

/* Stop Button */
.stop-btn {
  background-color: var(--primary-red);
}

.stop-btn:hover:not(:disabled) {
  background-color: var(--primary-red-hover);
}
```

### Secondary Buttons (Export)
```css
.export-btn {
  padding: 8px;
  background-color: var(--primary-blue);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: background-color 0.2s;
}

.export-btn:hover {
  background-color: var(--primary-blue-hover);
}
```

### Button States
```css
button:disabled {
  background-color: var(--disabled-bg);
  cursor: not-allowed;
}

button:disabled:hover {
  background-color: var(--disabled-bg);
}
```

## Status Indicators

### Status Messages
```css
.status {
  padding: 10px;
  border-radius: 4px;
  font-size: 13px;
  display: none;
}

.status.success {
  background-color: var(--success-bg);
  color: var(--success-text);
  display: block;
}

.status.error {
  background-color: var(--error-bg);
  color: var(--error-text);
  display: block;
}

.status.recording {
  background-color: var(--info-bg);
  color: var(--info-text);
  display: block;
}
```

### Recording Indicator (Animated)
```css
.recording-indicator {
  display: inline-block;
  width: 10px;
  height: 10px;
  background-color: var(--primary-red);
  border-radius: 50%;
  margin-right: 8px;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
  100% {
    opacity: 1;
  }
}
```

## Statistics Section
```css
.stats-section {
  background-color: var(--bg-secondary);
  padding: 12px;
  border-radius: 4px;
  margin-bottom: 20px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
  font-size: 13px;
}

.stat-item:last-child {
  margin-bottom: 0;
}

.stat-label {
  color: var(--text-secondary);
}

.stat-value {
  font-weight: 600;
  color: var(--text-primary);
}
```

## Common UI Patterns

### 1. Section Spacing
```css
/* Use consistent spacing between sections */
.section {
  margin-bottom: 20px;
}

.section:last-child {
  margin-bottom: 0;
}
```

### 2. Hidden Elements
```css
/* Use display: none for completely hidden elements */
.hidden {
  display: none;
}

/* Or maintain layout space with visibility */
.invisible {
  visibility: hidden;
}
```

### 3. Flexbox Layouts
```css
/* For button groups */
.flex-group {
  display: flex;
  gap: 10px;
}

/* For equal width buttons */
.flex-group button {
  flex: 1;
}
```

## Implementation Template

Here's a starter template for a new extension popup using this UI style:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    /* Copy all CSS from above */

    /* Add your custom styles here */
  </style>
</head>
<body>
  <div class="header">
    <h3>Your Extension Name</h3>
    <p>Brief description of what it does</p>
  </div>

  <!-- Main Content -->
  <div class="main-section">
    <!-- Your content here -->
  </div>

  <!-- Status Section -->
  <div class="status-section">
    <div id="status" class="status"></div>
  </div>

  <script src="popup.js"></script>
</body>
</html>
```

## Best Practices

1. **Consistent Spacing**: Use 15px margins between sections, 10px gaps between buttons
2. **Color Hierarchy**: Green for start/positive actions, Red for stop/negative actions, Blue for info/export
3. **Visual Feedback**: Always provide hover states and disabled states
4. **Clear Typography**: Maintain clear font size hierarchy (16px > 14px > 13px > 12px > 11px)
5. **Subtle Borders**: Use 1px borders with light colors for subtle separation
6. **Background Colors**: Use light gray (#f8f9fa) for secondary sections to create hierarchy
7. **Animations**: Keep them subtle (like the pulse animation) for recording indicators
8. **Accessibility**: Ensure good contrast ratios and focus indicators

## Extending the Theme

When adding new UI elements:
1. Stick to the defined color palette
2. Use consistent border radius (4px)
3. Maintain font sizes from the hierarchy
4. Apply transitions for interactive elements
5. Use the same padding/margin patterns
6. Keep the fixed width of 350px for popup consistency