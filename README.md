# Lumina Study Tracker

A premium, interactive personal learning hub built to track your progress through educational videos and lectures. Paste a YouTube tutorial URL, import chapters/timestamps from the video description, click check-ins to seek playback, and write time-synced study notes in a sleek, glassmorphic dark-theme workspace.

## Key Features

- **Description Parser**: Instantly extracts and formats timeline chapters from pasted video descriptions or unstructured text.
- **YouTube IFrame API Integration**: Control the embedded video player programmatically. Clicking any chapter badge or note seeks the video to that exact second.
- **Auto-Highlighting Active Chapter**: Automatically highlights the current topic in your checklist as the video plays.
- **Time-Synced Notebook**: Type notes during playback; notes are saved with a timestamp badge linking back to that moment in the video.
- **Progress Monitoring**: Visually track completion stats with a linear gradient progress bar.
- **Study Sessions History**: Create, save, and switch between multiple study courses. All sessions are saved automatically to `localStorage`.
- **JSON Export**: Export study data, checklist progress, and custom notes to a local JSON file.
- **Progressive Web App (PWA)**: Fully installable directly to your computer or mobile home screen with a custom app icon and instant caching of app assets.

## Technical Details

- **Core**: Vanilla HTML5, Vanilla JavaScript (Service Workers & Web Manifests)
- **Design System**: Vanilla CSS featuring customized glassmorphism cards, CSS layout grids, Google Fonts integration (Outfit and Inter), neon gradients, and ambient glows.
- **Icons**: FontAwesome 6 icons.
- **App Icon**: Premium custom AI-generated logo.
- **No Dependencies**: Run instantly by opening `index.html` in any web browser—no servers, compilers, or installs required.

## Getting Started

1. Double-click or open `index.html` in your web browser of choice.
2. A default study session (freeCodeCamp's JavaScript crash course) will load automatically with preset chapters and notes for you to explore.
3. Paste your own YouTube video links and descriptions to track custom modules!

### Installing as a Full App (PWA)
Progressive Web App features require serving files over `localhost` or `HTTPS` for browser security. To install Lumina:
1. Run a quick local server in this directory:
   - Python: `python -m http.server 8000`
   - Node.js: `npx serve .`
2. Open your browser to `http://localhost:8000` (or the port specified).
3. Click the **Install App** button that appears in the top header (or use the browser's install icon in the URL bar) to add it to your launcher or desktop.
