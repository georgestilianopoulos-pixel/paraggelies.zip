// customers.js
// Διαχείριση πελατών για το POS

let customers = [];
window.selectedCustomer = window.selectedCustomer || null;

document.addEventListener("DOMContentLoaded", () => {
  const btnCustomers = document.getElementById("btnCustomers");
  const customerModal = document.getElementById("customerModal");
  const tabSearchCustomer = document.getElementById("tabSearchCustomer");
  const tabAddCustomer = document.getElementById("tabAddCustomer");
  const customerSearchTab = document.getElementById("customerSearchTab");
  const customerForm = document.getElementById("customerForm");
  const customerCancel = document.getElementById("customerCancel");
  const customerFormError = document.getElementById("customerFormError");
  const customerSearchInput = document.getElementById("customerSearchInput");

  // === Άνοιγμα modal πελατών ===
  if (btnCustomers) {
    btnCustomers.addEventListener("click", () => {
      showCustomerTab("search");
      if (customerModal) customerModal.style.display = "flex";
      if (customerSearchInput) customerSearchInput.value = "";
      loadCustomers();
    });
  }

  if (tabSearchCustomer)
    tabSearchCustomer.addEventListener("click", () => showCustomerTab("search"));
  if (tabAddCustomer)
    tabAddCustomer.addEventListener("click", () => showCustomerTab("add"));

  // === Εναλλαγή tabs ===
  function showCustomerTab(tab) {
    if (!tabSearchCustomer || !tabAddCustomer || !customerSearchTab || !customerForm) return;
    if (tab === "search") {
      tabSearchCustomer.classList.add("active");
      tabAddCustomer.classList.remove("active");
      customerSearchTab.style.display = "";
      customerForm.style.display = "none";
      customerFormError.style.display = "none";
      loadCustomers();
    } else {
      tabSearchCustomer.classList.remove("active");
      tabAddCustomer.classList.add("active");
      customerSearchTab.style.display = "none";
      customerForm.style.display = "";
      customerFormError.style.display = "none";
      customerForm.dataset.editingPhone = ""; // reset editing
      customerForm.reset();
    }
  }

  // === Φόρτωση πελατών από το backend ===
  function loadCustomers() {
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        customers = data || [];
        renderCustomers(customers);
      })
      .catch((err) => console.error("Σφάλμα φόρτωσης πελατών:", err));
  }

  // === Εμφάνιση λίστας πελατών ===
  function renderCustomers(list) {
    const container =
      document.getElementById("customersList") ||
      document.getElementById("customerList");

    if (!container) {
      console.warn("Δεν βρέθηκε container για τη λίστα πελατών");
      return;
    }

    container.innerHTML = "";

    if (!list.length) {
      container.innerHTML = "<p class='text-gray-500'>Δεν υπάρχουν πελάτες</p>";
      return;
    }

    list.forEach((c) => {
      const div = document.createElement("div");
      div.className = "customer-item";
      div.innerHTML = `
        <div class="info">
          <div class="name">${c.name}</div>
          <div class="phone">${c.phone || ""}</div>
          <div class="address">${c.address || ""}</div>
        </div>
        <div class="actions">
          <button class="edit-btn" title="Επεξεργασία">✏️</button>
          ${
            c.address
              ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  c.address
                )}" target="_blank" title="Άνοιγμα στο Google Maps">📍</a>`
              : ""
          }
        </div>
      `;

      // Επιλογή πελάτη με κλικ
      div.addEventListener("click", (e) => {
        if (e.target.classList.contains("edit-btn") || e.target.tagName === "A") return;
        selectCustomer(c);
      });

      // Επεξεργασία
      const editBtn = div.querySelector(".edit-btn");
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        editCustomer(c);
      });

      container.appendChild(div);
    });
  }

  // === Επιλογή πελάτη ===
  function selectCustomer(cust) {
    window.selectedCustomer = cust;
    if (customerModal) customerModal.style.display = "none";
    if (typeof renderCustomerInSummary === "function")
      renderCustomerInSummary();
  }

  // === Επεξεργασία πελάτη ===
  function editCustomer(cust) {
    tabSearchCustomer.classList.remove("active");
    tabAddCustomer.classList.add("active");
    customerSearchTab.style.display = "none";
    customerForm.style.display = "";

    document.getElementById("customerName").value = cust.name || "";
    document.getElementById("customerPhone").value = cust.phone || "";
    document.getElementById("customerAddress").value = cust.address || "";
    document.getElementById("customerNotes").value = cust.notes || "";
    customerForm.dataset.editingPhone = cust.phone || "";
  }

  // === Αναζήτηση ===
  if (customerSearchInput) {
    customerSearchInput.addEventListener("input", function () {
      const term = this.value.toLowerCase();
      const filtered = customers.filter(
        (c) =>
          (c.name && c.name.toLowerCase().includes(term)) ||
          (c.phone && c.phone.toLowerCase().includes(term)) ||
          (c.address && c.address.toLowerCase().includes(term))
      );
      renderCustomers(filtered);
    });
  }

  // === Υποβολή φόρμας (Προσθήκη ή Ενημέρωση) ===
  if (customerForm) {
    customerForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("customerName").value.trim();
      const phone = document.getElementById("customerPhone").value.trim();
      const address = document.getElementById("customerAddress").value.trim();
      const notes = document.getElementById("customerNotes").value.trim();

      if (!name) {
        customerFormError.textContent = "Το όνομα είναι υποχρεωτικό.";
        customerFormError.style.display = "block";
        return;
      }

      const editingPhone = customerForm.dataset.editingPhone;
      const payload = { name, phone, address, notes };
      let method = "POST";

      if (editingPhone) {
        payload.old_phone = editingPhone;
        method = "PUT";
      }

      fetch("/api/customers", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then((r) => r.json())
        .then((resp) => {
          if (resp.success) {
            if (typeof showToast === "function") {
              if (editingPhone) showToast("Ο πελάτης ενημερώθηκε!");
              else showToast("Ο πελάτης αποθηκεύτηκε!");
            }

            window.selectedCustomer = { name, phone, address, notes };
            if (customerModal) customerModal.style.display = "none";
            if (typeof renderCustomerInSummary === "function")
              renderCustomerInSummary();

            loadCustomers();
          } else {
            customerFormError.textContent =
              "Σφάλμα: " + (resp.error || "Δεν αποθηκεύτηκε");
            customerFormError.style.display = "block";
          }
        })
        .catch((err) => {
          console.error("Σφάλμα αποθήκευσης πελάτη:", err);
          customerFormError.textContent = "Σφάλμα σύνδεσης με τον server.";
          customerFormError.style.display = "block";
        });
    });
  }

  // === Ακύρωση ===
  if (customerCancel) {
    customerCancel.addEventListener("click", () => {
      if (customerModal) customerModal.style.display = "none";
    });
  }

  // === Pin Google Maps ===
  const customerAddressInput = document.getElementById("customerAddress");
  const customerPin = document.getElementById("customerPin");

  if (customerAddressInput && customerPin) {
    customerAddressInput.addEventListener("input", function () {
      if (this.value.trim().length > 0) {
        customerPin.href =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(this.value.trim());
        customerPin.style.display = "";
      } else {
        customerPin.style.display = "none";
      }
    });
  }
});
// === Εξαγωγή στο global scope ===
window.openCustomerHistory = openCustomerHistory;
// === Ιστορικό Πελάτη & Επαναπαραγγελία ===
function openCustomerHistory(customer) {
  if (!customer || !customer.phone) {
    alert("Δεν βρέθηκαν στοιχεία πελάτη.");
    return;
  }

  fetch(`/api/customer-history?phone=${encodeURIComponent(customer.phone)}`)
    .then(r => r.json())
    .then(history => {
      if (!Array.isArray(history) || history.length === 0) {
        alert("Δεν υπάρχουν προηγούμενες παραγγελίες για αυτόν τον πελάτη.");
        return;
      }

      const modal = document.createElement("div");
      modal.className = "modal";
      modal.style.display = "flex";
      modal.innerHTML = `
        <div class="modal-content" style="max-width: 700px;">
          <span class="close" id="closeHistory">&times;</span>
          <h3>Ιστορικό παραγγελιών - ${customer.name}</h3>
          <div class="history-list" style="max-height: 400px; overflow-y: auto;"></div>
        </div>
      `;
      document.body.appendChild(modal);

      const list = modal.querySelector(".history-list");

      history.forEach(order => {
        const div = document.createElement("div");
        div.className = "history-item";
        div.style.border = "1px solid #ccc";
        div.style.borderRadius = "8px";
        div.style.padding = "10px";
        div.style.margin = "8px 0";
        div.style.background = "#fafafa";

        div.innerHTML = `
          <div><strong>Ημερομηνία:</strong> ${order.date || "—"}</div>
          <div><strong>Σύνολο:</strong> ${order.total?.toFixed(2) || "0.00"} €</div>
          <div><strong>Προϊόντα:</strong> ${order.items.map(i => i.name).join(", ")}</div>
          <button class="btn btn-success reorder-btn" style="margin-top: 6px;">Επαναπαραγγελία</button>
        `;

        div.querySelector(".reorder-btn").addEventListener("click", () => {
          if (typeof reorderFromHistory === "function") reorderFromHistory(order);
          modal.remove();
        });

        list.appendChild(div);
      });

      modal.querySelector("#closeHistory").addEventListener("click", () => modal.remove());
    })
    .catch(err => {
      console.error("Σφάλμα φόρτωσης ιστορικού:", err);
      alert("Σφάλμα κατά την ανάκτηση του ιστορικού.");
    });
}

// === Εξαγωγή στο global scope ===
window.openCustomerHistory = openCustomerHistory;

