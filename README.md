# Cornerstone Store

## Run it with one command

Install and start Docker Desktop first. If you installed it while VS Code was open, reopen the terminal so it picks up Docker's PATH. Then paste this command into PowerShell (or a terminal with Docker Compose):

```powershell
git clone https://github.com/Komerishetty-Revanth/store-agent.git; cd store-agent; docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). No Docker Desktop settings are needed. This runs a local copy and does not publish a live website. Stop it with `Ctrl+C`.

## Your files and data

- The app is available only from your computer (`127.0.0.1`).
- The database is stored in a Docker-managed volume, not in your project folder.
- Docker only receives the app source files needed to build the image. Local databases, `.venv`, and other files are excluded.
- Git ignores local virtual environments and SQLite database files. Only commit the project files you intend to share.
- The app does not load external fonts. Browser voice recognition may process audio using the browser's speech service; type orders to avoid sending microphone audio.
- Follow [DEMO_SCRIPT.md](DEMO_SCRIPT.md) for a short manual walkthrough.

## Customize

- Change the page structure in `templates/index.html`.
- Change the appearance in `static/style.css`.
- Change page interactions in `static/app.js`.
- The existing backend is in `app.py`.
