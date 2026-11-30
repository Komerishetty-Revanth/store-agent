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

        products.forEach((product) => {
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
        return false;
    }

    showMessages(
        `${exactProduct.product_name}: ${exactProduct.quantity} ${exactProduct.unit} available.`
    );
    return true;
}


function finishCommand(action, submittedCommand) {
    action.then((succeeded) => {
        if (succeeded === false || commandInput.value.trim() !== submittedCommand) {
            return;
        }

        commandInput.value = "";
        finalSpeech = "";
        voiceStatus.textContent = "";
    }).catch((error) => {
        showMessages(error.message, true);
    });
}


const localizedNumbers = {
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5,
    "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
    "ఒకటి": 1, "ఒక": 1, "రెండు": 2, "మూడు": 3, "నాలుగు": 4,
    "ఐదు": 5, "ఆరు": 6, "ఏడు": 7, "ఎనిమిది": 8, "తొమ్మిది": 9,
    "పది": 10,
    "ek": 1, "do": 2, "teen": 3, "char": 4, "panch": 5, "paanch": 5,
    "chhe": 6, "cheh": 6, "saat": 7, "aath": 8, "nau": 9, "das": 10,
    "okati": 1, "rendu": 2, "moodu": 3, "nalugu": 4, "aidu": 5,
    "aaru": 6, "edu": 7, "enimidi": 8, "tommidi": 9, "padi": 10
};

const localizedAddWords = new Set([
    "add",
    "जोड़ो", "जोड़ें", "जोड़िए", "डालो", "डालें", "बढ़ाओ", "मिलाओ",
    "jodo", "jod", "dalo", "daalo", "badhao",
    "జోడించు", "జోడించండి", "చేర్చు", "చేర్చండి", "వేయండి", "పెట్టండి",
    "కలపండి", "పెంచండి", "jodinchu", "kalapandi"
]);

const localizedRemoveWords = new Set([
    "remove", "delete",
    "हटाओ", "हटाएं", "हटाइए", "निकालो", "निकालें", "मिटाओ",
    "hatao", "hataiye", "nikalo", "nikale", "mitao",
    "తొలగించు", "తొలగించండి", "తీసేయి", "తీసేయండి", "తీసివేయి",
    "తీసివేయండి", "తీయండి", "tolaginchu", "tolaginchandi",
    "teesey", "teeseyandi", "teesiveyandi", "teeyandi"
]);

const localizedReviewWords = new Set([
    "review", "check", "देखो", "देखें", "बताओ", "बताइए", "बताएं", "दिखाओ", "चेक", "जांच",
    "जाँच", "कितना", "कितनी", "कितने", "dekho", "batao", "dikhao", "kitna",
    "చూడండి", "చూడు", "చెప్పండి", "చెప్పు", "చెక్", "ఎంత", "ఎన్ని",
    "ఏమిటి", "ఏముంది", "చూపించు", "chudandi", "cheppandi", "entha"
]);

const localizedProductAliases = {
    "दूध": "milk", "పాలు": "milk",
    "चीनी": "sugar", "शक्कर": "sugar", "చక్కెర": "sugar",
    "चावल": "rice", "బియ్యం": "rice",
    "आटा": "wheat flour", "పిండి": "wheat flour",
    "नमक": "salt", "ఉప్పు": "salt",
    "चाय": "tea", "టీ": "tea",
    "तेल": "oil", "నూనె": "oil",
    "साबुन": "soap", "సబ్బు": "soap",
    "अंडा": "eggs", "अंडे": "eggs", "గుడ్డు": "eggs", "గుడ్లు": "eggs",
    "दाल": "dal", "పప్పు": "dal",
    "मैगी": "maggi", "మ్యాగీ": "maggi"
};

const localizedUnits = {
    "kg": "kg", "kilo": "kg", "kilos": "kg", "kilogram": "kg",
    "kilograms": "kg", "किलो": "kg", "किलोग्राम": "kg",
    "కిలో": "kg", "కిలోలు": "kg", "కిలోల": "kg",
    "కిలోగ్రాము": "kg", "కిలోగ్రాములు": "kg",
    "g": "g", "gram": "g", "grams": "g", "ग्राम": "g",
    "గ్రాము": "g", "గ్రాములు": "g", "గ్రాముల": "g",
    "l": "litre", "litre": "litre", "litres": "litre",
    "liter": "litre", "liters": "litre", "लीटर": "litre",
    "లీటరు": "litre", "లీటర్లు": "litre", "లీటర్ల": "litre",
    "packet": "packets", "packets": "packets", "पैकेट": "packets",
    "पैकेटों": "packets", "पैकेट्स": "packets",
    "ప్యాకెట్": "packets", "ప్యాకెట్లు": "packets", "ప్యాకెట్ల": "packets",
    "piece": "pieces", "pieces": "pieces", "पीस": "pieces",
    "टुकड़े": "pieces", "పీసు": "pieces", "పీసులు": "pieces",
    "box": "boxes", "boxes": "boxes", "बॉक्स": "boxes", "डिब्बे": "boxes",
    "బాక్స్": "boxes", "పెట్టె": "boxes",
    "bottle": "bottles", "bottles": "bottles", "बोतल": "bottles",
    "बोतलें": "bottles", "సీసా": "bottles", "సీసాలు": "bottles",
    "unit": "units", "units": "units", "इकाई": "units",
    "యూనిట్": "units", "యూనిట్లు": "units"
};

const localizedFillers = new Set([
    "of", "the", "please", "stock", "स्टॉक", "में", "का", "की", "के",
    "को", "से", "कृपया", "है", "हैं", "मेंसे",
    "mein", "me", "ka", "ki", "ke", "ko", "se", "hai", "hain",
    "లో", "కు", "కి", "యొక్క", "స్టాక్", "దయచేసి",
    "ఉంది", "ఉన్నాయి", "లోని", "నిల్వ", "lo", "ku", "ki", "yokka"
]);

const localizedReviewFillers = new Set([
    "of", "the", "please", "stock", "स्टॉक", "में", "का", "की", "के",
    "को", "से", "कृपया", "है", "हैं", "मेंसे",
    "mein", "me", "ka", "ki", "ke", "ko", "se", "hai", "hain",
    "లో", "కు", "కి", "యొక్క", "స్టాక్", "దయచేసి",
    "ఉంది", "ఉన్నాయి", "లోని", "నిల్వ", "lo", "ku", "ki", "yokka"
]);

function readLocalizedCommands(command, submittedCommand) {
    const words = command
        .toLowerCase()
        .replace(/[.,!?।]/g, " ")
        .trim()
        .split(/\s+/);
    const isAdding = words.some((word) => localizedAddWords.has(word));
    const isRemoving = words.some((word) => localizedRemoveWords.has(word));
    const productWords = words.map((word) => localizedProductAliases[word] || word);

    if (isRemoving) {
        const productName = productWords
            .filter((word) =>
                !localizedRemoveWords.has(word) &&
                !localizedFillers.has(word) &&
                !localizedUnits[word]
            )
            .join(" ");

        if (!productName) {
            showMessages("Please include the product name you want to remove.", true);
            return true;
        }

        finishCommand(removeStock(productName), submittedCommand);
        return true;
    }

    if (isAdding) {
        const quantityWord = words.find((word) =>
            /^\d+(?:\.\d+)?$/.test(word) ||
            Object.prototype.hasOwnProperty.call(localizedNumbers, word)
        );
        const quantity = quantityWord
            ? Number(quantityWord) || localizedNumbers[quantityWord]
            : null;

        if (!quantity || quantity <= 0) {
            showMessages("Please include a quantity, for example: 10 पैकेट दूध जोड़ो.", true);
            return true;
        }

        const unitWord = words.find((word) => localizedUnits[word]);
        const unit = localizedUnits[unitWord] || "units";
        const productName = productWords
            .filter((word) =>
                !/^\d+(?:\.\d+)?$/.test(word) &&
                !Object.prototype.hasOwnProperty.call(localizedNumbers, word) &&
                !localizedUnits[word] &&
                !localizedAddWords.has(word) &&
                !localizedReviewFillers.has(word)
            )
            .join(" ");

        if (!productName) {
            showMessages("Please include the product name in your command.", true);
            return true;
        }

        finishCommand(addStocks(productName, quantity, unit), submittedCommand);
        return true;
    }

    if (words.some((word) => localizedReviewWords.has(word))) {
        const productName = productWords
            .filter((word) =>
                !localizedReviewWords.has(word) &&
                !localizedReviewFillers.has(word) &&
                !localizedAddWords.has(word) &&
                !localizedUnits[word]
            )
            .join(" ");

        if (!productName) {
            showMessages("Please say the product name you want to review.", true);
            return true;
        }

        finishCommand(reviewStock(productName), submittedCommand);
        return true;
    }

    return false;
}


function readCommands(command) {
    const cleanCommand = command.trim().toLowerCase();
    const submittedCommand = commandInput.value.trim();

    if (readLocalizedCommands(cleanCommand, submittedCommand)) {
        return;
    }

    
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

        finishCommand(
            addStocks(productName, quantity, normalUnit(unit)),
            submittedCommand
        );
        return;
    }

    const removeMatch = cleanCommand.match(/^(?:remove|delete)\s+(.+)$/);
    if (removeMatch) {
        finishCommand(removeStock(removeMatch[1].trim()), submittedCommand);
        return;
    }
    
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

        finishCommand(reviewStock(productName), submittedCommand);
        return;
    }

    showMessages(
        "Command not recognised. Try: add 10 packets of milk, or review milk stock.",
        true
    );
}


async function removeStock(productName) {
    const response = await fetch(
        `/api/stock?search=${encodeURIComponent(productName)}`
    );

    if (!response.ok) {
        throw new Error("Could not find the product to remove.");
    }

    const products = await response.json();
    const exactProduct = products.find(
        (product) => product.product_name.toLowerCase() === productName.toLowerCase()
    );

    if (!exactProduct) {
        showMessages(`I could not find ${productName} in your stock.`, true);
        return false;
    }

    const confirmed = window.confirm(
        `Remove ${exactProduct.product_name} from your stock?`
    );
    if (!confirmed) {
        return false;
    }

    return deleteProduct(exactProduct.id, false);
}


function normalUnit(unit) {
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
    recognition.continuous = true;
    recognition.interimResults = true;

    finalSpeech = "";
    commandInput.value = "";
    voiceStatus.textContent = "Listening... speak your stock command, then press Stop.";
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


async function deleteProduct(productId, confirmRemoval = true) {
    const confirmed = !confirmRemoval ||
        window.confirm("Delete this product from stock?");
    if (!confirmed) {
        return false;
    }

    try {
        const response = await fetch(`/api/stock/${productId}`, {
            method: "DELETE"
        });
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Could not delete product.");
        }

        showMessages("Product removed.");
        await loadStocking(searchInput.value.trim());
        return true;
    } catch (error) {
        showMessages(error.message, true);
        return false;
    }
}


voiceButton.addEventListener("click", VoiceRecognition);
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
