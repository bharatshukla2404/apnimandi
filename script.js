/* =========================================================
   Apni Mandi - shared JavaScript (script.js)

   Add this to the bottom of every page, just before </body>:
       <script src="script.js"></script>

   What it does:
   - Adds a Cart link (with item count) to the menu and highlights the current page
   - "Add to Cart" buttons on products (shop page buttons are added automatically)
   - Cart page: change quantity, remove items, LOCAL10 coupon,
     free delivery above Rs. 299, checkout and order confirmation
   - Product search on the Shop page
   - Vendor category filter on the Vendors page
   - Contact form handling

   Data is stored in the browser (localStorage), so the cart
   stays even if the page is refreshed.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- Settings (change these if your offers change) ---------- */
  var FREE_DELIVERY_ABOVE = 299;   // free delivery on orders above this
  var DELIVERY_FEE = 30;           // charge for smaller orders
  var COUPON_CODE = "LOCAL11";
  var COUPON_PERCENT = 10;         // 10% off the first order

  var CART_KEY = "apniMandiCart";
  var ORDERS_KEY = "apniMandiOrders";
  var COUPON_KEY = "apniMandiCoupon";
  var MSG_KEY = "apniMandiMessages";

  /* ---------- Small helpers ---------- */
  var memory = {};   // fallback if the browser blocks localStorage

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) {
        return key in memory ? memory[key] : fallback;
      }
      return JSON.parse(raw);
    } catch (e) {
      return key in memory ? memory[key] : fallback;
    }
  }

  function save(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage blocked - memory fallback is used */ }
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function money(n) {
    return "Rs. " + Number(n).toLocaleString("en-IN");
  }

  function slugify(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  /* ---------- Cart data ---------- */
  function getCart() {
    var cart = load(CART_KEY, []);
    return Array.isArray(cart) ? cart : [];
  }

  function setCart(cart) {
    save(CART_KEY, cart);
    updateBadge();
  }

  function cartCount(cart) {
    return cart.reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function updateBadge() {
    var badge = $("cartCount");
    if (badge) {
      badge.textContent = cartCount(getCart());
    }
  }

  function addToCart(item) {
    var cart = getCart();
    var found = null;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === item.id) { found = cart[i]; break; }
    }
    if (found) {
      found.qty = Math.min(found.qty + 1, 99);
    } else {
      item.qty = 1;
      cart.push(item);
    }
    setCart(cart);
  }

  function calcTotals(cart) {
    var subtotal = cart.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    var discount = couponApplied() ? Math.round(subtotal * COUPON_PERCENT / 100) : 0;
    var delivery = (subtotal === 0 || subtotal > FREE_DELIVERY_ABOVE) ? 0 : DELIVERY_FEE;
    return {
      subtotal: subtotal,
      discount: discount,
      delivery: delivery,
      total: subtotal - discount + delivery
    };
  }

  function couponApplied() {
    // LOCAL10 only works on the first order
    return load(COUPON_KEY, "") === COUPON_CODE && load(ORDERS_KEY, []).length === 0;
  }

  /* ---------- Toast message ---------- */
  function toast(message) {
    var box = $("toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast";
      box.className = "toast";
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { box.classList.remove("show"); }, 2200);
  }

  /* ---------- Menu: cart link + active page ---------- */
  function setupNav() {
    var menu = document.querySelector("nav ul");
    if (!menu) { return; }

    var li = document.createElement("li");
    li.innerHTML = '<a href="cart.html">🛒 Cart <span class="cart-badge" id="cartCount">0</span></a>';
    menu.appendChild(li);

    var page = (location.pathname.split("/").pop() || "homepage.html").toLowerCase();
    var links = menu.querySelectorAll("a");
    for (var i = 0; i < links.length; i++) {
      var href = (links[i].getAttribute("href") || "").split("#")[0].toLowerCase();
      if (href === page) { links[i].classList.add("active"); }
    }
    updateBadge();
  }

  /* ---------- Add to Cart buttons ---------- */
  function parsePrice(text) {
    var m = String(text).match(/Rs\.?\s*([\d,]+)/i);
    return m ? parseInt(m[1].replace(/,/g, ""), 10) : 0;
  }

  function parseUnit(text) {
    var m = String(text).match(/Rs\.?\s*[\d,]+\s*(?:per|\/)?\s*(.*)$/i);
    return m && m[1] ? m[1].trim() : "";
  }

  function makeButton(data, label, extraClass) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "add-btn" + (extraClass ? " " + extraClass : "");
    btn.textContent = label;
    btn.dataset.name = data.name;
    btn.dataset.price = data.price;
    btn.dataset.unit = data.unit;
    btn.dataset.emoji = data.emoji;
    btn.title = "Add " + data.name + " to cart";
    return btn;
  }

  // Shop page: add a button to every featured card and every price-list row
  function enhanceShopPage() {
    var cards = document.querySelectorAll(".product-card");
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.querySelector(".add-btn")) { continue; }
      var title = card.querySelector("h3");
      var priceEl = card.querySelector(".price");
      var imgEl = card.querySelector(".product-img");
      var infoEl = card.querySelector(".product-info");
      if (!title || !priceEl || !infoEl) { continue; }
      infoEl.appendChild(makeButton({
        name: title.textContent.trim(),
        price: parsePrice(priceEl.textContent),
        unit: parseUnit(priceEl.textContent),
        emoji: imgEl ? imgEl.textContent.trim() : "🛒"
      }, "Add to Cart"));
    }

    var groups = document.querySelectorAll(".price-card");
    for (var g = 0; g < groups.length; g++) {
      var heading = groups[g].querySelector("h3");
      var emoji = heading ? heading.textContent.trim().split(" ")[0] : "🛒";
      var rows = groups[g].querySelectorAll(".price-list li");
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        if (row.querySelector(".add-btn")) { continue; }
        var itemEl = row.querySelector(".item");
        var rateEl = row.querySelector(".rate");
        if (!itemEl || !rateEl) { continue; }
        row.appendChild(makeButton({
          name: itemEl.textContent.trim(),
          price: parsePrice(rateEl.textContent),
          unit: parseUnit(rateEl.textContent),
          emoji: emoji
        }, "+", "small"));
      }
    }
  }

  // One click handler for every Add to Cart button on every page
  function setupAddButtons() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".add-btn") : null;
      if (!btn) { return; }

      var name = btn.dataset.name;
      addToCart({
        id: slugify(name),
        name: name,
        price: Number(btn.dataset.price) || 0,
        unit: btn.dataset.unit || "",
        emoji: btn.dataset.emoji || "🛒"
      });
      toast("✓ " + name + " added to cart");

      var badge = $("cartCount");
      if (badge) {
        badge.classList.add("bump");
        setTimeout(function () { badge.classList.remove("bump"); }, 300);
      }

      if (!btn.dataset.label) { btn.dataset.label = btn.textContent; }
      btn.textContent = btn.classList.contains("small") ? "✓" : "✓ Added";
      clearTimeout(btn.resetTimer);
      btn.resetTimer = setTimeout(function () { btn.textContent = btn.dataset.label; }, 900);
    });
  }

  /* ---------- Shop page: search ---------- */
  function setupSearch() {
    var input = $("productSearch");
    if (!input) { return; }

    var message = $("searchMsg");
    var cards = document.querySelectorAll(".product-card");
    var groups = document.querySelectorAll(".price-card");

    function run() {
      var q = input.value.trim().toLowerCase();
      var visible = 0;

      for (var i = 0; i < cards.length; i++) {
        var title = cards[i].querySelector("h3").textContent;
        var seller = cards[i].querySelector(".seller");
        var text = (title + " " + (seller ? seller.textContent : "")).toLowerCase();
        var show = !q || text.indexOf(q) > -1;
        cards[i].style.display = show ? "" : "none";
        if (show) { visible++; }
      }

      for (var g = 0; g < groups.length; g++) {
        var groupName = groups[g].querySelector("h3").textContent.toLowerCase();
        var rows = groups[g].querySelectorAll(".price-list li");
        var any = false;
        for (var r = 0; r < rows.length; r++) {
          var itemText = rows[r].querySelector(".item").textContent.toLowerCase();
          var showRow = !q || itemText.indexOf(q) > -1 || groupName.indexOf(q) > -1;
          rows[r].style.display = showRow ? "" : "none";
          if (showRow) { any = true; }
        }
        groups[g].style.display = any ? "" : "none";
        if (any) { visible++; }
      }

      if (message) { message.style.display = (q && visible === 0) ? "block" : "none"; }
    }

    input.addEventListener("input", run);
  }

  /* ---------- Vendors page: category filter ---------- */
  function setupVendorFilter() {
    var buttons = document.querySelectorAll(".filter-btn");
    var cards = document.querySelectorAll(".vendor-card");
    if (!buttons.length) { return; }

    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function () {
        var filter = this.getAttribute("data-filter");
        for (var b = 0; b < buttons.length; b++) { buttons[b].classList.remove("active"); }
        this.classList.add("active");
        for (var c = 0; c < cards.length; c++) {
          var show = filter === "all" || cards[c].getAttribute("data-category") === filter;
          cards[c].style.display = show ? "" : "none";
        }
      });
    }
  }

  /* ---------- Contact page: form ---------- */
  function setupContact() {
    var form = $("contactForm");
    if (!form) { return; }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = {};
      new FormData(form).forEach(function (value, key) { data[key] = value; });
      data.date = new Date().toLocaleString("en-IN");

      var messages = load(MSG_KEY, []);
      messages.push(data);
      save(MSG_KEY, messages);

      form.reset();
      var ok = $("successMsg");
      if (ok) {
        ok.style.display = "block";
        ok.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(function () { ok.style.display = "none"; }, 6000);
      }
    });
  }

  /* ---------- Cart page ---------- */
  function itemHtml(item) {
    var unit = item.unit ? " / " + escapeHtml(item.unit) : "";
    return '<div class="cart-item" data-id="' + escapeHtml(item.id) + '">' +
      '<div class="ci-emoji">' + escapeHtml(item.emoji) + '</div>' +
      '<div class="ci-info"><h3>' + escapeHtml(item.name) + '</h3><p>' + money(item.price) + unit + '</p></div>' +
      '<div class="qty">' +
        '<button type="button" class="qty-btn" data-act="dec" aria-label="Decrease quantity">−</button>' +
        '<span>' + item.qty + '</span>' +
        '<button type="button" class="qty-btn" data-act="inc" aria-label="Increase quantity">+</button>' +
      '</div>' +
      '<div class="ci-total">' + money(item.price * item.qty) + '</div>' +
      '<button type="button" class="remove-btn" data-act="remove" aria-label="Remove item">✕</button>' +
    '</div>';
  }

  function renderPastOrders() {
    var holder = $("pastOrders");
    if (!holder) { return; }
    var orders = load(ORDERS_KEY, []);
    if (!orders.length) { holder.style.display = "none"; return; }

    var html = '<h2>Your Recent Orders</h2><div class="past-list">';
    orders.slice(0, 5).forEach(function (o) {
      var count = o.items.reduce(function (s, i) { return s + i.qty; }, 0);
      html += '<div class="past-order"><strong>' + escapeHtml(o.id) + '</strong>' +
        '<span>' + escapeHtml(o.date) + '</span>' +
        '<span>' + count + ' item' + (count === 1 ? '' : 's') + '</span>' +
        '<span class="past-total">' + money(o.total) + '</span></div>';
    });
    html += '</div>';
    holder.innerHTML = html;
    holder.style.display = "block";
  }

  function setupCartPage() {
    var listEl = $("cartItems");
    if (!listEl) { return; }

    var emptyEl = $("cartEmpty");
    var wrapEl = $("cartWrap");
    var checkoutEl = $("checkoutSection");
    var doneEl = $("orderDone");
    var couponInput = $("couponInput");
    var couponBtn = $("couponBtn");
    var couponMsg = $("couponMsg");

    function setCouponMessage(text, type) {
      couponMsg.textContent = text;
      couponMsg.className = "coupon-msg " + (type || "");
    }

    function render() {
      var cart = getCart();
      var has = cart.length > 0;
      emptyEl.style.display = has ? "none" : "block";
      wrapEl.style.display = has ? "grid" : "none";
      checkoutEl.style.display = has ? "block" : "none";
      if (!has) { renderPastOrders(); return; }

      listEl.innerHTML = cart.map(itemHtml).join("");

      var t = calcTotals(cart);
      $("sumItems").textContent = cartCount(cart);
      $("sumSubtotal").textContent = money(t.subtotal);
      $("sumDiscount").textContent = "- " + money(t.discount);
      $("sumDiscountRow").style.display = t.discount > 0 ? "flex" : "none";
      $("sumDelivery").textContent = t.delivery === 0 ? "FREE" : money(t.delivery);
      $("sumTotal").textContent = money(t.total);

      var hint = $("deliveryHint");
      if (t.subtotal <= FREE_DELIVERY_ABOVE) {
        hint.textContent = "Add " + money(FREE_DELIVERY_ABOVE + 1 - t.subtotal) + " more to get free delivery!";
        hint.style.display = "block";
      } else {
        hint.style.display = "none";
      }

      if (couponApplied()) {
        couponInput.value = COUPON_CODE;
        couponInput.disabled = true;
        couponBtn.textContent = "Remove";
        couponBtn.dataset.mode = "remove";
      } else {
        couponInput.disabled = false;
        couponBtn.textContent = "Apply";
        couponBtn.dataset.mode = "apply";
      }
      renderPastOrders();
    }

    // Quantity buttons and remove
    listEl.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) { return; }
      var row = btn.closest(".cart-item");
      var id = row.getAttribute("data-id");
      var cart = getCart();

      for (var i = 0; i < cart.length; i++) {
        if (cart[i].id !== id) { continue; }
        var act = btn.getAttribute("data-act");
        if (act === "inc") { cart[i].qty = Math.min(cart[i].qty + 1, 99); }
        if (act === "dec") { cart[i].qty -= 1; }
        if (act === "remove" || cart[i].qty <= 0) { cart.splice(i, 1); }
        break;
      }
      setCart(cart);
      render();
    });

    // Clear cart
    $("clearCart").addEventListener("click", function () {
      setCart([]);
      save(COUPON_KEY, "");
      setCouponMessage("", "");
      render();
    });

    // Coupon
    couponBtn.addEventListener("click", function () {
      if (couponBtn.dataset.mode === "remove") {
        save(COUPON_KEY, "");
        couponInput.value = "";
        setCouponMessage("Coupon removed.", "");
        render();
        return;
      }
      var code = couponInput.value.trim().toUpperCase();
      if (!code) {
        setCouponMessage("Please enter a coupon code.", "err");
      } else if (code !== COUPON_CODE) {
        setCouponMessage("Sorry, that coupon code is not valid.", "err");
      } else if (load(ORDERS_KEY, []).length > 0) {
        setCouponMessage(COUPON_CODE + " is valid on your first order only.", "err");
      } else {
        save(COUPON_KEY, COUPON_CODE);
        setCouponMessage("🎉 " + COUPON_CODE + " applied - " + COUPON_PERCENT + "% off!", "ok");
      }
      render();
    });

    // Place order
    $("checkoutForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var cart = getCart();
      if (!cart.length) { return; }

      var form = e.target;
      var totals = calcTotals(cart);
      var order = {
        id: "AM" + String(Date.now()).slice(-7),
        date: new Date().toLocaleString("en-IN"),
        name: form.elements["name"].value.trim(),
        phone: form.elements["phone"].value.trim(),
        address: form.elements["address"].value.trim(),
        payment: form.elements["payment"].value,
        items: cart,
        subtotal: totals.subtotal,
        discount: totals.discount,
        delivery: totals.delivery,
        total: totals.total
      };

      var orders = load(ORDERS_KEY, []);
      orders.unshift(order);
      save(ORDERS_KEY, orders);
      setCart([]);
      save(COUPON_KEY, "");
      form.reset();

      var lines = order.items.map(function (it) {
        return '<li><span>' + escapeHtml(it.emoji) + ' ' + escapeHtml(it.name) + ' × ' + it.qty +
          '</span><span>' + money(it.price * it.qty) + '</span></li>';
      }).join("");

      doneEl.innerHTML =
        '<div class="done-icon">✅</div>' +
        '<h2>Thank you, ' + escapeHtml(order.name) + '!</h2>' +
        '<p>Your order <strong>' + escapeHtml(order.id) + '</strong> has been placed.</p>' +
        '<ul class="done-list">' + lines + '</ul>' +
        '<p class="done-total">Total to pay: <strong>' + money(order.total) + '</strong> (' + escapeHtml(order.payment) + ')</p>' +
        '<p>Delivery to: ' + escapeHtml(order.address) + '</p>' +
        '<p class="done-note">Your local sellers will deliver it today or tomorrow.</p>' +
        '<a href="products.html" class="btn">Continue Shopping</a>';
      doneEl.style.display = "block";
      emptyEl.style.display = "none";
      wrapEl.style.display = "none";
      checkoutEl.style.display = "none";
      doneEl.scrollIntoView({ behavior: "smooth", block: "start" });
      renderPastOrders();
    });

    render();
  }

  /* ---------- Start everything ---------- */
  setupNav();
  setupAddButtons();
  enhanceShopPage();
  setupSearch();
  setupVendorFilter();
  setupContact();
  setupCartPage();
})();