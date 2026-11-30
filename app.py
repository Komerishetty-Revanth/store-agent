import math
import os
import re
import sqlite3
from datetime import datetime
from difflib import get_close_matches

from flask import Flask, request, jsonify, render_template

app = Flask(__name__)
DB_FILE = os.getenv("DB_PATH", "store.db")

# starting items of the shop: name, price, unit, stock
START_ITEMS = [
    ("sugar", 45, "kg", 50),
    ("rice", 60, "kg", 100),
    ("wheat flour", 40, "kg", 80),
    ("salt", 20, "packet", 40),
    ("tea", 120, "packet", 30),
    ("biscuit", 10, "packet", 100),
    ("milk", 30, "packet", 40),
    ("oil", 150, "litre", 30),
    ("soap", 35, "piece", 60),
    ("eggs", 7, "piece", 120),
    ("dal", 110, "kg", 40),
    ("maggi", 14, "packet", 80),
]

# hindi / other names people say in shop
OTHER_NAMES = {
    "cheeni": "sugar", "shakkar": "sugar",
    "chawal": "rice",
    "atta": "wheat flour", "flour": "wheat flour",
    "namak": "salt",
    "chai": "tea",
    "doodh": "milk",
    "tel": "oil",
    "sabun": "soap",
    "anda": "eggs", "egg": "eggs",
    "daal": "dal",
    "noodles": "maggi",
}

# number words
WORD_NUMBERS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "ek": 1, "do": 2, "teen": 3, "char": 4, "paanch": 5,
    "panch": 5, "chhe": 6, "saat": 7, "aath": 8, "nau": 9, "das": 10,
    "half": 0.5, "aadha": 0.5, "dozen": 12,
}

UNIT_WORDS = ["kg", "kilo", "kilos", "litre", "liter", "packet", "packets",
              "piece", "pieces", "pcs", "gram", "grams"]

SKIP_WORDS = ["add", "please", "give", "me", "a", "an", "of", "the", "de", "dena"]


def positive_number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        number = float(value)
    except (OverflowError, ValueError):
        return None
    return number if math.isfinite(number) and number > 0 else None


def get_db():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def setup_database():
    conn = get_db()
    conn.execute("CREATE TABLE IF NOT EXISTS products "
                 "(name TEXT PRIMARY KEY, price REAL, unit TEXT, stock REAL)")
    conn.execute("CREATE TABLE IF NOT EXISTS bills "
                 "(id INTEGER PRIMARY KEY AUTOINCREMENT, total REAL, "
                 "customer TEXT, paid INTEGER, created TEXT)")
    conn.execute("CREATE TABLE IF NOT EXISTS bill_items "
                 "(bill_id INTEGER, name TEXT, qty REAL, price REAL)")
    count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    if count == 0:
        conn.executemany("INSERT INTO products VALUES (?,?,?,?)", START_ITEMS)
    conn.commit()
    conn.close()


def find_product(words):
    """try to find which product the words mean"""
    conn = get_db()
    rows = conn.execute("SELECT name FROM products").fetchall()
    conn.close()
    names = [r["name"] for r in rows]

    full = " ".join(words)
    if full in names:
        return full
    if full in OTHER_NAMES:
        return OTHER_NAMES[full]

    for w in words:
        if w in names:
            return w
        if w in OTHER_NAMES:
            return OTHER_NAMES[w]

    for w in words:
        if len(w) > 3:
            matches = get_close_matches(w, names, n=1, cutoff=0.75)
            if matches:
                return matches[0]
    return None


def get_number(word):
    if re.match(r"^\d+(\.\d+)?$", word):
        return float(word)
    if word in WORD_NUMBERS:
        return WORD_NUMBERS[word]
    return None


def read_order(text):
    """turn spoken sentence into list of items"""
    text = text.lower().replace(",", " and ")
    pieces = re.split(r" and | aur | then ", text)

    found = []
    not_found = []

    for piece in pieces:
        qty = 1
        words = []
        in_grams = False

        for w in piece.split():
            num = get_number(w)
            if num is not None and len(words) == 0:
                qty = num
            elif w in ("gram", "grams"):
                in_grams = True
            elif w in UNIT_WORDS or w in SKIP_WORDS:
                continue
            else:
                words.append(w)

        if len(words) == 0:
            continue

        name = find_product(words)
        if name is None:
            not_found.append(" ".join(words))
            continue

        conn = get_db()
        p = conn.execute("SELECT * FROM products WHERE name = ?", (name,)).fetchone()
        conn.close()

        if in_grams:
            qty = qty / 1000   # grams to kg

        found.append({
            "name": name,
            "qty": qty,
            "unit": p["unit"],
            "price": p["price"],
            "stock": p["stock"],
        })

    return found, not_found


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/parse", methods=["POST"])
def parse_voice():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request must be a JSON object"}), 400

    text = data.get("text", "")
    if not isinstance(text, str):
        return jsonify({"error": "Order text must be a string"}), 400
    text = text.strip()

    if text == "":
        return jsonify({"error": "Nothing heard, try again"}), 400

    # special words
    if text.lower() in ["clear", "cancel", "reset"]:
        return jsonify({"command": "clear"})
    if text.lower() in ["total", "bill", "done", "checkout", "hisab"]:
        return jsonify({"command": "checkout"})

    items, not_found = read_order(text)
    return jsonify({"items": items, "unknown": not_found})


@app.route("/api/checkout", methods=["POST"])
def checkout():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request must be a JSON object"}), 400

    items = data.get("items", [])

    if not isinstance(items, list) or not items:
        return jsonify({"error": "Cart must contain at least one item"}), 400

    customer = data.get("customer") or "Walk-in"
    paid = data.get("paid", True)
    if not isinstance(customer, str) or not isinstance(paid, bool):
        return jsonify({"error": "Customer must be text and paid must be true or false"}), 400

    normalized_items = []
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("name"), str):
            return jsonify({"error": "Each item must have a product name"}), 400
        qty = positive_number(item.get("qty"))
        if qty is None:
            return jsonify({"error": "Item quantity must be a positive number"}), 400
        normalized_items.append((item["name"], qty))

    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        bill_items = []
        total = 0
        for name, qty in normalized_items:
            product = conn.execute(
                "SELECT name, price FROM products WHERE name = ?",
                (name,),
            ).fetchone()
            if product is None:
                conn.rollback()
                return jsonify({"error": f"Unknown product: {name}"}), 400

            price = product["price"]
            line_total = qty * price
            if not math.isfinite(line_total) or not math.isfinite(total + line_total):
                conn.rollback()
                return jsonify({"error": "Order total is too large"}), 400
            bill_items.append((product["name"], qty, price))
            total += line_total

        total = round(total, 2)
        cur = conn.execute(
            "INSERT INTO bills (total, customer, paid, created) VALUES (?,?,?,?)",
            (total, customer, int(paid), now),
        )
        bill_id = cur.lastrowid

        for name, qty, price in bill_items:
            conn.execute(
                "INSERT INTO bill_items VALUES (?,?,?,?)",
                (bill_id, name, qty, price),
            )
            conn.execute(
                "UPDATE products SET stock = MAX(0, stock - ?) WHERE name = ?",
                (qty, name),
            )

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return jsonify({"bill_id": bill_id, "total": total})


@app.route("/api/products")
def all_products():
    conn = get_db()
    rows = conn.execute("SELECT * FROM products ORDER BY name").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/restock", methods=["POST"])
def restock():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request must be a JSON object"}), 400

    name = data.get("name")
    qty = positive_number(data.get("qty"))
    if not isinstance(name, str) or not name:
        return jsonify({"error": "Product name is required"}), 400
    if qty is None:
        return jsonify({"error": "Restock quantity must be a positive number"}), 400

    conn = get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        product = conn.execute(
            "SELECT stock FROM products WHERE name = ?",
            (name,),
        ).fetchone()
        if product is None:
            conn.rollback()
            return jsonify({"error": f"Unknown product: {name}"}), 404
        new_stock = product["stock"] + qty
        if not math.isfinite(new_stock):
            conn.rollback()
            return jsonify({"error": "Restock quantity is too large"}), 400
        conn.execute(
            "UPDATE products SET stock = ? WHERE name = ?",
            (new_stock, name),
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return jsonify({"ok": True})


@app.route("/api/bills")
def recent_bills():
    today = datetime.now().strftime("%Y-%m-%d")
    conn = get_db()
    rows = conn.execute("SELECT * FROM bills ORDER BY id DESC LIMIT 10").fetchall()
    sales = conn.execute("SELECT SUM(total) FROM bills WHERE created LIKE ?",
                         (today + "%",)).fetchone()[0]
    conn.close()
    return jsonify({"bills": [dict(r) for r in rows], "today_sales": sales or 0})


@app.route("/api/udhar")
def udhar_list():
    conn = get_db()
    rows = conn.execute("SELECT customer, SUM(total) AS due FROM bills "
                        "WHERE paid = 0 GROUP BY customer").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/udhar/pay", methods=["POST"])
def udhar_pay():
    # customer paid everything, mark old bills paid
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request must be a JSON object"}), 400
    name = data.get("customer", "")
    if not isinstance(name, str) or not name:
        return jsonify({"error": "Customer name is required"}), 400

    conn = get_db()
    try:
        conn.execute("UPDATE bills SET paid = 1 WHERE customer = ?", (name,))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return jsonify({"ok": True})


@app.route("/api/lowstock")
def low_stock():
    conn = get_db()
    rows = conn.execute("SELECT name, stock, unit FROM products "
                        "WHERE stock < 10 ORDER BY stock").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


setup_database()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=3000)
