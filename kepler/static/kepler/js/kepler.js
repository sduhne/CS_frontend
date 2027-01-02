/* Kepler: comportamiento de la interfaz. Sin dependencias ni llamadas a terceros. */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var MINUS = "\u2212";

  function readJSON(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function money(n) {
    var text = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < 0 && round2(n) !== 0 ? MINUS : "") + text;
  }
  function val(input) { var n = parseFloat(input && input.value); return isNaN(n) ? 0 : n; }

  /* ---- menú en pantallas angostas ---- */
  var toggle = $("[data-menu]");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = $("#side").classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---- confirmaciones e impresión ---- */
  document.addEventListener("submit", function (ev) {
    var msg = ev.target.getAttribute("data-confirm");
    if (msg && !window.confirm(msg)) ev.preventDefault();
  });
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-print]")) { ev.preventDefault(); window.print(); }
    $$("details.taxpick[open]").forEach(function (d) { if (!d.contains(ev.target)) d.removeAttribute("open"); });
  });
  document.addEventListener("change", function (ev) {
    if (ev.target.matches("[data-autosubmit]")) ev.target.form.submit();
  });

  /* ---- datos del contacto al elegirlo en un documento ---- */
  var partnerData = readJSON("partner-data");
  var partnerSelect = $("[data-partner]");
  if (partnerData && partnerSelect) {
    partnerSelect.addEventListener("change", function () {
      var info = partnerData[partnerSelect.value];
      if (!info) return;
      Object.keys(info).forEach(function (key) {
        var target = $('[data-fill="' + key + '"]');
        if (target) { target.value = info[key]; target.dispatchEvent(new Event("change", { bubbles: true })); }
      });
    });
  }

  /* ---- partidas de documentos y de pólizas ---- */
  var lineData = readJSON("line-data") || { products: {}, taxes: {} };

  function taxSummary(row) {
    var summary = $("[data-tax-summary]", row);
    if (!summary) return;
    var names = $$('.taxpick input[type="checkbox"]:checked', row).map(function (cb) {
      return cb.closest("label").textContent.trim();
    });
    summary.textContent = names.length ? names.join(", ") : "Sin impuestos";
  }

  function recalcDoc(table) {
    var subtotal = 0, tax = 0, ret = 0;
    $$("[data-line]", table).forEach(function (row) {
      if (row.classList.contains("removed")) return;
      var qty = val($('[name$="-qty"]', row)), price = val($('[name$="-price_unit"]', row));
      var disc = val($('[name$="-discount"]', row));
      var base = round2(qty * price * (100 - disc) / 100);
      $$('.taxpick input[type="checkbox"]:checked', row).forEach(function (cb) {
        var info = lineData.taxes[cb.value];
        if (!info) return;
        var amount = round2(base * info.rate);
        if (info.ret) ret += amount; else tax += amount;
      });
      subtotal += base;
      var cell = $("[data-amount]", row);
      if (cell) cell.textContent = money(base);
    });
    var box = $("[data-totals]");
    if (!box) return;
    $('[data-t="subtotal"]', box).textContent = money(subtotal);
    $('[data-t="tax"]', box).textContent = money(tax);
    $('[data-t="ret"]', box).textContent = MINUS + money(ret);
    $('[data-row="ret"]', box).hidden = ret === 0;
    $('[data-t="total"]', box).textContent = money(subtotal + tax - ret);
  }

  function recalcEntry(table) {
    var debit = 0, credit = 0;
    $$("[data-line]", table).forEach(function (row) {
      if (row.classList.contains("removed")) return;
      debit += val($('[name$="-debit"]', row));
      credit += val($('[name$="-credit"]', row));
    });
    var box = $("[data-entry-totals]");
    if (!box) return;
    $('[data-t="debit"]', box).textContent = money(debit);
    $('[data-t="credit"]', box).textContent = money(credit);
    var diff = round2(debit - credit);
    var out = $('[data-t="diff"]', box);
    out.textContent = money(diff);
    out.classList.toggle("down", diff !== 0);
  }

  function fillFromProduct(row, mode) {
    var select = $('[name$="-product"]', row);
    var info = lineData.products[select.value];
    if (!info) return;
    var desc = $('[name$="-description"]', row);
    if (desc) desc.value = info.name;
    var unit = $('[name$="-unit"]', row);
    if (unit) unit.value = info.unit;
    var price = $('[name$="-price_unit"]', row);
    if (price) price.value = mode === "purchase" ? info.cost : info.price;
    var wanted = mode === "purchase" ? info.taxes_purchase : info.taxes_sale;
    $$('.taxpick input[type="checkbox"]', row).forEach(function (cb) {
      cb.checked = wanted.indexOf(parseInt(cb.value, 10)) !== -1;
    });
    taxSummary(row);
  }

  $$("[data-lines]").forEach(function (table) {
    var prefix = table.getAttribute("data-prefix");
    var kind = table.getAttribute("data-kind") || "doc";
    var mode = table.getAttribute("data-mode") || "sale";
    var total = document.getElementById("id_" + prefix + "-TOTAL_FORMS");
    var template = $("template[data-empty-row]");
    var recalc = function () { (kind === "entry" ? recalcEntry : recalcDoc)(table); };

    function addRow() {
      var index = parseInt(total.value, 10);
      var html = template.innerHTML.replace(/__prefix__/g, String(index));
      var holder = document.createElement("tbody");
      holder.innerHTML = html;
      var row = holder.firstElementChild;
      $("tbody", table).appendChild(row);
      total.value = String(index + 1);
      taxSummary(row);
      var first = $("select, input:not([type=hidden])", row);
      if (first) first.focus();
      recalc();
    }

    var addBtn = $("[data-add-line]");
    if (addBtn) addBtn.addEventListener("click", addRow);

    table.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-del-line]");
      if (!btn) return;
      var row = btn.closest("[data-line]");
      var del = $('input[name$="-DELETE"]', row);
      if (del) del.checked = true;
      row.classList.add("removed");
      recalc();
    });
    table.addEventListener("change", function (ev) {
      var row = ev.target.closest("[data-line]");
      if (!row) return;
      if (ev.target.matches('[name$="-product"]')) fillFromProduct(row, mode);
      if (ev.target.matches('.taxpick input')) taxSummary(row);
      recalc();
    });
    table.addEventListener("input", recalc);

    $$("[data-line]", table).forEach(taxSummary);
    if (kind === "doc" && !$$("[data-line]", table).length) addRow(); else recalc();
  });

  /* ---- tablero de oportunidades: arrastrar entre etapas ---- */
  var board = $("[data-kanban]");
  if (board) {
    var dragged = null, origin = null;
    var token = ($("[name=csrfmiddlewaretoken]") || {}).value;

    function refreshColumn(list) {
      var col = list.closest(".kan-col");
      var cards = $$(".kan-card", list);
      var sum = cards.reduce(function (acc, c) { return acc + parseFloat(c.getAttribute("data-amount") || "0"); }, 0);
      $("[data-count]", col).textContent = String(cards.length);
      $("[data-sum]", col).textContent = Math.round(sum).toLocaleString("en-US");
      var empty = $("[data-empty]", col);
      if (empty) empty.hidden = cards.length > 0;
    }

    board.addEventListener("dragstart", function (ev) {
      var card = ev.target.closest(".kan-card");
      if (!card) return;
      dragged = card; origin = card.parentElement;
      card.classList.add("dragging");
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", card.getAttribute("data-id"));
    });
    board.addEventListener("dragend", function () {
      if (dragged) dragged.classList.remove("dragging");
      $$(".kan-col.over", board).forEach(function (c) { c.classList.remove("over"); });
    });
    $$(".kan-col", board).forEach(function (col) {
      col.addEventListener("dragover", function (ev) { if (dragged) { ev.preventDefault(); col.classList.add("over"); } });
      col.addEventListener("dragleave", function (ev) { if (!col.contains(ev.relatedTarget)) col.classList.remove("over"); });
      col.addEventListener("drop", function (ev) {
        ev.preventDefault();
        col.classList.remove("over");
        var list = $(".kan-list", col);
        if (!dragged || list === origin) return;
        var card = dragged, from = origin;
        list.appendChild(card);
        refreshColumn(list); refreshColumn(from);
        var body = new URLSearchParams();
        body.set("stage", list.getAttribute("data-stage"));
        fetch(card.getAttribute("data-move-url"), {
          method: "POST", credentials: "same-origin",
          headers: { "X-CSRFToken": token, "X-Requested-With": "fetch", "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString()
        }).then(function (res) {
          if (!res.ok) throw new Error("No se pudo mover la oportunidad.");
          return res.json();
        }).then(function (data) {
          if (data.reload) window.location.reload();
        }).catch(function (err) {
          from.appendChild(card);
          refreshColumn(list); refreshColumn(from);
          window.alert(err.message);
        });
      });
    });
  }

  /* ---- gráficas: etiqueta al pasar o enfocar cada barra ---- */
  $$(".chart").forEach(function (chart) {
    var tip = document.createElement("div");
    tip.className = "tip";
    tip.hidden = true;
    chart.appendChild(tip);
    function show(target) {
      tip.textContent = "";
      var title = document.createElement("span");
      title.textContent = target.getAttribute("data-tip-title") + " · ";
      var value = document.createElement("b");
      value.textContent = target.getAttribute("data-tip-value");
      tip.appendChild(title); tip.appendChild(value);
      tip.hidden = false;
      var box = chart.getBoundingClientRect(), rect = target.getBoundingClientRect();
      var left = rect.left - box.left + rect.width / 2 - tip.offsetWidth / 2;
      left = Math.max(0, Math.min(left, box.width - tip.offsetWidth));
      tip.style.left = left + "px";
      tip.style.top = Math.max(0, rect.top - box.top - tip.offsetHeight - 6) + "px";
    }
    function hide() { tip.hidden = true; }
    $$("[data-tip-title]", chart).forEach(function (el) {
      el.addEventListener("mouseenter", function () { show(el); });
      el.addEventListener("mouseleave", hide);
      el.addEventListener("focus", function () { show(el); });
      el.addEventListener("blur", hide);
    });
  });
})();
