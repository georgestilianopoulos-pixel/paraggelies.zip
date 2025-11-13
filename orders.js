document.addEventListener("DOMContentLoaded", () => {

  // --- Εξασφαλίζει ότι το Font Awesome φορτώνεται ---
  (function ensureIcons() {
    if (!document.querySelector('link[href*="font-awesome"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css";
      document.head.appendChild(link);
    }
  })();

  const ordersModal = document.getElementById("ordersModal");
  const btnOrders = document.getElementById("btnOrders");

  if (btnOrders && ordersModal) {
    btnOrders.addEventListener("click", () => {
      ordersModal.style.display = "flex";
      loadOrdersList();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ordersModal.style.display === "flex") {
      ordersModal.style.display = "none";
    }
  });

  // --- Διαβάζει το αρχείο JSON με τις παραγγελίες ---
  async function loadOrdersList() {
    try {
      const response = await fetch("/api/orders");
      const orders = await response.json();
      renderOrdersListModal(orders);
    } catch (err) {
      console.error("Σφάλμα φόρτωσης παραγγελιών:", err);
      document.getElementById("ordersList").innerHTML =
        "<p style='text-align:center;color:#777;'>Σφάλμα κατά τη φόρτωση των παραγγελιών.</p>";
    }
  }

  // --- Ελέγχει αν είναι σημερινή ημερομηνία ---
  function isToday(dateString) {
    const today = new Date();
    const date = new Date(dateString);
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  }

  // --- Δημιουργεί τις κάρτες παραγγελιών ---
  function renderOrdersListModal(orders) {
    const ordersListDiv = document.getElementById("ordersList");
    ordersListDiv.innerHTML = "";

    // Φιλτράρισμα μόνο σημερινών παραγγελιών
    const todayOrders = orders.filter(o => isToday(o.timestamp || o.date));
    if (todayOrders.length === 0) {
      ordersListDiv.innerHTML = "<p style='text-align:center;color:#777;'>Δεν υπάρχουν σημερινές παραγγελίες.</p>";
      return;
    }

    todayOrders.forEach(orderObj => {
      const div = document.createElement("div");
      div.className = `order-card ${orderObj.status === "Εκτελεσμένη" ? "status-done" : "status-new"}`;

      const itemsHTML = orderObj.items && orderObj.items.length > 0
        ? `
          <ul class="order-card-products">
            ${orderObj.items.map(i => `<li><span>${i.name}</span><span>${i.qty || 1}x</span></li>`).join("")}
          </ul>
        `
        : "";

      div.innerHTML = `
        <div class="order-card-header">
          <span>#${orderObj.id || "?"}</span>
          <span>${orderObj.table || "Χωρίς τραπέζι"}</span>
        </div>
        ${itemsHTML}
        <div class="order-card-footer">
          <button class="btn-reprint" title="Επανεκτύπωση"><i class="fa-solid fa-print"></i></button>
          <button class="btn-edit" title="Επεξεργασία"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-done" title="Εκτελεσμένη"><i class="fa-solid fa-check"></i></button>
          <button class="btn-delete" title="Διαγραφή"><i class="fa-solid fa-trash"></i></button>
        </div>
      `;

      ordersListDiv.appendChild(div);
    });
  }

  // --- Αυτόματη ανανέωση κάθε 60 δευτερόλεπτα ---
  setInterval(loadOrdersList, 60 * 1000);
});
// orders.js
// Περιέχει: Λίστα παραγγελιών, modal, επεξεργασία, εκτύπωση, αλλαγή κατάστασης, διαγραφή + προεπισκόπηση παραγγελίας (popup)

window.editOrderId = window.editOrderId || null;

document.addEventListener("DOMContentLoaded", function() {
  const btnOrders = document.getElementById("btnOrders");
  const ordersModal = document.getElementById("ordersModal");
  const ordersModalClose = document.getElementById("ordersModalClose");
  const ordersListDiv = document.getElementById("ordersList");
  let ordersTab = "new";

  // === Άνοιγμα / Κλείσιμο παραθύρου παραγγελιών ===
  if (btnOrders && ordersModal) {
    btnOrders.addEventListener("click", () => {
      ordersModal.style.display = "flex";
      loadOrdersList();
    });
  }
  if (ordersModalClose && ordersModal) {
    ordersModalClose.addEventListener("click", () => {
      ordersModal.style.display = "none";
    });
  }

  // === Tabs (Νέες / Εκτελεσμένες) ===
  const tabNewOrders = document.getElementById("tabNewOrders");
  const tabDoneOrders = document.getElementById("tabDoneOrders");

  if (tabNewOrders && tabDoneOrders) {
    tabNewOrders.addEventListener("click", function(){
      ordersTab = "new";
      this.classList.add("active");
      tabDoneOrders.classList.remove("active");
      loadOrdersList();
    });
    tabDoneOrders.addEventListener("click", function(){
      ordersTab = "done";
      this.classList.add("active");
      tabNewOrders.classList.remove("active");
      loadOrdersList();
    });
  }

  // === Φόρτωση λίστας παραγγελιών ===
  function loadOrdersList() {
    fetch('/api/orders')
      .then(r => r.json())
      .then(data => {
        renderOrdersListModal(data);
      });
  }

  // === Έλεγχοι ημερομηνίας ===
  function isToday(dateStr) {
    if (!dateStr) return false;
    const today = new Date();
    let d, m, y;
    if (/^\d{2}\/\d{2}\/\d{4}/.test(dateStr)) {
      [d, m, y] = dateStr.split(/[\/\s:]/).map(Number);
      return d === today.getDate() && m === today.getMonth() + 1 && y === today.getFullYear();
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      [y, m, d] = dateStr.split('-').map(Number);
      return d === today.getDate() && m === today.getMonth() + 1 && y === today.getFullYear();
    }
    return false;
  }

  function getOrderAgeMinutes(dateOrTimestamp) {
    if (!dateOrTimestamp) return 0;
    if (dateOrTimestamp.includes(' ')) {
      const [datePart, timePart] = dateOrTimestamp.split(' ');
      if (!datePart || !timePart) return 0;
      const [day, month, year] = datePart.split('/').map(Number);
      const [hour, min, sec] = timePart.split(':').map(Number);
      const orderDate = new Date(year, month - 1, day, hour, min, sec);
      const now = new Date();
      return Math.floor((now - orderDate) / (60 * 1000));
    } else if (dateOrTimestamp.includes('-')) {
      const [year, month, day] = dateOrTimestamp.split('-').map(Number);
      const orderDate = new Date(year, month - 1, day);
      const now = new Date();
      return Math.floor((now - orderDate) / (60 * 1000));
    }
    return 0;
  }

  function getOrderStatusClass(order) {
    const dt = order.timestamp || order.date;
    if (!dt) return '';
    const mins = getOrderAgeMinutes(dt);
    if (mins >= 30) return 'order-red';
    if (mins >= 20) return 'order-orange';
    return '';
  }

  // === Προεπισκόπηση μιας παραγγελίας ===
  function showOrderPreviewModal(orderObj) {
    let itemsHtml = "";
    if (orderObj.items && orderObj.items.length) {
      itemsHtml = `<ul style="margin:0 0 8px 0;padding-left:18px;">`;
      orderObj.items.forEach(it => {
        itemsHtml += `<li>${it.qty || 1}× <strong>${it.name}</strong>`;
        if (it.extras && Object.keys(it.extras).length > 0) {
          itemsHtml += ` <span style="color:#007;">+${Object.keys(it.extras).join(", ")}</span>`;
        }
        if (it.removals && Object.keys(it.removals).length > 0) {
          itemsHtml += ` <span style="color:#b33;">- ${Object.keys(it.removals).join(", ")}</span>`;
        }
        itemsHtml += `</li>`;
      });
      itemsHtml += `</ul>`;
    } else {
      itemsHtml = "<em>Δεν υπάρχουν προϊόντα.</em>";
    }

    const modal = document.createElement("div");
    modal.className = "pos-modal";
    modal.style.display = "flex";
    modal.innerHTML = `
      <div class="pos-modal-content" style="min-width:360px;max-width:99vw;">
        <h3>Παραγγελία #${orderObj.id || "-"} | ${orderObj.customer?.name || "-"}</h3>
        <div>Ημ/νία: ${orderObj.timestamp || orderObj.date || orderObj.time || "-"}</div>
        <div>Τύπος: ${orderObj.orderType || "-"}</div>
        <div>Κατάσταση: ${orderObj.status || "-"}</div>
        <hr>
        <div><strong>Προϊόντα:</strong></div>
        <div>${itemsHtml}</div>
        <div style="margin-top:10px;text-align:right;">
          <button class="btn btn-light" id="orderPreviewCloseBtn">Κλείσιμο</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#orderPreviewCloseBtn").onclick = () => {
      document.body.removeChild(modal);
    };
  }

  // === Απόδοση λίστας παραγγελιών (με κάρτες & εικονίδια) ===
  function renderOrdersListModal(orders) {
    if (!ordersListDiv) return;
    ordersListDiv.innerHTML = "";
    if (!orders.length) {
      ordersListDiv.innerHTML = "<p>Δεν υπάρχουν παραγγελίες.</p>";
      return;
    }

    // Φιλτράρισμα ανά tab
    if (ordersTab === "new") {
      orders = orders.filter(o => o.status !== "Εκτελεσμένη");
    } else if (ordersTab === "done") {
      orders = orders.filter(o => o.status === "Εκτελεσμένη");
    }
    orders.sort((a, b) => b.id - a.id);

    // Αν δεν θέλεις να φιλτράρεις μόνο σημερινές, σχολίασε την επόμενη γραμμή:
    orders = orders.filter(o => isToday(o.date) || isToday(o.timestamp));

    if (!orders.length) {
      ordersListDiv.innerHTML = "<p>Δεν υπάρχουν παραγγελίες σε αυτή την κατηγορία.</p>";
      return;
    }

    orders.forEach(orderObj => {
      const colorClass = getOrderStatusClass(orderObj);

      const productsHtml = orderObj.items && orderObj.items.length
        ? `<ul>${orderObj.items.map(i => `
            <li>
              <span>${i.name}</span>
              <span>x${i.qty || 1}</span>
              <span>${i.total ? i.total.toFixed(2) + "€" : ""}</span>
            </li>
          `).join("")}</ul>`
        : "<em>Δεν υπάρχουν προϊόντα.</em>";

      const div = document.createElement("div");
      div.className = `order-card ${orderObj.status === "Εκτελεσμένη" ? "status-done" : "status-new"} ${colorClass}`;
      div.innerHTML = `
        <div class="order-card-header">
          <span>Παραγγελία #${orderObj.id}</span>
          <span>${orderObj.timestamp || orderObj.date || "-"}</span>
        </div>

        <div class="order-card-products">${productsHtml}</div>

        <div class="order-card-footer">
          <button class="btn-reprint" title="Επανεκτύπωση"><i class="fa-solid fa-print"></i></button>
          <button class="btn-edit" title="Επεξεργασία"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-done" title="Εκτελεσμένη"><i class="fa-solid fa-check"></i></button>
          <button class="btn-delete" title="Διαγραφή"><i class="fa-solid fa-trash"></i></button>
        </div>
      `;

      // === Προεπισκόπηση ===
      div.onclick = function(e) {
        if (e.target.closest('button')) return;
        showOrderPreviewModal(orderObj);
      };

      // === Επανεκτύπωση ===
      div.querySelector(".btn-reprint").onclick = (ev) => {
        ev.stopPropagation();
        printOrderThermalWithQR(orderObj.items, orderObj.orderType, orderObj.customer, orderObj);
      };

      // === Επεξεργασία ===
      div.querySelector(".btn-edit").onclick = (ev) => {
        ev.stopPropagation();
        window.order = orderObj.items ? JSON.parse(JSON.stringify(orderObj.items)) : [];
        window.selectedCustomer = orderObj.customer || null;
        window.orderType = orderObj.orderType || null;
        window.editOrderId = orderObj.id;
        if (typeof renderCartModern === "function") renderCartModern();
        if (typeof renderCustomerInSummary === "function") renderCustomerInSummary();
        if (ordersModal) ordersModal.style.display = "none";
        if (typeof showToast === "function") showToast("Η παραγγελία φορτώθηκε για επεξεργασία!");
      };

      // === Εκτέλεση / Ακύρωση εκτέλεσης ===
      div.querySelector(".btn-done").onclick = (ev) => {
        ev.stopPropagation();
        fetch('/api/orders', {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            id: orderObj.id,
            status: orderObj.status !== "Εκτελεσμένη" ? "Εκτελεσμένη" : "Νέα"
          })
        })
        .then(r => r.json())
        .then(() => {
          loadOrdersList();
          if (typeof showToast === "function") showToast("Η κατάσταση ενημερώθηκε!");
        });
      };

      // === Διαγραφή ===
      div.querySelector(".btn-delete").onclick = (ev) => {
        ev.stopPropagation();
        if (confirm("Θέλεις σίγουρα να διαγράψεις την παραγγελία;")) {
          fetch('/api/orders', {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({delete: true, id: orderObj.id})
          })
          .then(r => r.json())
          .then(() => {
            loadOrdersList();
            if (typeof showToast === "function") showToast("Η παραγγελία διαγράφηκε!");
          });
        }
      };

      ordersListDiv.appendChild(div);
    });
  }

  // === Αυτόματη ανανέωση κάθε 60 δευτερόλεπτα ===
  setInterval(loadOrdersList, 60 * 1000);
});
// === Πάντα πιο ψηλά το modal "Προσθήκη Πελάτη" ===
document.addEventListener("DOMContentLoaded", () => {
  const customerModal = document.querySelector(".modal-content");

  if (customerModal) {
    // Ελέγχουμε ότι είναι το σωστό modal (όχι τα extras/removals)
    const title = customerModal.querySelector("h3, h2, h1");
    if (title && title.textContent.includes("Πελάτη")) {
      customerModal.style.position = "relative";
      customerModal.style.top = "-100px"; // πόσο ψηλά να ανέβει
      customerModal.style.transition = "top 0.3s ease";
    }
  }
});

