# Store demo script

## Start the demo

Run the one-line command in the README and wait for Docker Compose to finish starting the app. Open `http://localhost:3000`.

## What to say

“This is a small store dashboard for taking orders and keeping track of stock. The overview shows today’s sales, products, low-stock items, and customer credit.”

“I can type an order in everyday language. For example, I’ll enter `2 kg chawal and 1 chai`. The app matches those names to products in the catalogue and adds them to the current order.”

“The order total updates as I change quantities. I can enter a customer name, mark the sale paid or unpaid, and complete it. The stock and recent bills then refresh.”

“The inventory table lets me search products and restock one. The credit section shows unpaid customer balances and lets me mark them paid.”

“This demo runs only on my computer. The database is kept in Docker’s local volume, so it remains after I stop and restart the app.”

## Suggested walkthrough

1. Point out the dashboard summary and inventory list.
2. Enter `2 kg chawal and 1 chai`, then add the parsed items to the order.
3. Show the total and change a quantity to demonstrate recalculation.
4. Enter a demo customer name, complete the sale, and show the updated stock and recent bill.
5. Use **Restock** on a product and show its new quantity.
6. Optionally create an unpaid demo sale and show the customer balance section.

Use demo customer details only. Press `Ctrl+C` in the terminal to stop the app.
