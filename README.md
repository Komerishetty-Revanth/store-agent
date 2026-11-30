# Voice Stock Manager

## Run it with one command

Install and start Docker Desktop, then run this in PowerShell:

```powershell
git clone https://github.com/Komerishetty-Revanth/store-agent.git; cd store-agent; docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). This starts a local copy; it does not publish a website. Press `Ctrl+C` to stop it.

## What it does

- Add stock by typing a command such as `add 10 packets of milk`, or use browser speech recognition.
- Check stock with commands such as `review milk stock`.
- Hindi examples: `दूध में 10 पैकेट जोड़ो` and `दूध का स्टॉक बताओ`.
- Telugu examples: `పది ప్యాకెట్లు పాలు జోడించండి` and `పాలు స్టాక్ ఎంత ఉంది`. Speak product names as they appear in your inventory.
- Search the inventory and remove products from the table.

## Data and privacy

- Docker serves the app only on this computer (`127.0.0.1`).
- The database is kept in a Docker-managed volume. `docker compose down` stops the app without deleting that data.
- `.dockerignore` limits the build context to the app source and requirements. Local databases, `.venv`, and other files are excluded.
- `.gitignore` excludes local environments, databases, and `.env` files from Git.
- Browser speech recognition may use the browser provider's service. Use the text box if you do not want to use voice input.

## Project files

- `app.py` contains the Flask routes and stock database operations.
- `templates/index.html` contains the page structure.
- `static/style.css` contains the page styles.
- `static/app.js` handles voice input, commands, and inventory updates.
