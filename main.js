// main.js
// Περιέχει: Global state/init, helpers, repeat_order_full, renderCustomerInSummary, orderType label, submit/clear παραγγελίας

window.order = window.order || [];
window.selectedCustomer = window.selectedCustomer || null;
let orderType = null; // "delivery" | "takeaway" | "dinein"

document.addEventListener("DOMContentLoaded", function() {
  // --- (OPTIONAL) Καθάρισμα καλαθιού σε κάθε refresh ---
  // Αν θέλεις να αδειάζει το καλάθι κάθε φορά που κάνεις refresh, ξεσχολίασε τις δύο παρακάτω γραμμές:
  // window.order = [];
  // renderCartModern();

  // --- ΕΠΑΝΑΦΟΡΑ ΕΠΑΝΑΠΑΡΑΓΓΕΛΙΑΣ ---
  const repeatDataRaw = localStorage.getItem("repeat_order_full");
  if (repeatDataRaw) {
    try {
      const repeatData = JSON.parse(repeatDataRaw);
      if (repeatData.items && Array.isArray(repeatData.items)) {
        window.order = repeatData.items.map(i => {
          const catKey = Object.keys(window.MENU).find(k => k.toLowerCase() === (i.category || "").toLowerCase());
          const category = catKey || Object.keys(window.MENU)[0];
          const product = (window.MENU[category] || []).find(p => p.name.trim().toLowerCase() === i.name.trim().toLowerCase());
          if (!product) {
            return {
              name: i.name || "undefined",
              category: i.category || "undefined",
              qty: i.qty || 1,
              price: i.price || 0,
              extras: (i.extras && typeof i.extras === "object") ? i.extras : {},
              removals: (i.removals && typeof i.removals === "object") ? i.removals : {}
            };
          } else {
            return {
              ...product,
              qty: i.qty || 1,
              extras: (i.extras && typeof i.extras === "object") ? i.extras : {},
              removals: (i.removals && typeof i.removals === "object") ? i.removals : {}
            };
          }
        });
        if (repeatData.customer) window.selectedCustomer = repeatData.customer;
        if (repeatData.orderType) window.orderType = repeatData.orderType;
        if (typeof renderCartModern === "function") renderCartModern();
        if (typeof renderCustomerInSummary === "function") renderCustomerInSummary();
      }
    } catch(e) {
      console.warn("repeat_order_full error:", e);
    }
    localStorage.removeItem("repeat_order_full");
  }

  // --- Τύπος παραγγελίας ---
  const btnOrderType = document.getElementById("btnOrderType");
  const orderTypeModal = document.getElementById("orderTypeModal");
  const orderTypeCancel = document.getElementById("orderTypeCancel");
  if (btnOrderType && orderTypeModal) {
    btnOrderType.addEventListener("click", () => {
      orderTypeModal.style.display = "flex";
    });
    orderTypeModal.querySelectorAll(".pos-cmd-btn[data-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        orderType = btn.getAttribute("data-type");
        renderOrderTypeLabel();
        orderTypeModal.style.display = "none";
      });
    });
    if (orderTypeCancel) {
      orderTypeCancel.addEventListener("click", () => {
        orderTypeModal.style.display = "none";
      });
    }
  }

  renderOrderTypeLabel();

  // --- Εκτύπωση/Υποβολή & Καθαρισμός παραγγελίας ---
  const btnSubmit = document.getElementById("btnSubmit");
  if (btnSubmit) {
    btnSubmit.textContent = "Εκτύπωση Προσθήκη";
    btnSubmit.addEventListener("click", () => {
      if (!window.order.length) return showToast("⚠️ Δεν υπάρχουν προϊόντα!");
      const orderNotes = document.getElementById("orderNotes") ? document.getElementById("orderNotes").value.trim() : "";
      const orderData = {
        items: window.order,
        orderType: orderType,
        customer: window.selectedCustomer || null,
        notes: orderNotes
      };
      if (window.editOrderId) {
        orderData.id = window.editOrderId;
        fetch('/api/orders', {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(orderData)
        })
        .then(r => r.json())
        .then(resp => {
          if(resp.ok){
            showToast("📝 Παραγγελία διορθώθηκε!");
            printOrderThermalWithQR(window.order, orderType, window.selectedCustomer, {id: window.editOrderId, isCorrection: true, notes: orderNotes});
            window.order = [];
            renderCartModern();
            window.selectedCustomer = null;
            renderCustomerInSummary();
            window.editOrderId = null;
            if (document.getElementById("orderNotes")) document.getElementById("orderNotes").value = "";
          } else {
            showToast("Σφάλμα στη διόρθωση παραγγελίας!");
          }
        });
      } else {
        fetch('/api/orders', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(orderData)
        })
        .then(r => r.json())
        .then(resp => {
          if(resp.ok){
            showToast("✅ Παραγγελία καταχωρήθηκε!");
            if (resp.order && resp.order.id) window.lastOrderId = resp.order.id;
            printOrderThermalWithQR(window.order, orderType, window.selectedCustomer, resp.order ? resp.order : {id: resp.id, notes: orderNotes});
            window.order = [];
            renderCartModern();
            window.selectedCustomer = null;
            renderCustomerInSummary();
            if (typeof loadOrdersList === "function") loadOrdersList();
            if (document.getElementById("orderNotes")) document.getElementById("orderNotes").value = "";
          } else {
            showToast("Σφάλμα στην καταχώρηση παραγγελίας!");
          }
        });
      }
    });
  }

  const btnClear = document.getElementById("btnClear");
  if (btnClear) {
    btnClear.addEventListener("click", function() {
      window.order = [];
      renderCartModern();
      window.selectedCustomer = null;
      renderCustomerInSummary();
      window.editOrderId = null;
      if (typeof showToast === "function") showToast("Η παραγγελία ακυρώθηκε!");
      if (document.getElementById("orderNotes")) document.getElementById("orderNotes").value = "";
    });
  }

 // --- ΝΕΟ: Καταχώρηση παραγγελίας χωρίς εκτύπωση με το κουμπί "Πληρωμή" ---
const btnPay = document.getElementById("btnPay");
if (btnPay) {
  btnPay.addEventListener("click", async function() {
    if (!window.order.length) return showToast("⚠️ Δεν υπάρχουν προϊόντα!");

    const items = window.order || [];
    const customer = window.selectedCustomer || null;
    const ordType = typeof window.orderType !== "undefined" ? window.orderType : orderType;
    const orderNotes = document.getElementById("orderNotes")
      ? document.getElementById("orderNotes").value.trim()
      : "";

    // Υπολογισμός συνολικού ποσού
    let total = 0;
    items.forEach(it => {
      let line = (it.price || 0) * (it.qty || 1);
      if (it.extras && typeof it.extras === "object") {
        line += Object.values(it.extras).reduce((a, b) => a + (Number(b) || 0), 0);
      }
      total += line;
    });

    const payload = {
      items,
      customer,
      orderType: ordType,
      status: "Πληρωμένη",
      total,
      notes: orderNotes
    };

    try {
      const resp = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!resp.ok) throw new Error("Σφάλμα απόκρισης server");
      const data = await resp.json();

      if (data.ok) {
        showToast("✅ Παραγγελία καταχωρήθηκε (χωρίς εκτύπωση)!");

        // Καθαρισμός φόρμας και ενημέρωση UI
        window.order = [];
        renderCartModern();
        window.selectedCustomer = null;
        renderCustomerInSummary();
        if (typeof loadOrdersList === "function") loadOrdersList();
        if (document.getElementById("orderNotes")) document.getElementById("orderNotes").value = "";
      } else {
        showToast("⚠️ Δεν καταχωρήθηκε η παραγγελία!");
      }
    } catch (err) {
      console.error("Σφάλμα:", err);
      showToast("❌ Σφάλμα επικοινωνίας με τον server!");
    }
  });
}


  // --- MODAL LISTENERS (extras/removals) ---
  const extraModal = document.getElementById("extraModal");
  const extraConfirm = document.getElementById("extraConfirm");
  const extraCancel = document.getElementById("extraCancel");
  const extraClose = document.getElementById("extraClose");

  if (extraConfirm) extraConfirm.addEventListener("click", function() {
    if (typeof handleExtraConfirm === "function") handleExtraConfirm();
    extraModal.style.display = "none";
  });
  if (extraCancel) extraCancel.addEventListener("click", function() {
    if (typeof handleExtraCancel === "function") handleExtraCancel();
    extraModal.style.display = "none";
  });
  if (extraClose) extraClose.addEventListener("click", function() {
    if (typeof handleExtraClose === "function") handleExtraClose();
    extraModal.style.display = "none";
  });

  const removalModal = document.getElementById("removalModal");
  const removalConfirm = document.getElementById("removalConfirm");
  const removalCancel = document.getElementById("removalCancel");
  const removalClose = document.getElementById("removalClose");

  if (removalConfirm) removalConfirm.addEventListener("click", function() {
    if (typeof handleRemovalConfirm === "function") handleRemovalConfirm();
    removalModal.style.display = "none";
  });
  if (removalCancel) removalCancel.addEventListener("click", function() {
    if (typeof handleRemovalCancel === "function") handleRemovalCancel();
    removalModal.style.display = "none";
  });
  if (removalClose) removalClose.addEventListener("click", function() {
    if (typeof handleRemovalClose === "function") handleRemovalClose();
    removalModal.style.display = "none";
  });

  // --- Listener για X στο modal πελατών ---
  const customerModalClose = document.getElementById("customerModalClose");
  const customerModal = document.getElementById("customerModal");
  if (customerModalClose && customerModal) {
    customerModalClose.addEventListener("click", function() {
      customerModal.style.display = "none";
    });
  }
});

// --- Άλλες functions (εκτός DOMContentLoaded) ---

function renderOrderTypeLabel() {
  const btnOrderType = document.getElementById("btnOrderType");
  let label = "";
  if (orderType === "delivery") label = "DELIVERY";
  if (orderType === "takeaway") label = "TAKEAWAY";
  if (orderType === "dinein") label = "ΤΡΑΠΕΖΙ";
  if (btnOrderType) btnOrderType.textContent = label ? `Τύπος Παραγγελίας: ${label}` : "Τύπος Παραγγελίας";
  renderCustomerInSummary();
}

function renderCustomerInSummary() {
  const header = document.getElementById("orderHeader");
  let label = "";
  if (orderType === "delivery") label = "DELIVERY";
  if (orderType === "takeaway") label = "TAKEAWAY";
  if (orderType === "dinein") label = "ΤΡΑΠΕΖΙ";

  let customerHtml = "";
  if (typeof window.selectedCustomer !== "undefined" && window.selectedCustomer && window.selectedCustomer.name) {
    customerHtml = `<div style="margin-top:6px;font-size:1.08em;">
      <strong>Πελάτης:</strong> ${window.selectedCustomer.name}
    </div>`;
  }

  if (header) {
    header.innerHTML = `
      <div style="margin-bottom:0;">
        Νέα Παραγγελία
        <div class="order-summary-type-label">${label}</div>
        ${window.selectedCustomer?.name ? `<div class="order-summary-customer-label">Πελάτης: ${window.selectedCustomer.name}</div>` : ''}
      </div>
    `;
  }
}

// --- Helper: Toast μηνύματα ---
function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.innerText = msg;
  toast.style.display = "block";
  setTimeout(() => (toast.style.display = "none"), 2500);
}