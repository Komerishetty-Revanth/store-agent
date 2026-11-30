import os
import tempfile
import unittest
from pathlib import Path


_temp_dir = tempfile.TemporaryDirectory()
os.environ["DB_PATH"] = str(Path(_temp_dir.name) / "test-store.db")

import app as store_app


class StoreApiTests(unittest.TestCase):
    def setUp(self):
        test_db = Path(_temp_dir.name) / f"{self._testMethodName}.db"
        if test_db.exists():
            test_db.unlink()
        store_app.DB_FILE = str(test_db)
        store_app.setup_database()
        self.client = store_app.app.test_client()

    def test_parse_rejects_non_string_order(self):
        response = self.client.post("/api/parse", json={"text": ["rice"]})

        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.get_json())

    def test_parse_recognizes_small_spelling_mistake(self):
        response = self.client.post("/api/parse", json={"text": "1 sugr"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["items"][0]["name"], "sugar")

    def test_checkout_uses_catalogue_price(self):
        response = self.client.post(
            "/api/checkout",
            json={
                "items": [{"name": "rice", "qty": 2, "price": 0.01}],
                "paid": True,
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["total"], 120)

    def test_checkout_rejects_unknown_product_without_creating_bill(self):
        response = self.client.post(
            "/api/checkout",
            json={"items": [{"name": "not in catalogue", "qty": 1}]},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.get("/api/bills").get_json()["bills"], [])

    def test_checkout_rejects_invalid_quantity(self):
        for quantity in (0, -1, float("inf"), True):
            with self.subTest(quantity=quantity):
                response = self.client.post(
                    "/api/checkout",
                    json={"items": [{"name": "rice", "qty": quantity}]},
                )
                self.assertEqual(response.status_code, 400)

    def test_restock_rejects_invalid_amount_and_unknown_product(self):
        invalid_amount = self.client.post(
            "/api/restock",
            json={"name": "rice", "qty": -1},
        )
        unknown_product = self.client.post(
            "/api/restock",
            json={"name": "not in catalogue", "qty": 1},
        )

        self.assertEqual(invalid_amount.status_code, 400)
        self.assertEqual(unknown_product.status_code, 404)


if __name__ == "__main__":
    unittest.main()
