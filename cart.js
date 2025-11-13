// cart.js
// Περιέχει: Διαχείριση καλαθιού (order), rendering, qty buttons, υπολογισμοί, helpers

// --- GLOBALS (shared με main.js/menu.js) ---
window.order = window.order || [];
let order = window.order;

// --- Elements ---
const cartTableModern = document.getElementById("cartTableModern");
const cartScrollArea = document.getElementById("cartScrollArea");
const subtotalEl = document.getElementById("subtotal");
const discountEl = document.getElementById("discount");
const totalEl = document.getElementById("total");
const balanceDueEl = document.getElementById("balanceDue");

// --- Render καλάθι ---
function renderCartModern() {
  order = window.order;

  const tbody = cartTableModern.querySelector("tbody");
  tbody.innerHTML = "";
  let subtotal = 0;
  order.forEach((it, i) => {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    let nameHtml = `<strong>${it.name}</strong>`;
    if (it.removals && Object.keys(it.removals).length > 0) {
      const orig = findMenuItem(it.name, it.category);
      let removalArr = orig && orig.ingredients ? orig.ingredients : [];
      let removedNames = Object.keys(it.removals)
        .map(rem => removalArr.find(r => r.name === rem))
        .filter(Boolean)
        .map(r => r.name);
      if (removedNames.length > 0) {
        nameHtml += `<br><span style="font-size:0.98em;color:#b33;">Χωρίς: ${removedNames.join(', ')}</span>`;
      }
    }
    tdName.innerHTML = nameHtml;
    const tdQty = document.createElement("td");
    tdQty.innerHTML = `
      <div class="qty-btn-group">
        <button class="qty-btn" data-action="dec" data-rowidx="${i}">−</button>
        <span>${it.qty}</span>
        <button class="qty-btn" data-action="inc" data-rowidx="${i}">+</button>
      </div>
    `;
    const tdEach = document.createElement("td");
    tdEach.textContent = calcUnitPrice(it).toFixed(2) + "€";
    const lineTotal = calcItemPrice(it);
    const tdTotal = document.createElement("td");
    tdTotal.textContent = lineTotal.toFixed(2) + "€";
    tr.appendChild(tdName);
    tr.appendChild(tdQty);
    tr.appendChild(tdEach);
    tr.appendChild(tdTotal);
    tbody.appendChild(tr);

    subtotal += lineTotal;

    if (it.extras && Object.keys(it.extras).length > 0) {
      const orig = window.MENU[it.category]?.find(p => p.name === it.name);
      let extrasArr = [];
      if (orig && orig.extras) {
        orig.extras.forEach(ex => {
          if (typeof ex === "string") extrasArr.push({ name: ex, price: 0 });
          else extrasArr.push({ name: ex.name, price: Number(ex.price) || 0 });
        });
      }
      Object.entries(it.extras).forEach(([exName, qty]) => {
        const extraObj = extrasArr.find(ex => ex.name === exName);
        const extraPrice = extraObj ? extraObj.price : 0;
        const trExtra = document.createElement("tr");
        trExtra.className = "extra-summary-row";
        const tdExName = document.createElement("td");
        tdExName.innerHTML = `<span style="margin-left:20px;">${exName}</span>`;
        const tdExQty = document.createElement("td");
        tdExQty.innerHTML = `
          <div class="qty-btn-group">
            <button class="qty-btn extra" data-action="dec" data-rowidx="${i}" data-exname="${exName}">−</button>
            <span>${qty}</span>
            <button class="qty-btn extra" data-action="inc" data-rowidx="${i}" data-exname="${exName}">+</button>
          </div>
        `;
        const tdExUnit = document.createElement("td");
        tdExUnit.textContent = (extraPrice > 0 ? "+" : "") + extraPrice.toFixed(2) + "€";
        const tdExTotal = document.createElement("td");
        tdExTotal.textContent = (extraPrice * qty).toFixed(2) + "€";
        trExtra.appendChild(tdExName);
        trExtra.appendChild(tdExQty);
        trExtra.appendChild(tdExUnit);
        trExtra.appendChild(tdExTotal);
        tbody.appendChild(trExtra);
      });
    }

    tr.onclick = () => {
      if (window.MENU[it.category]) {
        selectedProduct = { ...it };
        selectedCategory = it.category;
        selectedExtras = { ...it.extras };
        selectedRemovals = { ...it.removals };
        editIndex = i;
        const orig = window.MENU[it.category].find(p => p.name === it.name);
        if (orig && orig.extras) {
          openExtras(orig, true);
        } else if (orig && orig.allowRemovals && orig.ingredients) {
          openRemovals(orig, true);
        }
      }
    };
  });

  tbody.querySelectorAll('.qty-btn:not(.extra)').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.rowidx);
      if (btn.dataset.action === "dec") {
        if (order[idx].qty > 1) {
          order[idx].qty--;
        } else {
          order.splice(idx, 1);
        }
      }
      if (btn.dataset.action === "inc") {
        order[idx].qty++;
      }
      renderCartModern();
      setTimeout(() => {
        if (cartScrollArea) cartScrollArea.scrollTop = cartScrollArea.scrollHeight;
      }, 10);
    };
  });
  tbody.querySelectorAll('.qty-btn.extra').forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.rowidx);
      const exName = btn.getAttribute("data-exname");
      if (btn.dataset.action === "dec" && order[idx].extras[exName] > 0) {
        order[idx].extras[exName]--;
        if (order[idx].extras[exName] === 0) delete order[idx].extras[exName];
      }
      if (btn.dataset.action === "inc") {
        order[idx].extras[exName] = (order[idx].extras[exName] || 0) + 1;
      }
      renderCartModern();
      setTimeout(() => {
        if (cartScrollArea) cartScrollArea.scrollTop = cartScrollArea.scrollHeight;
      }, 10);
    };
  });

  const discount = 0;
  subtotalEl.textContent = subtotal.toFixed(2) + "€";
  discountEl.textContent = discount.toFixed(2) + "€";
  totalEl.textContent = subtotal.toFixed(2) + "€";
  balanceDueEl.textContent = "Πληρωτέο: " + subtotal.toFixed(2) + "€";
}

// --- Προσθήκη προϊόντος στο καλάθι ---
window.addToCart = function addToCart(newItem) {
  order = window.order; // πάντα φρέσκια αναφορά
  const idx = order.findIndex(item =>
    item.name === newItem.name &&
    JSON.stringify(item.extras) === JSON.stringify(newItem.extras) &&
    JSON.stringify(item.removals) === JSON.stringify(newItem.removals) &&
    item.category === newItem.category
  );
  if (idx >= 0) {
    order[idx].qty += newItem.qty;
  } else {
    order.push({ ...newItem });
  }
  if (typeof renderCartModern === "function") renderCartModern();
  setTimeout(() => {
    if (cartScrollArea) cartScrollArea.scrollTop = cartScrollArea.scrollHeight;
  }, 10);
};

// --- Helpers ---
function findMenuItem(name, category) {
  if (!window.MENU) return null;
  const normalize = s => (s || "").toString().trim().toLowerCase();

  let matchedCategory = Object.keys(window.MENU).find(
    c => normalize(c) === normalize(category)
  );
  if (!matchedCategory) {
    for (const cat of Object.keys(window.MENU)) {
      const found = window.MENU[cat].find(i => normalize(i.name) === normalize(name));
      if (found) {
        matchedCategory = cat;
        break;
      }
    }
  }
  if (!matchedCategory) return null;
  return window.MENU[matchedCategory].find(i => normalize(i.name) === normalize(name)) || null;
}
function calcUnitPrice(item) {
  const orig = findMenuItem(item.name, item.category);
  let baseUnit = orig ? Number(orig.price) : Number(item.price);
  if (!orig) {
    console.warn(`⚠️ Δεν βρέθηκε προϊόν "${item.name}" στην κατηγορία "${item.category}"`);
  }
  let extrasTotal = 0;
  if (item.extras) {
    let extrasArr = [];
    if (orig && orig.extras) {
      orig.extras.forEach(ex => {
        if (typeof ex === "string") extrasArr.push({ name: ex, price: 0 });
        else extrasArr.push({ name: ex.name, price: Number(ex.price) || 0 });
      });
    }
    Object.entries(item.extras).forEach(([name, qty]) => {
      const extraObj = extrasArr.find(ex => ex.name === name);
      const extraPrice = extraObj ? extraObj.price : 0;
      extrasTotal += extraPrice * qty;
    });
  }
  let removalTotal = 0;
  if (item.removals) {
    let removalArr = orig && orig.ingredients ? orig.ingredients : [];
    Object.keys(item.removals).forEach(remName => {
      const remObj = removalArr.find(ing => ing.name === remName);
      const remPrice = remObj ? Number(remObj.price) : 0;
      removalTotal += remPrice;
    });
  }
  return baseUnit + extrasTotal - removalTotal;
}
function calcItemPrice(item) {
  return calcUnitPrice(item) * item.qty;
}