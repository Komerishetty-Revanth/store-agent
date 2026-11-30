# Cornerstone Store

## Run it

Install and start Docker Desktop, clone this project, open a terminal in its folder, and run this one command. No Docker Desktop settings are needed:

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). This runs the app on your own computer; it does not publish a public website. Stop it with `Ctrl+C`.

## Your files and data

- The app is available only from your computer (`127.0.0.1`).
- The database is stored in a Docker-managed volume, not in your project folder.
- Docker only receives the app source files needed to build the image. Local databases, `.venv`, and other files are excluded.
- Git ignores local virtual environments and SQLite database files. Only commit the project files you intend to share.
- The app does not load external fonts. Browser voice recognition may process audio using the browser's speech service; type orders to avoid sending microphone audio.

## Customize

- Change the page structure in `templates/index.html`.
- Change the appearance in `static/style.css`.
- Change page interactions in `static/app.js`.
- The existing backend is in `app.py`.

To stop and remove the container, run `docker compose down`. The database volume is kept so your local data remains for the next run.
