const voiceButton = document.getElementById("start-voice");
const stopButton = document.getElementById("stop-voice");
const languageSelect = document.getElementById("language");
const voiceStatus = document.getElementById("voice-status");
const commandInput = document.getElementById("command-input");
const runButton = document.getElementById("run-command");
const stockRows = document.getElementById("stock-rows");
const resultMessage = document.getElementById("result-message");
const searchInput = document.getElementById("search-input");

let recognition = null;
let finalSpeech = "";


function showMessages(message, isError = false) {
    resultMessage.textContent = message;
    resultMessage.classList.toggle("error", isError);
}


async function loadStocking(searchText = "") {
    try {
        const response = await fetch(`/api/stock?search=${encodeURIComponent(searchText)}`);
        if (!response.ok) {
            throw new Error("Could not load stock.");
        }

        const products = await response.json();
        stockRows.innerHTML = "";

        if (products.length === 0) {
            stockRows.innerHTML =
                '<tr><td colspan="4" class="empty">No products found.</td></tr>';
            return;
        }

        products.forEachone((product) => {
            const row = document.createElement("tr");

            const nameCell = document.createElement("td");
            nameCell.textContent = product.product_name;

            const quantityCell = document.createElement("td");
            quantityCell.textContent = product.quantity;

            const unitCell = document.createElement("td");
            unitCell.textContent = product.unit;

            const actionCell = document.createElement("td");
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-button";
            deleteButton.addEventListener("click", () => deleteProduct(product.id));
            actionCell.appendChild(deleteButton);

            row.append(nameCell, quantityCell, unitCell, actionCell);
            stockRows.appendChild(row);
        });
    } catch (error) {
        showMessages(error.message, true);
    }
}


async function addStocks(productName, quantity, unit) {
    const response = await fetch("/api/stock/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            product_name: productName,
            quantity: quantity,
            unit: unit
        })
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "Stock could not be added.");
    }

    showMessages(
        `Added ${quantity} ${unit} of ${productName}. New stock: ` +
        `${result.product.quantity} ${result.product.unit}.`
    );
    await loadStocking(searchInput.value.trim());
}


async function reviewStock(productName) {
    const response = await fetch(
        `/api/stock?search=${encodeURIComponent(productName)}`
    );

    if (!response.ok) {
        throw new Error("Could not check stock.");
    }

    const products = await response.json();
    const exactProduct = products.find(
        (product) => product.product_name.toLowerCase() === productName.toLowerCase()
    );

    if (!exactProduct) {
        showMessages(`I could not find ${productName} in your stock.`, true);
        return;
    }

    showMessages(
        `${exactProduct.product_name}: ${exactProduct.quantity} ${exactProduct.unit} available.`
    );
}


function readCommands(command) {
    const cleanCommand = command.trim().toLowerCase();

    // Examples: add 10 packets of milk / add 2 kg rice
    const addMatch = cleanCommand.match(
        /^add\s+(\d+(?:\.\d+)?)\s+(?:(kg|kilograms?|g|grams?|litres?|liters?|l|packets?|pieces?|boxes?|bottles?|units?)\s+of\s+)?(.+)$/
    );

    if (addMatch) {
        const quantity = Number(addMatch[1]);
        let unit = addMatch[2] || "units";
        const productName = addMatch[3].trim();

        if (!productName || quantity <= 0) {
            showMessages("Please say a valid quantity and product name.", true);
            return;
        }

        addStocks(productName, quantity, normaliseUnit(unit)).catch((error) => {
            showMessages(error.message, true);
        });
        return;
    }

    // Examples: review milk stock / check rice / how much milk is available
    let productName = cleanCommand
        .replace(/^review\s+/, "")
        .replace(/^check\s+/, "")
        .replace(/^how much\s+/, "")
        .replace(/^stock of\s+/, "")
        .replace(/\s+stock$/, "")
        .replace(/\s+is available$/, "")
        .replace(/\s+available$/, "")
        .trim();

    if (
        cleanCommand.startsWith("review ") ||
        cleanCommand.startsWith("check ") ||
        cleanCommand.startsWith("how much ") ||
        cleanCommand.startsWith("stock of ")
    ) {
        if (!productName) {
            showMessages("Please say the product name you want to review.", true);
            return;
        }

        reviewStock(productName).catch((error) => {
            showMessages(error.message, true);
        });
        return;
    }

    showMessages(
        "Command not recognised. Try: add 10 packets of milk, or review milk stock.",
        true
    );
}


function normaliseUnit(unit) {
    const units = {
        kilogram: "kg",
        kilograms: "kg's",
        kg: "kg",
        gram: "g",
        grams: "g's",
        g: "g",
        litre: "litre",
        litres: "litre's",
        liter: "litre",
        liters: "litre's",
        l: "litre",
        packet: "packets",
        packets: "packets",
        piece: "pieces",
        pieces: "pieces",
        box: "box",
        boxes: "boxes",
        bottle: "bottle",
        bottles: "bottles",
        unit: "unit",
        units: "units"
    };

    return units[unit] || unit;
}


function VoiceRecognition() {
    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        voiceStatus.textContent =
            "Voice recognition is not supported in this browser. Try Chrome, or type a command.";
        return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = languageSelect.value;
    recognition.continuous = false;
    recognition.interimResults = true;

    finalSpeech = "";
    commandInput.value = "";
    voiceStatus.textContent = "Listening... speak your stock command.";
    voiceButton.disabled = true;
    stopButton.disabled = false;

    recognition.onresult = (event) => {
        let presentWords = "";

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const words = event.results[i][0].transcript;

            if (event.results[i].isFinal) {
                finalSpeech += words;
            } else {
                presentWords += words;
            }
        }

        commandInput.value = (finalSpeech + " " + presentWords).trim();
    };

    recognition.onerror = (event) => {
        voiceStatus.textContent = `Voice recognition error: ${event.error}`;
    };

    recognition.onend = () => {
        voiceButton.disabled = false;
        stopButton.disabled = true;

        if (commandInput.value.trim()) {
            voiceStatus.textContent =
                "voice captured. Check the words, then press Run command.";
        } else {
            voiceStatus.textContent = "No speech was captured. Please try again.";
        }
    };

    recognition.start();
}


function stopRecognition() {
    if (recognition) {
        recognition.stop();
    }
}


async function deleteProduct(productId) {
    const confirmed = window.confirm("Delete this product from stock?");
    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`/api/stock/${productId}`, {
            method: "DELETE"
        });
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Could not delete product.");
        }

        showMessages("Product deleted.");
        await loadStocking(searchInput.value.trim());
    } catch (error) {
        showMessages(error.message, true);
    }
}


voiceButton.addEventListener("click", startVoiceRecognition);
stopButton.addEventListener("click", stopRecognition);

runButton.addEventListener("click", () => {
    readCommands(commandInput.value);
});

commandInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        readCommands(commandInput.value);
    }
});

document.getElementById("refresh-stock").addEventListener("click", () => {
    loadStocking(searchInput.value.trim());
});

searchInput.addEventListener("input", () => {
    loadStocking(searchInput.value.trim());
});

loadStocking();
