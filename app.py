import os
import json
from datetime import datetime, timedelta
from flask import Flask, render_template, jsonify, request, session, redirect, url_for
import markupsafe
from collections import OrderedDict

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(
    __name__,
    static_folder=os.path.join(BASE_DIR, "static"),
    static_url_path="/static",
    template_folder=os.path.join(BASE_DIR, "templates"),
)
app.secret_key = "mysupersecretkey"  # άλλαξέ το

# ----------------------------------------------------
# Βοηθητικές συναρτήσεις
# ----------------------------------------------------
def _read_json(path, default):
    if not os.path.exists(path):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(default, f, ensure_ascii=False, indent=2)
        return default
    with open(path, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return default

def _write_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

# ----------------------------------------------------
# Μονοπάτια
# ----------------------------------------------------
MENU_PATH = os.path.join(BASE_DIR, "menu.json")
ORDERS_PATH = os.path.join(BASE_DIR, "orders.json")
CUSTOMERS_PATH = os.path.join(BASE_DIR, "customers.json")

# ----------------------------------------------------
# Σελίδες
# ----------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/order")
def order_page():
    with open(MENU_PATH, "r", encoding="utf-8") as f:
        menu = json.load(f, object_pairs_hook=OrderedDict)

    category_order = [
        "Καφέδες","Σφολιάτες","Πεϊνιρλί","Πεϊνιρλί XXL","Πίτσες",
        "Σάντουιτς","Ροφήματα","Μπύρες & Αναψυκτικά","Χυμοί","Κατεψυγμένα"
    ]
    ordered_menu = {c: menu[c] for c in category_order if c in menu}
    menu_json = markupsafe.Markup(json.dumps(ordered_menu, ensure_ascii=False))
    return render_template("order.html", menu_json=menu_json)

@app.route("/orders")
def orders_page():
    return render_template("orders.html")

@app.route("/customers")
def customers_page():
    return render_template("customers.html")

# ----------------------------------------------------
# Παραγγελίες
# ----------------------------------------------------
@app.route("/api/orders", methods=["GET", "POST", "PUT"])
def api_orders():
    if request.method == "GET":
        return jsonify(_read_json(ORDERS_PATH, []))

    elif request.method == "POST":
        data = request.get_json(force=True)
        orders = _read_json(ORDERS_PATH, [])
        today_str = datetime.now().strftime("%Y-%m-%d")
        todays_orders = [o for o in orders if o.get("date") == today_str]
        new_id = max([o.get("id", 0) for o in todays_orders], default=0) + 1
        data["id"] = new_id
        data["date"] = today_str
        data["timestamp"] = datetime.now().strftime("%d/%m/%Y %H:%M:%S")
        data["status"] = data.get("status", "Νέα")
        orders.append(data)
        _write_json(ORDERS_PATH, orders)
        return jsonify({"ok": True, "id": new_id})

    elif request.method == "PUT":
        data = request.get_json(force=True)
        orders = _read_json(ORDERS_PATH, [])
        order_id = data.get("id")

        # Αν ζητείται διαγραφή παραγγελίας
        if data.get("delete"):
            orders = [o for o in orders if o.get("id") != order_id]
            _write_json(ORDERS_PATH, orders)
            return jsonify({"ok": True})

        # Ενημέρωση υπάρχουσας παραγγελίας
        for o in orders:
            if o.get("id") == order_id:
                o.update(data)
        _write_json(ORDERS_PATH, orders)
        return jsonify({"ok": True})
# ----------------------------------------------------
# Πελάτες
# ----------------------------------------------------

@app.route("/api/customers", methods=["GET", "POST", "PUT"])
def api_customers():
    if request.method == "GET":
        customers = _read_json(CUSTOMERS_PATH, [])
        return jsonify(customers)

    elif request.method == "POST":
        data = request.get_json(force=True)
        customers = _read_json(CUSTOMERS_PATH, [])

        # Έλεγχος για διπλό πελάτη (ίδιο όνομα + τηλέφωνο)
        for c in customers:
            if (
                c["name"].strip().lower() == data["name"].strip().lower()
                and c["phone"].strip() == data["phone"].strip()
            ):
                return jsonify({
                    "success": False,
                    "error": "Υπάρχει ήδη πελάτης με αυτό το όνομα και τηλέφωνο!"
                })

        customers.append(data)
        _write_json(CUSTOMERS_PATH, customers)
        return jsonify({"success": True})

    elif request.method == "PUT":
        data = request.get_json(force=True)
        customers = _read_json(CUSTOMERS_PATH, [])

        # Παίρνουμε τα αρχικά (παλιά) στοιχεία, αν υπάρχουν, αλλιώς τα καινούρια
        old_name = data.get("old_name", data.get("name"))
        old_phone = data.get("old_phone", data.get("phone"))

        # Αν delete, διαγράφουμε τον πελάτη
        if data.get("delete"):
            new_customers = [
                c for c in customers
                if not (
                    c["name"].strip().lower() == old_name.strip().lower()
                    and c.get("phone", "").strip() == old_phone.strip()
                )
            ]
            _write_json(CUSTOMERS_PATH, new_customers)
            return jsonify({"success": True})

        updated = False
        for c in customers:
            if (
                c["name"].strip().lower() == old_name.strip().lower() and
                (
                    (not old_phone and not c.get("phone", "")) or
                    (old_phone and c.get("phone", "") and c["phone"].strip() == old_phone.strip())
                )
            ):
                c["name"] = data.get("name", c["name"])
                c["phone"] = data.get("phone", c["phone"])
                c["address"] = data.get("address", c.get("address", ""))
                c["notes"] = data.get("notes", c.get("notes", ""))
                updated = True
                break

        if updated:
            _write_json(CUSTOMERS_PATH, customers)
            return jsonify({"success": True})
        else:
            return jsonify({
                "success": False,
                "error": "Δεν βρέθηκε ο πελάτης για ενημέρωση."
            })
# ... (όλος ο άλλος κώδικας παραμένει ίδιος)
# ----------------------------------------------------
# Ιστορικό Πελάτη (διορθωμένο)
# ----------------------------------------------------
@app.route("/api/customer-history", methods=["GET"])
def api_customer_history():
    """Επιστρέφει τις τελευταίες παραγγελίες ενός πελάτη"""
    name = request.args.get("name", "").strip().lower()
    phone = request.args.get("phone", "").strip()
    if not name:
        return jsonify([])

    orders = _read_json(ORDERS_PATH, [])
    history = []

    for o in orders:
        customer = o.get("customer") or {}
        customer_name = str(customer.get("name", "")).strip().lower()
        customer_phone = str(customer.get("phone", "")).strip()

        # ✅ Ταιριάζουμε με βάση το όνομα (και προαιρετικά το τηλέφωνο)
        if name in customer_name or (phone and phone == customer_phone):
            total = 0.0
            items_full = []

            for i in o.get("items", []):
                # Υπολογισμός κόστους
                base = i.get("price", 0) * i.get("qty", 1)
                extras_sum = sum(i.get("extras", {}).values()) if isinstance(i.get("extras"), dict) else 0
                total += base + extras_sum

                # ✅ Διασφαλίζουμε πλήρη και σωστή δομή για κάθε προϊόν
                items_full.append({
                    "name": i.get("name", ""),
                    "category": i.get("category", "Χωρίς κατηγορία"),
                    "qty": i.get("qty", 1),
                    "price": i.get("price", 0),
                    "extras": list(i.get("extras", {}).keys()) if isinstance(i.get("extras"), dict) else [],
                    "removals": list(i.get("removals", {}).keys()) if isinstance(i.get("removals"), dict) else []
                })

            # ✅ Αν έχει προϊόντα, το κρατάμε στο ιστορικό
            if items_full:
                history.append({
                    "timestamp": o.get("timestamp", ""),
                    "items": items_full,
                    "total": round(total, 2)
                })

    # ✅ Ταξινόμηση από το πιο πρόσφατο προς το παλιότερο
    try:
        history.sort(key=lambda x: datetime.strptime(x["timestamp"], "%d/%m/%Y %H:%M:%S"), reverse=True)
    except Exception:
        pass

    return jsonify(history[:5])  # Επιστρέφει τις 5 πιο πρόσφατες

# ----------------------------------------------------
# Στατιστικά
# ----------------------------------------------------
@app.route("/api/stats")
def api_stats():
    """Επιστρέφει στατιστικά για ημερομηνία ή εύρος ημερομηνιών"""
    orders = _read_json(ORDERS_PATH, [])
    start_str = request.args.get("start")
    end_str = request.args.get("end")
    today = datetime.now()

    if start_str and end_str:
        start_date = datetime.strptime(start_str, "%Y-%m-%d")
        end_date = datetime.strptime(end_str, "%Y-%m-%d") + timedelta(days=1)
    elif start_str:
        start_date = datetime.strptime(start_str, "%Y-%m-%d")
        end_date = start_date + timedelta(days=1)
    else:
        # Προεπιλογή: σήμερα
        start_date = today.replace(hour=0, minute=0, second=0, microsecond=0)
        end_date = start_date + timedelta(days=1)

    stats = {
        "total_orders": 0,
        "total_income": 0.0,
        "orders_by_type": {},
        "products_by_category": {},
        "products_detail": {}
    }

    for o in orders:
        try:
            ts = datetime.strptime(o.get("timestamp", ""), "%d/%m/%Y %H:%M:%S")
        except:
            continue
        if not (start_date <= ts < end_date):
            continue

        stats["total_orders"] += 1
        order_type = o.get("orderType", "Άγνωστο") or "Άγνωστο"
        stats["orders_by_type"].setdefault(order_type, {"count": 0, "total": 0})
        order_total = 0.0

        for item in o.get("items", []):
            base = item.get("price", 0) * item.get("qty", 1)
            extras = sum(item.get("extras", {}).values())
            subtotal = base + extras
            order_total += subtotal

            cat = item.get("category", "Άγνωστο")
            name = item.get("name", "Άγνωστο")
            stats["products_by_category"].setdefault(cat, {"qty": 0, "total": 0})
            stats["products_by_category"][cat]["qty"] += item.get("qty", 1)
            stats["products_by_category"][cat]["total"] += subtotal

            stats["products_detail"].setdefault(name, {"qty": 0, "total": 0})
            stats["products_detail"][name]["qty"] += item.get("qty", 1)
            stats["products_detail"][name]["total"] += subtotal

        stats["total_income"] += order_total
        stats["orders_by_type"][order_type]["count"] += 1
        stats["orders_by_type"][order_type]["total"] += order_total

    return jsonify(stats)

# ----------------------------------------------------
# Login για στατιστικά
# ----------------------------------------------------
@app.route("/stats-login", methods=["GET", "POST"])
def stats_login():
    if request.method == "POST":
        if request.form.get("password") == "281213":
            session["stats_access"] = True
            return redirect(url_for("stats_page"))
        return render_template("stats_login.html", error="❌ Λάθος κωδικός")
    return render_template("stats_login.html")

@app.route("/stats")
def stats_page():
    if not session.get("stats_access"):
        return redirect(url_for("stats_login"))
    return render_template("stats.html")

# ----------------------------------------------------
# Ενημέρωση χρώματος προϊόντος (αποθήκευση στο menu.json)
# ----------------------------------------------------
@app.route("/api/products/color", methods=["PUT"])
def update_product_color():
    """Ενημερώνει το χρώμα ενός προϊόντος στο menu.json"""
    data = request.get_json(force=True)
    name = data.get("name")
    new_color = data.get("color")

    if not name or not new_color:
        return jsonify({"ok": False, "error": "Missing data"}), 400

    menu = _read_json(MENU_PATH, {})
    updated = False

    for category, products in menu.items():
        for product in products:
            if product.get("name") == name:
                product["color"] = new_color
                updated = True
                break
        if updated:
            break

    if updated:
        _write_json(MENU_PATH, menu)
        return jsonify({"ok": True})
    else:
        return jsonify({"ok": False, "error": "Product not found"}), 404


# ----------------------------------------------------
if __name__ == "__main__":
    app.run(debug=True)
