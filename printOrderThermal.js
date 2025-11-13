// printOrderThermal.js
// Εκτύπωση παραγγελίας σε θερμικό εκτυπωτή (ή preview σε νέο παράθυρο)
// Εμφανίζει και τη σημείωση παραγγελίας αν υπάρχει

function printOrderThermalWithQR(orderItems, orderType, customer, orderObj = {}) {
  // Στοιχεία καταστήματος
  const shopInfo = [
    "-- ΣΕΡΡΑΙΟΣ --",
    "ΠΑΡΑΣΚΕΥΑΣΤΗΡΙΟ ΖΥΜΗΣ - ΑΝΑΨΥΚΤΗΡΙΟ",
    "ΤΣΙΡΙΒΑ ΙΩΑΝΝ. ΑΝΔΡΙΑΝΗ",
    "ΚΛΕΙΣΘΕΝΟΥΣ 280Β - ΓΕΡΑΚΑΣ",
    "Α.Φ.Μ.: 158532274",
    "Δ.Ο.Υ.: ΠΑΛΛΗΝΗΣ",
    "ΤΗΛ.: 210 66 54 944"
  ];

  const now = new Date();
  const dateStr = now.toLocaleDateString('el-GR', {year:'numeric', month:'2-digit', day:'2-digit'}) +
    ", " + now.toLocaleTimeString('el-GR', {hour:'2-digit', minute:'2-digit'}) + " π.μ.";

  // Ομαδοποίηση προϊόντων ανά κατηγορία
  let categories = {};
  orderItems.forEach(item => {
    const cat = item.category || "Χωρίς κατηγορία";
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  });

  let total = 0;
  Object.values(categories).forEach(items => {
    items.forEach(item => {
      total += typeof calcItemPrice === "function" ? calcItemPrice(item) : (item.qty * item.price);
    });
  });

  // Path εικόνας QR
  const qrUrl = "/static/qr-menu.png";

  // Απόπειρα ανάκτησης αριθμού παραγγελίας (id)
  let orderIdLabel = "";
  if (orderObj && orderObj.id) {
    orderIdLabel = `<div class="order-id-label">Αρ. Παραγγελίας: #${orderObj.id}${orderObj.isCorrection ? ' <span style="color:#e34747;">(διόρθωση)</span>' : ''}</div>`;
  }

  // ==== ΝΕΟ: Εμφάνιση σημείωσης παραγγελίας ====
  let orderNoteHtml = "";
  if (orderObj && orderObj.notes && orderObj.notes.trim() !== "") {
    orderNoteHtml = `
      <div class="divider"></div>
      <div class="order-note-block" style="font-size:1.15em; font-weight:bold; color:#222; margin:10px 0;">
        <span style="font-size:1em; color:#000;">Σημείωση:</span> ${orderObj.notes.trim()}
      </div>
    `;
  }
  // ==== Τέλος νέου ====

  // HTML TEMPLATE με προσαρμοσμένο CSS
  let html = `
    <html><head>
    <title>Εκτύπωση Παραγγελίας</title>
    <style>
      body { background: #fff; color: #000; font-size: 12px; font-family: monospace; margin: 0; width: 78mm; max-width: 80mm;}
      .center { text-align: center;}
      .meta { margin-bottom:3px; font-size: 0.95em;}
      .shop-info { font-weight: bold; font-size: 1.00em; margin-bottom: 4px; color: #222; }
      .divider { border-top: 2px dashed #000; margin:6px 0;}
      .cat-divider { border-top: 1px dashed #000; margin:5px 0 5px 0;}
      .category-title { font-weight: bold; font-size: 1.08em; margin-top: 7px; margin-bottom: 3px; color: #222; }
      .prodline { font-size: 1.22em; font-weight: bold; color: #111; margin-bottom: 2px; letter-spacing: 0.5px; }
      .prodextra { font-size: 1.15em;font-weight: bold; color: #222; margin-left: 12px;}
      .prodremoval { font-size: 1.15em;font-weight: bold; color: #222; margin-left: 12px;}
      .total { font-size: 1.24em; font-weight:bold; text-align:right; margin-top:9px; color:#111; }
      .footer { margin-top: 12px; text-align:center; font-size:1.1em; font-weight:bold;}
      .qr-section { margin-top:18px; text-align:center;}
      .qr-section img { width: 90px; height: 90px; margin-bottom: 2px;}
      .order-info-block { margin-bottom: 8px; }
      .order-id-label { font-weight:bold; font-size:1.07em; }
      .order-type-label { font-weight:bold; font-size:0.98em; }
      .customer-label { font-weight:bold; font-size:1.4em;}
    </style>
    </head><body>
      <div class="meta">${dateStr}</div>
      <div class="shop-info center">
        ${shopInfo.map(line => `<div>${line}</div>`).join("")}
      </div>
      <div class="divider"></div>
      <div class="order-info-block">
        ${orderIdLabel}
        ${orderType ? `<div class="order-type-label">Τύπος: ${orderType.toUpperCase()}</div>` : ""}
        ${customer && customer.name ? `<div class="customer-label">Πελάτης: ${customer.name}</div>` : ""}
        ${customer && customer.address ? `<div class="customer-label">Διεύθυνση: ${customer.address}</div>` : ""}
      </div>
      ${orderNoteHtml}
      <div class="divider"></div>
      ${Object.entries(categories).map(([cat, items]) => `
        <div class="category-title">${cat}</div>
        ${items.map(item => `
          <div class="prodline">${item.qty}x ${item.name}  ${(typeof calcUnitPrice === "function" ? calcUnitPrice(item) : item.price).toFixed(2)}€</div>
${item.extras && Object.keys(item.extras).length ? Object.entries(item.extras).map(([exName, qty]) => `<div class="prodextra">+ ${exName}${qty > 1 ? " x"+qty : ""}</div>`).join("") : ""}          ${item.removals && Object.keys(item.removals).length ? Object.keys(item.removals).map(remName => `<div class="prodremoval">- ${remName}</div>`).join("") : ""}
        `).join("")}
        <div class="cat-divider"></div>
      `).join("")}
      <div class="total">ΣΥΝΟΛΟ ${total.toFixed(2)}€</div>
      <div class="divider"></div>
      <div class="footer">ΕΥΧΑΡΙΣΤΟΥΜΕ!</div>
      <div class="footer">ΣΚΑΝΑΡΕ ΕΔΩ ΓΙΑ ΤΟ ΜΕΝΟΥ</div>
      <div class="qr-section">
        <img src="${qrUrl}" alt="QR για μενού" />
      </div>
    </body></html>
  `;

  const printWin = window.open("", "PrintOrder", "width=380,height=600");
  printWin.document.write(html);
  printWin.document.close();

  function doPrint() {
    printWin.focus();
    printWin.print();
    printWin.close();
  }

  setTimeout(function() {
    try {
      const qrImg = printWin.document.querySelector('.qr-section img');
      if (qrImg) {
        if (!qrImg.complete) {
          qrImg.onload = doPrint;
          qrImg.onerror = doPrint;
        } else {
          doPrint();
        }
      } else {
        doPrint();
      }
    } catch (e) {
      doPrint();
    }
  }, 350);
}

function printOrderThermalWithOnlyQR(qrUrl = "/static/qr-menu.png") {
  const html = `
    <html><head>
    <title>Εκτύπωση QR Μενού</title>
    <style>
      body {
        background: #fff;
        color: #000;
        font-size: 20px;
        font-family: monospace;
        margin: 0;
        width: 78mm;
        max-width: 80mm;
        font-weight: bold;
      }
      .qr-section { margin-top: 18px; text-align: center; }
      .qr-section img { width: 90px; height: 90px; }
    </style>
    </head>
    <body>
      <div class="qr-section">
        <img src="${qrUrl}" alt="QR για μενού" />
      </div>
    </body></html>
  `;
  const printWin = window.open("", "PrintOrder", "width=380,height=600");
  printWin.document.write(html);
  printWin.document.close();

  const img = printWin.document.querySelector('img');
  if (img) {
    img.onload = function() {
      printWin.focus();
      printWin.print();
      printWin.close();
    };
    if (img.complete) {
      img.onload();
    }
  } else {
    printWin.focus();
    printWin.print();
    printWin.close();
  }
}