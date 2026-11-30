import math
import os
import sqlite3
from pathlib import Path
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
DATABASE = Path(os.environ.get("DB_PATH", Path(__file__).with_name("stock.db")))


def connect_db():
    """Open the local stock database."""
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def add_table():
    """Create the stock table the first time the program runs."""
    with connect_db() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS stock (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_name TEXT NOT NULL COLLATE NOCASE UNIQUE,
                quantity REAL NOT NULL DEFAULT 0,
                unit TEXT NOT NULL DEFAULT 'units'
            )
            """
        )


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/stock", methods=["GET"])
def geting_stock():
    search = request.args.get("search", "").strip()

    with connect_db() as connection:
        if search:
            rows = connection.execute(
                "SELECT id, product_name, quantity, unit FROM stock "
                "WHERE product_name LIKE ? ORDER BY product_name",
                (f"%{search}%",),
            ).fetchall()
        else:
            rows = connection.execute(
                "SELECT id, product_name, quantity, unit FROM stock "
                "ORDER BY product_name"
                "product_name COLLATE NOCASE"
            ).fetchall()

    return jsonify([dict(row) for row in rows])


@app.route("/api/stock/add", methods=["POST"])
def adding_stock():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Request must be a JSON object."}), 400

    products_name = data.get("product_name", "")
    if not isinstance(products_name, str):
        return jsonify({"error": "Please provide a perfect product name."}), 400
    products_name = products_name.strip()

    unit = data.get("unit", "units")
    if not isinstance(unit, str):
        return jsonify({"error": "Unit must be text."}), 400
    unit = unit.strip() or "units"

    raw_quantity = data.get("quantity", 0)
    if isinstance(raw_quantity, bool):
        return jsonify({"error": "Quantity must be a number."}), 400

    try:
        quantity = float(raw_quantity)
    except (OverflowError, TypeError, ValueError):
        return jsonify({"error": "Quantity must be a number."}), 400

    if not products_name:
        return jsonify({"error": "Please provide a product name."}), 400

    if not math.isfinite(quantity) or quantity <= 0:
        return jsonify({"error": "Quantity must be a finite number greater than zero."}), 400

    with connect_db() as connection:
        connection.execute(
            """
            INSERT INTO stock (product_name, quantity, unit)
            VALUES (?, ?, ?)
            ON CONFLICT(product_name)
            DO UPDATE SET
                quantity = stock.quantity + excluded.quantity,
                unit = excluded.unit
            """,
            (products_name, quantity, unit),
        )
        row = connection.execute(
            "SELECT id, product_name, quantity, unit FROM stock "
            "WHERE product_name = ?",
            (products_name,),
        ).fetchone()

    return jsonify({"message": "Stock added successfully.", "product": dict(row)})


@app.route("/api/stock/<int:product_id>", methods=["DELETE"])
def remove_stock(product_id):
    with connect_db() as connection:
        result = connection.execute(
            "DELETE FROM stock WHERE id = ?", (product_id,)
        )

    if result.rowcount == 0:
        return jsonify({"error": "Product was not found."}), 404

    return jsonify({"message": "Product deleted."})


@app.route("/api/health", methods=["GET"])
def work():
    return jsonify({"status": "ok"})


add_table()

if __name__ == "__main__":
    app.run(debug=True)
