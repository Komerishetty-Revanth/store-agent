# Voice Stock Manager

## Run it with one command

Install and start Docker Desktop, then run this in PowerShell:

```powershell
git clone https://github.com/Komerishetty-Revanth/store-agent.git; if ($LASTEXITCODE -ne 0) { throw "Could not clone store-agent." }; Set-Location .\store-agent; docker compose up --build
```

This requires Git and Docker Desktop to be installed and Docker Desktop to be running. Open [http://localhost:3000](http://localhost:3000) after Compose reports the service is running. This starts a local copy; it does not publish a website. Press `Ctrl+C` to stop it.

## What it does

- Add stock with `add 10 packets of milk`, `दूध में 10 पैकेट जोड़ो`, or `పది ప్యాకెట్లు పాలు జోడించండి`.
- Check stock with `review milk stock`, `दूध का स्टॉक बताओ`, or `పాలు స్టాక్ ఎంత ఉంది`.
- Remove a product with `remove milk`, `दूध हटाओ`, or `పాలు తొలగించండి`. The app asks you to confirm before deleting it.
- Hindi and Telugu product names in these examples map to their English inventory names (for example, दूध/పాలు means `milk`). For other products, use the product name shown in your inventory.
- Type a command or select its recognition language before speaking. After recognition, review the text and press **Run the command**.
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
