// menu.js
// Περιέχει: Tabs μενού, επιλογή κατηγορίας, επιλογή προϊόντος, extras/removals, helper rgb2hex

let selectedCategory = null;
let selectedProduct = null;
let selectedExtras = {};
let selectedRemovals = {};
let editIndex = null;

// --- Elements για το μενού ---
const menuTabs = document.getElementById("menuTabs");
const productGrid = document.getElementById("productGrid");
const extrasContainer = document.getElementById("extrasContainer");
const extraModal = document.getElementById("extraModal");
const extraTotal = document.getElementById("extraTotal");
const removalModal = document.getElementById("removalModal");
const removalContainer = document.getElementById("removalContainer");

// --- Tabs ---
if (window.MENU && menuTabs && productGrid) {
  const categories = Object.keys(window.MENU);
  categories.forEach((cat, idx) => {
    const tab = document.createElement("button");
    tab.className = "tab-btn" + (idx === 0 ? " active" : "");
    tab.textContent = cat;
    tab.addEventListener("click", () => showCategory(cat, tab));
    menuTabs.appendChild(tab);
  });
  const firstCat = categories.find(cat => Array.isArray(window.MENU[cat]) && window.MENU[cat].length > 0);
  if (firstCat) showCategory(firstCat, menuTabs.querySelector(".tab-btn"));
}

function showCategory(cat, tabBtn) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  if (tabBtn) tabBtn.classList.add("active");
  selectedCategory = cat;
  const items = window.MENU[cat];
  productGrid.innerHTML = "";
  if (!Array.isArray(items)) {
    console.error('Δεν βρέθηκαν προϊόντα για την κατηγορία', cat, items);
    return;
  }
  items.forEach(product => {
    const btn = document.createElement("button");
    btn.className = "menu-item";
    btn.textContent = product.name + " " + product.price.toFixed(2) + "€";
    if (product.color) btn.style.backgroundColor = product.color;

    btn.addEventListener("contextmenu", function(e) {
      e.preventDefault();
      const input = document.createElement("input");
      input.type = "color";
      input.value = rgb2hex(btn.style.backgroundColor || "#ff7f2a");
      input.style.position = "absolute";
      input.style.zIndex = 1000;
      input.style.left = e.pageX + "px";
      input.style.top = e.pageY + "px";
      document.body.appendChild(input);
      input.click();
      input.addEventListener("input", function(ev) {
        const color = ev.target.value;
        btn.style.backgroundColor = color;
        fetch("/api/products/color", {
          method: "PUT",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({name: product.name, color: color})
        }).then(r => r.json()).then(resp => {
          if(resp.ok){
            showToast("Το χρώμα του προϊόντος άλλαξε!");
          } else {
            showToast("Σφάλμα αποθήκευσης χρώματος!");
          }
          if (document.body.contains(input)) {
            document.body.removeChild(input);
          }
        });
      });
      input.addEventListener("blur", () => {
        if(document.body.contains(input)) {
          document.body.removeChild(input);
        }
      });
    });

    btn.addEventListener("click", () => openProduct(product, cat));
    productGrid.appendChild(btn);
  });

  function rgb2hex(rgb) {
    if (!rgb) return "#ff7f2a";
    if (rgb[0] === "#") return rgb;
    const rgbMatch = rgb.match(/\d+/g);
    if (!rgbMatch) return "#ff7f2a";
    return "#" + rgbMatch.slice(0,3).map(x => ("0" + parseInt(x).toString(16)).slice(-2)).join("");
  }
}

// --- Extras ως toggle buttons ---
function openProduct(item, category) {
  selectedProduct = {
    name: item.name,
    price: Number(item.price),
    category: category,
    extras: {},
    removals: {},
    qty: 1,
    allowRemovals: !!item.allowRemovals,
    ingredients: item.ingredients ? JSON.parse(JSON.stringify(item.ingredients)) : undefined,
    extrasList: item.extras ? JSON.parse(JSON.stringify(item.extras)) : undefined
  };
  selectedExtras = {};
  selectedRemovals = {};
  editIndex = null;
  if (item.extras && Array.isArray(item.extras) && item.extras.length > 0) {
    openExtras(item);
  } else if (item.allowRemovals && Array.isArray(item.ingredients) && item.ingredients.length > 0) {
    openRemovals(item);
  } else {
    addToCart({
      name: item.name,
      price: Number(item.price),
      category: category,
      extras: {},
      removals: {},
      qty: 1
    });
  }
}

// --- Λογική κουμπιών modals (handlers για main.js) ---
window.handleExtraConfirm = function() {
  let extrasToAdd = {};
  Object.entries(selectedExtras).forEach(([name, checked]) => {
    if (checked) extrasToAdd[name] = 1;
  });
  if (editIndex !== null) {
    order[editIndex].extras = extrasToAdd;
    renderCartModern();
    editIndex = null;
  } else {
    addToCart({
      name: selectedProduct.name,
      price: Number(selectedProduct.price),
      category: selectedProduct.category,
      extras: extrasToAdd,
      removals: selectedProduct.removals ? { ...selectedProduct.removals } : {},
      qty: 1
    });
  }
};
window.handleExtraCancel = function() {
  editIndex = null;
};
window.handleExtraClose = window.handleExtraCancel;

function openExtras(item, editMode = false) {
  if (!item.extras || !Array.isArray(item.extras) || item.extras.length === 0) {
    extraModal.style.display = "none";
    return;
  }
  extrasContainer.innerHTML = "";
  let extrasArr = [];
  item.extras.forEach(ex => {
    if (typeof ex === "string") {
      extrasArr.push({ name: ex, price: 0 });
    } else if (typeof ex === "object" && ex.name) {
      extrasArr.push({ name: ex.name, price: Number(ex.price) || 0 });
    }
  });
  selectedExtras = {};
  extrasArr.forEach(extra => {
    selectedExtras[extra.name] = editMode && selectedProduct && selectedProduct.extras && selectedProduct.extras[extra.name] ? true : false;
  });
  const group = document.createElement("div");
  group.className = "extra-btns-group";
  extrasArr.forEach(extra => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "menu-item extra-btn" + (selectedExtras[extra.name] ? " active" : "");
    btn.innerHTML = `
      <span>${extra.name}</span>
      ${extra.price > 0 ? `<span class="extra-price">+${extra.price.toFixed(2)}€</span>` : ""}
    `;
    btn.onclick = () => {
      selectedExtras[extra.name] = !selectedExtras[extra.name];
      btn.classList.toggle("active", selectedExtras[extra.name]);
      updateExtrasTotal(item, extrasArr);
    };
    group.appendChild(btn);
  });
  extrasContainer.appendChild(group);

  if (item.allowRemovals && item.ingredients && item.ingredients.length > 0) {
    const removalsBtn = document.createElement("button");
    removalsBtn.type = "button";
    removalsBtn.className = "btn btn-danger";
    removalsBtn.style.marginTop = "18px";
    removalsBtn.innerHTML = "Αφαίρεση Υλικών";
    removalsBtn.onclick = () => {
      extraModal.style.display = "none";
      openRemovals(item, editMode);
    };
    extrasContainer.appendChild(removalsBtn);
  }

  updateExtrasTotal(item, extrasArr);
  extraModal.style.display = "flex";
}

function updateExtrasTotal(item, extrasArr) {
  let total = Number(item.price);
  extrasArr.forEach(extra => {
    if (selectedExtras[extra.name]) {
      total += extra.price;
    }
  });
  if (selectedProduct && selectedProduct.removals) {
    const removalArr = item.ingredients || [];
    Object.keys(selectedProduct.removals).forEach(remName => {
      const remObj = removalArr.find(ing => ing.name === remName);
      if (remObj && remObj.price) total -= Number(remObj.price);
    });
  }
  extraTotal.textContent = total.toFixed(2) + "€";
  const extraConfirm = document.getElementById("extraConfirm");
  if (extraConfirm) extraConfirm.innerHTML = `Προσθήκη <span id="extraTotal">${total.toFixed(2)}€</span>`;
}

// --- Removals ---
window.handleRemovalConfirm = function() {
  selectedProduct.removals = {};
  Object.entries(selectedRemovals).forEach(([name, checked]) => {
    if (checked) selectedProduct.removals[name] = 1;
  });
  if (editIndex !== null) {
    order[editIndex].removals = { ...selectedProduct.removals };
    renderCartModern();
    editIndex = null;
  } else {
    addToCart({
      name: selectedProduct.name,
      price: Number(selectedProduct.price),
      category: selectedProduct.category,
      extras: { ...selectedProduct.extras },
      removals: { ...selectedProduct.removals },
      qty: 1
    });
  }
};
window.handleRemovalCancel = function() {
  // ακυρώνει, τίποτα άλλο
};
window.handleRemovalClose = window.handleRemovalCancel;

function openRemovals(item, editMode = false) {
  selectedRemovals = {};
  if (editMode && selectedProduct && selectedProduct.removals) {
    Object.keys(selectedProduct.removals).forEach(rem => {
      selectedRemovals[rem] = true;
    });
  }
  removalContainer.innerHTML = "";
  const group = document.createElement("div");
  group.className = "removal-buttons-group";
  item.ingredients.forEach(ing => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "removal-btn" + (selectedRemovals[ing.name] ? " active" : "");
    btn.innerHTML = `<span>${ing.name}</span>${ing.price > 0 ? `<span class="extra-price">-${Number(ing.price).toFixed(2)}€</span>` : ""}`;
    btn.onclick = () => {
      selectedRemovals[ing.name] = !selectedRemovals[ing.name];
      btn.classList.toggle("active", selectedRemovals[ing.name]);
    };
    group.appendChild(btn);
  });
  removalContainer.appendChild(group);
  removalModal.style.display = "flex";
}