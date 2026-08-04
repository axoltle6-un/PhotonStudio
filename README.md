# Photon Studio — Website

> **Every pixel. No subscription.**

A free, offline, Photoshop-class image editor for Windows 10. This is the official product website.

## Quick Start

Open `website/index.html` in any modern web browser to view the site.

```bash
# Option 1: Open directly in browser
open website/index.html        # macOS
xdg-open website/index.html    # Linux
start website/index.html       # Windows

# Option 2: Serve with a local server (recommended)
cd website
python3 -m http.server 8000
# Then visit http://localhost:8000
```

## Structure

```
website/
├── index.html          # Main HTML page
├── css/
│   └── styles.css      # All styles using design tokens from MEGA_PROMPT.md
├── js/
│   └── main.js         # Interactive functionality
└── assets/             # Images and other static assets
```

## Features

- **Responsive Design** — Works on desktop, tablet, and mobile
- **Dark/Light Theme** — Uses the exact design tokens from the Photon Studio spec
- **Smooth Animations** — Subtle transitions and scroll effects
- **Accessible** — ARIA labels, semantic HTML, keyboard navigation
- **No Dependencies** — Pure HTML, CSS, and vanilla JavaScript

## Sections

1. **Hero** — Product introduction with key stats (≤60MB installer, ≤2s startup, ≤8ms latency, 100% offline)
2. **Features** — 8 feature cards showcasing core capabilities
3. **Comparison** — Feature comparison table vs Photoshop and GIMP
4. **No AI** — Explains the classical algorithms approach
5. **Download** — Windows installer and portable version options
6. **Footer** — Navigation links and legal information

## Design Tokens

The website uses the exact design tokens specified in `MEGA_PROMPT.md`:

- Near-black surfaces with slight blue cast
- Hairline borders (1px, rgba)
- Single accent color (#0A84FF - Apple systemBlue)
- Apple-calmed, Figma-speed aesthetic

## Customization

### Change Theme

Edit `data-theme` attribute in `index.html`:

```html
<html lang="en" data-theme="dark">  <!-- or "light" -->
```

### Update Download Links

Find the download buttons in `index.html` and update the `href` attributes:

```html
<a href="/downloads/PhotonStudio_0.1.0_x64-setup.exe" class="btn btn-primary">
```

## License

MIT License. Photon Studio is not affiliated with Adobe Inc.