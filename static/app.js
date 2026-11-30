"use strict";

const $ = (selector) => document.querySelector(selector);
const state = {
  products: [],
  cart: [],
  toastTimer: null,
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
});

function money(value) {
  return currency.format(Number(value) || 0);
}

function safeText(value) {
  const escapedCharacters = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => escapedCharacters[character],
  );
}

function showToast(message, isError = false) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");

  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }

  return payload;
}

function renderCart() {
  const container = $("#cart-items");
  const total = state.cart.reduce(
    (sum, item) => sum + item.qty * item.price,
    0,
  );

  $("#cart-total").textContent = money(total);
  $("#cart-count").textContent =
    `${state.cart.length} ${state.cart.length === 1 ? "item" : "items"}`;
  $("#checkout-button").disabled = state.cart.length === 0;

  if (state.cart.length === 0) {
    container.innerHTML = `
      <div class="empty-cart">
        <span>＋</span>
        <strong>Your order is empty</strong>
        <small>Add items using the box above</small>
      </div>
    `;
    return;
  }

  container.innerHTML = state.cart.map((item, index) => `
    <div class="cart-row">
      <div class="cart-product">
        <strong>${safeText(item.name)}</strong>
        <small>${money(item.price)} / ${safeText(item.unit)}</small>
      </div>
      <input
        class="qty-input"
        type="number"
        min="0.01"
        step="any"
        value="${safeText(item.qty)}"
        aria-label="Quantity of ${safeText(item.name)}"
        data-qty-index="${index}"
      >
      <span class="cart-line-total">${money(item.qty * item.price)}</span>
      <button
        class="remove-item"
        type="button"
        aria-label="Remove ${safeText(item.name)}"
        data-remove-index="${index}"
      >×</button>
    </div>
  `).join("");
}

function addItem(item) {
  const existingItem = state.cart.find((line) => line.name === item.name);

  if (existingItem) {
    existingItem.qty += Number(item.qty);
    return;
  }

  state.cart.push({
    ...item,
    qty: Number(item.qty),
  });
}

function renderProducts() {
  const query = $("#product-search").value.trim().toLowerCase();
  const products = state.products.filter((item) =>
    item.name.toLowerCase().includes(query),
  );
  const body = $("#products-body");

  if (products.length === 0) {
    body.innerHTML = `
      <tr>
        <td colspan="5" class="no-data">No matching products found.</td>
      </tr>
    `;
    return;
  }

  body.innerHTML = products.map((product) => {
    const lowStock = Number(product.stock) < 10;

    return `
      <tr>
        <td>${safeText(product.name)}</td>
        <td>${money(product.price)} / ${safeText(product.unit)}</td>
        <td>${safeText(product.stock)} ${safeText(product.unit)}</td>
        <td>
          <span class="status ${lowStock ? "low" : ""}">
            ${lowStock ? "Low stock" : "In stock"}
          </span>
        </td>
        <td>
          <button
            class="restock-button"
            type="button"
            data-restock-name="${safeText(product.name)}"
          >＋ Restock</button>
        </td>
      </tr>
    `;
  }).join("");
}

function renderLowStock(items) {
  $("#low-stock-count").textContent = String(items.length);
  const container = $("#low-stock-list");

  if (items.length === 0) {
    container.innerHTML = `
      <div class="no-data">All products have healthy stock levels.</div>
    `;
    return;
  }

  container.innerHTML = items.slice(0, 5).map((item) => `
    <div class="stock-row">
      <div class="stock-name">
        <span class="product-dot">${safeText(item.name.slice(0, 1))}</span>
        <span>
          <strong>${safeText(item.name)}</strong>
          <small>Reorder soon</small>
        </span>
      </div>
      <div class="stock-amount">
        <strong>${safeText(item.stock)} ${safeText(item.unit)}</strong>
        <small>remaining</small>
      </div>
    </div>
  `).join("");
}

function renderBills(data) {
  const container = $("#bills-list");
  $("#sales-today").textContent = money(data.today_sales);

  if (data.bills.length === 0) {
    container.innerHTML = `
      <div class="no-data">Your first sale will show up here.</div>
    `;
    return;
  }

  container.innerHTML = data.bills.map((bill) => `
    <div class="activity-row">
      <div class="activity-main">
        <strong>${safeText(bill.customer || "Walk-in")} · #${safeText(bill.id)}</strong>
        <small>${safeText(bill.created)}</small>
      </div>
      <div class="activity-amount">
        <strong>${money(bill.total)}</strong>
        <small class="${bill.paid ? "paid-tag" : "due-tag"}">
          ${bill.paid ? "Paid" : "Credit"}
        </small>
      </div>
    </div>
  `).join("");
}

function renderUdhar(customers) {
  const container = $("#udhar-list");
  $("#udhar-count").textContent = String(customers.length);
  $("#credit-customer-count").textContent =
    `${customers.length} ${customers.length === 1 ? "customer" : "customers"} with a balance`;

  const totalDue = customers.reduce(
    (sum, customer) => sum + Number(customer.due),
    0,
  );
  $("#credit-total").textContent = money(totalDue);

  if (customers.length === 0) {
    container.innerHTML = `
      <div class="no-data">No outstanding customer balances.</div>
    `;
    return;
  }

  container.innerHTML = customers.map((customer) => `
    <div class="activity-row">
      <div class="activity-main">
        <strong>${safeText(customer.customer)}</strong>
        <small>Outstanding balance</small>
      </div>
      <div class="activity-amount">
        <strong>${money(customer.due)}</strong>
        <button
          class="collect-button"
          type="button"
          data-paid-customer="${safeText(customer.customer)}"
        >Mark paid</button>
      </div>
    </div>
  `).join("");
}

async function refreshDashboard() {
  const refreshButton = $("#refresh-button");
  refreshButton.disabled = true;

  try {
    const [products, bills, customers, lowStock] = await Promise.all([
      api("/api/products"),
      api("/api/bills"),
      api("/api/udhar"),
      api("/api/lowstock"),
    ]);

    state.products = products;
    $("#product-count").textContent = String(products.length);
    renderProducts();
    renderBills(bills);
    renderUdhar(customers);
    renderLowStock(lowStock);
  } catch (error) {
    showToast(error.message || "Unable to load store data.", true);
  } finally {
    refreshButton.disabled = false;
  }
}

function setNotice(message, isError = false) {
  const notice = $("#parse-notice");
  notice.textContent = message;
  notice.classList.toggle("error", isError);
  notice.hidden = !message;
}

async function parseOrder() {
  const input = $("#order-input");
  const text = input.value.trim();

  if (!text) {
    setNotice("Enter an order first, for example “2 rice and 1 tea”.", true);
    input.focus();
    return;
  }

  $("#add-order-button").disabled = true;
  setNotice("");

  try {
    const result = await api("/api/parse", {
      method: "POST",
      body: JSON.stringify({ text }),
    });

    if (result.command === "clear") {
      state.cart = [];
      renderCart();
      input.value = "";
      setNotice("");
      return;
    }

    if (result.command === "checkout") {
      $("#checkout-button").click();
      return;
    }

    for (const item of result.items || []) {
      addItem(item);
    }
    renderCart();

    const unknownItems = result.unknown || [];
    if (unknownItems.length > 0) {
      setNotice(
        `Couldn't recognize: ${unknownItems.join(", ")}. Check the product name and try again.`,
        true,
      );
    } else if (result.items?.length) {
      const itemWord = result.items.length === 1 ? "item" : "items";
      setNotice(`${result.items.length} ${itemWord} added to the order.`);
    } else {
      setNotice("No products found. Try a product name from your inventory.", true);
    }

    input.value = "";
  } catch (error) {
    setNotice(error.message || "Couldn't parse that order.", true);
  } finally {
    $("#add-order-button").disabled = false;
  }
}

async function completeSale() {
  if (state.cart.length === 0) {
    return;
  }

  const invalidQuantity = state.cart.some(
    (item) => !Number.isFinite(item.qty) || item.qty <= 0,
  );
  if (invalidQuantity) {
    showToast("Each quantity must be greater than zero.", true);
    return;
  }

  const outOfStock = state.cart.find((item) => {
    const product = state.products.find((entry) => entry.name === item.name);
    return product && item.qty > Number(product.stock);
  });

  if (outOfStock) {
    const message =
      `${outOfStock.name} has only ${outOfStock.stock} ${outOfStock.unit} in stock. Complete sale anyway?`;
    if (!window.confirm(message)) {
      return;
    }
  }

  const button = $("#checkout-button");
  button.disabled = true;

  try {
    const result = await api("/api/checkout", {
      method: "POST",
      body: JSON.stringify({
        items: state.cart.map(({ name, qty, price }) => ({ name, qty, price })),
        customer: $("#customer-name").value.trim() || "Walk-in",
        paid: $("#paid-status").checked,
      }),
    });

    state.cart = [];
    $("#customer-name").value = "";
    renderCart();
    showToast(`Sale #${result.bill_id} completed · ${money(result.total)}`);
    await refreshDashboard();
  } catch (error) {
    showToast(error.message || "Checkout failed. Please try again.", true);
  } finally {
    button.disabled = state.cart.length === 0;
  }
}

async function restockProduct(name) {
  const product = state.products.find((item) => item.name === name);
  if (!product) {
    return;
  }

  const value = window.prompt(
    `How many ${product.unit} of ${product.name} should be added?`,
    "10",
  );
  if (value === null) {
    return;
  }

  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    showToast("Enter a restock quantity greater than zero.", true);
    return;
  }

  try {
    await api("/api/restocking", {
      method: "POST",
      body: JSON.stringify({ name, qty: quantity }),
    });
    showToast(`${product.name} restocked.`);
    await refreshDashboard();
  } catch (error) {
    showToast(error.message || "Restock failed.", true);
  }
}

async function markCustomerPaid(customer) {
  if (!window.confirm(`Mark all outstanding bills for ${customer} as paid?`)) {
    return;
  }

  try {
    await api("/api/udhar/pay", {
      method: "POST",
      body: JSON.stringify({ customer }),
    });
    showToast("Customer balance marked as paid.");
    await refreshDashboard();
  } catch (error) {
    showToast(error.message || "Couldn't update the customer balance.", true);
  }
}

function setupVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const button = $("#voice-button");

  if (!SpeechRecognition) {
    button.title = "Voice input is not supported by this browser";
    button.addEventListener("click", () => {
      showToast(
        "Voice input is not supported in this browser. You can type the order instead.",
        true,
      );
    });
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  button.addEventListener("click", () => {
    try {
      recognition.start();
    } catch {
      showToast("Voice input is already listening.", true);
    }
  });

  recognition.addEventListener("start", () => {
    button.classList.add("listening");
    $("#voice-status").textContent = "Listening…";
  });

  recognition.addEventListener("result", (event) => {
    $("#order-input").value = event.results[0][0].transcript;
    $("#voice-status").textContent = "Got it. Review and add the order.";
  });

  recognition.addEventListener("error", (event) => {
    $("#voice-status").textContent =
      event.error === "not-allowed"
        ? "Microphone permission denied."
        : "Couldn't hear that. Try again.";
  });

  recognition.addEventListener("end", () => {
    button.classList.remove("listening");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  $("#today-label").textContent = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  $("#new-order-button").addEventListener("click", () => {
    $("#new-order").scrollIntoView({ behavior: "smooth", block: "start" });
    $("#order-input").focus({ preventScroll: true });
  });

  $("#add-order-button").addEventListener("click", parseOrder);
  $("#order-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      parseOrder();
    }
  });
  $("#checkout-button").addEventListener("click", completeSale);
  $("#product-search").addEventListener("input", renderProducts);
  $("#refresh-button").addEventListener("click", refreshDashboard);

  $("#cart-items").addEventListener("change", (event) => {
    const index = Number(event.target.dataset.qtyIndex);
    if (!Number.isInteger(index) || !state.cart[index]) {
      return;
    }

    const quantity = Number(event.target.value);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      showToast("Quantity must be greater than zero.", true);
      renderCart();
      return;
    }

    state.cart[index].qty = quantity;
    renderCart();
  });

  $("#cart-items").addEventListener("click", (event) => {
    const index = Number(event.target.dataset.removeIndex);
    if (!Number.isInteger(index) || !state.cart[index]) {
      return;
    }

    state.cart.splice(index, 1);
    renderCart();
  });

  $("#products-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-restock-name]");
    if (button) {
      restockProduct(button.dataset.restockName);
    }
  });

  $("#udhar-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-paid-customer]");
    if (button) {
      markCustomerPaid(button.dataset.paidCustomer);
    }
  });

  setupVoiceInput();
  refreshDashboard();
});
