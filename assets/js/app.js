/* ==========================================================================
   أكلات الشيف يونس للأكلات الموصلية — Interactive Menu & Order Cart Logic
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.CHEF_YOUNIS_DATA;
  if (!DATA) return;

  const { categories, items, whatsappPhone, currencyLabel } = DATA;

  const CART_STORAGE_KEY = 'chef_younis_cart_v1';
  const CUSTOMER_STORAGE_KEY = 'chef_younis_customer_v1';

  const header = document.getElementById('siteHeader');
  const categoriesBar = document.getElementById('categoriesBar');
  const menuGrid = document.getElementById('menuGrid');
  const searchInput = document.getElementById('menuSearch');
  const searchClear = document.getElementById('searchClear');
  const resultsCount = document.getElementById('resultsCount');
  const backToTop = document.getElementById('backToTop');
  const yearEl = document.getElementById('currentYear');
  const toastMsg = document.getElementById('toastMsg');

  // Modal elements
  const modal = document.getElementById('dishModal');
  const modalClose = document.getElementById('modalClose');
  const modalImg = document.getElementById('modalImg');
  const modalCat = document.getElementById('modalCat');
  const modalTitle = document.getElementById('modalTitle');
  const modalSize = document.getElementById('modalSize');
  const modalPrice = document.getElementById('modalPrice');
  const modalQtyMinus = document.getElementById('modalQtyMinus');
  const modalQtyPlus = document.getElementById('modalQtyPlus');
  const modalQtyVal = document.getElementById('modalQtyVal');
  const modalAddToCartBtn = document.getElementById('modalAddToCartBtn');
  const modalAddToCartLabel = document.getElementById('modalAddToCartLabel');
  const modalOrderBtn = document.getElementById('modalOrderBtn');

  // Cart elements
  const headerCartBtn = document.getElementById('headerCartBtn');
  const headerCartBadge = document.getElementById('headerCartBadge');
  const floatingCartBar = document.getElementById('floatingCartBar');
  const fcbCount = document.getElementById('fcbCount');
  const fcbTotal = document.getElementById('fcbTotal');
  const cartBackdrop = document.getElementById('cartBackdrop');
  const cartDrawer = document.getElementById('cartDrawer');
  const cartCloseBtn = document.getElementById('cartCloseBtn');
  const cartClearBtn = document.getElementById('cartClearBtn');
  const cartHeaderCount = document.getElementById('cartHeaderCount');
  const cartItemsList = document.getElementById('cartItemsList');
  const cartEmptyState = document.getElementById('cartEmptyState');
  const cartBrowseBtn = document.getElementById('cartBrowseBtn');
  const cartCustomerForm = document.getElementById('cartCustomerForm');
  const cartDrawerFooter = document.getElementById('cartDrawerFooter');
  const cartTotalQty = document.getElementById('cartTotalQty');
  const cartSubtotal = document.getElementById('cartSubtotal');
  const cartWeightNote = document.getElementById('cartWeightNote');
  const cartSendWhatsappBtn = document.getElementById('cartSendWhatsappBtn');
  const cartCopyBtn = document.getElementById('cartCopyBtn');

  // Customer detail inputs
  const custName = document.getElementById('custName');
  const custPhone = document.getElementById('custPhone');
  const custAddress = document.getElementById('custAddress');
  const custAddressWrap = document.getElementById('custAddressWrap');
  const custNotes = document.getElementById('custNotes');
  const fulfillmentBtns = document.querySelectorAll('.fulfillment-option');

  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  let activeCategory = 'ALL';
  let searchQuery = '';
  let currentModalItem = null;
  let currentModalQty = 1;
  let toastTimer = null;
  let clearConfirmTimer = null;

  // Cart state: array of { id: number, qty: number }
  let cart = loadCart();
  let customer = loadCustomer();

  function safeStorageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota or private-mode errors
    }
  }

  function loadCart() {
    const saved = safeStorageGet(CART_STORAGE_KEY, []);
    if (!Array.isArray(saved)) return [];
    const validIds = new Set(items.map(it => it.id));
    return saved
      .filter(entry => entry && validIds.has(Number(entry.id)) && Number(entry.qty) > 0)
      .map(entry => ({ id: Number(entry.id), qty: Math.min(99, Math.floor(Number(entry.qty))) }));
  }

  function saveCart() {
    safeStorageSet(CART_STORAGE_KEY, cart);
  }

  function loadCustomer() {
    const defaults = { mode: 'توصيل', name: '', phone: '', address: '', notes: '' };
    const saved = safeStorageGet(CUSTOMER_STORAGE_KEY, {});
    return {
      mode: saved.mode === 'استلام من المطبخ' ? 'استلام من المطبخ' : 'توصيل',
      name: typeof saved.name === 'string' ? saved.name : defaults.name,
      phone: typeof saved.phone === 'string' ? saved.phone : defaults.phone,
      address: typeof saved.address === 'string' ? saved.address : defaults.address,
      notes: typeof saved.notes === 'string' ? saved.notes : defaults.notes
    };
  }

  function saveCustomer() {
    safeStorageSet(CUSTOMER_STORAGE_KEY, customer);
  }

  function formatPrice(price) {
    if (typeof price === 'number') {
      return {
        isNumeric: true,
        text: price.toLocaleString('en-US'),
        html: `<span>${price.toLocaleString('en-US')}</span><span class="currency">${currencyLabel}</span>`
      };
    }
    return {
      isNumeric: false,
      text: String(price),
      html: `<span>${escapeHtml(String(price))}</span>`
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    if (!toastMsg) return;
    toastMsg.textContent = message;
    toastMsg.classList.add('show');
    toastMsg.setAttribute('aria-hidden', 'false');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMsg.classList.remove('show');
      toastMsg.setAttribute('aria-hidden', 'true');
    }, 2200);
  }

  function getItemById(id) {
    return items.find(x => x.id === id);
  }

  function getCartQty(id) {
    const entry = cart.find(e => e.id === id);
    return entry ? entry.qty : 0;
  }

  function getCartTotals() {
    let totalQty = 0;
    let numericSubtotal = 0;
    let hasByWeight = false;

    const detailed = [];
    for (const entry of cart) {
      const item = getItemById(entry.id);
      if (!item) continue;
      totalQty += entry.qty;
      const isNumeric = typeof item.price === 'number';
      if (isNumeric) {
        numericSubtotal += item.price * entry.qty;
      } else {
        hasByWeight = true;
      }
      detailed.push({ item, qty: entry.qty, isNumeric, lineTotal: isNumeric ? item.price * entry.qty : null });
    }

    return { totalQty, numericSubtotal, hasByWeight, detailed };
  }

  function addToCart(id, qtyToAdd) {
    const item = getItemById(id);
    if (!item || qtyToAdd <= 0) return;
    const existing = cart.find(e => e.id === id);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + qtyToAdd);
    } else {
      cart.push({ id, qty: Math.min(99, qtyToAdd) });
    }
    saveCart();
    syncCartUI();
    showToast(`تمت إضافة "${item.name}" إلى السلة`);
  }

  function setCartQty(id, nextQty) {
    const qty = Math.floor(Number(nextQty));
    const idx = cart.findIndex(e => e.id === id);
    if (qty <= 0) {
      if (idx !== -1) cart.splice(idx, 1);
    } else if (idx !== -1) {
      cart[idx].qty = Math.min(99, qty);
    } else {
      cart.push({ id, qty: Math.min(99, qty) });
    }
    saveCart();
    syncCartUI();
  }

  function clearCart() {
    cart = [];
    saveCart();
    resetClearConfirm();
    syncCartUI();
    showToast('تم إفراغ السلة');
  }

  function resetClearConfirm() {
    if (!cartClearBtn) return;
    cartClearBtn.classList.remove('confirming');
    cartClearBtn.textContent = 'إفراغ السلة';
    if (clearConfirmTimer) {
      clearTimeout(clearConfirmTimer);
      clearConfirmTimer = null;
    }
  }

  function syncBodyScrollLock() {
    const modalOpen = modal && modal.classList.contains('open');
    const drawerOpen = cartDrawer && cartDrawer.classList.contains('open');
    document.body.style.overflow = modalOpen || drawerOpen ? 'hidden' : '';
  }

  function getCategoryCount(catId) {
    if (catId === 'ALL') return items.length;
    return items.filter(it => it.category === catId).length;
  }

  function renderCategories() {
    if (!categoriesBar) return;
    const allBtn = {
      id: 'ALL',
      label: 'جميع الأطباق',
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`
    };

    const list = [allBtn, ...categories];
    categoriesBar.innerHTML = list.map(cat => {
      const count = getCategoryCount(cat.id);
      const isActive = cat.id === activeCategory;
      return `
        <button
          type="button"
          class="cat-tab${isActive ? ' active' : ''}"
          role="tab"
          aria-selected="${isActive ? 'true' : 'false'}"
          data-cat="${escapeHtml(cat.id)}"
        >
          ${cat.icon}
          <span>${escapeHtml(cat.label)}</span>
          <span class="cat-count">${count}</span>
        </button>
      `;
    }).join('');

    categoriesBar.querySelectorAll('.cat-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-cat');
        if (next === activeCategory) return;
        activeCategory = next;
        updateActiveTab();
        renderItems();
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        const menuEl = document.getElementById('menu');
        if (menuEl) {
          const targetTop = menuEl.getBoundingClientRect().top + window.scrollY - 6;
          if (window.scrollY > targetTop + 180) {
            window.scrollTo({ top: targetTop, behavior: 'smooth' });
          }
        }
      });
    });
  }

  function updateActiveTab() {
    if (!categoriesBar) return;
    categoriesBar.querySelectorAll('.cat-tab').forEach(btn => {
      const isActive = btn.getAttribute('data-cat') === activeCategory;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }

  function normalizeArabic(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getFilteredItems() {
    const q = normalizeArabic(searchQuery);
    return items.filter(it => {
      const matchCat = activeCategory === 'ALL' || it.category === activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      const haystack = normalizeArabic(`${it.name} ${it.category} ${it.size}`);
      return haystack.includes(q);
    });
  }

  function buildCardCartControl(itemId, qty) {
    if (qty > 0) {
      return `
        <div class="qty-stepper" data-stop-card="true" aria-label="تعديل الكمية في السلة">
          <button type="button" class="qty-btn js-card-minus" data-id="${itemId}" aria-label="تقليل الكمية">−</button>
          <span class="qty-val">${qty}</span>
          <button type="button" class="qty-btn js-card-plus" data-id="${itemId}" aria-label="زيادة الكمية">+</button>
        </div>
      `;
    }
    return `
      <button type="button" class="btn-add-card js-card-add" data-id="${itemId}" data-stop-card="true" aria-label="أضف إلى السلة">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span>أضف للسلة</span>
      </button>
    `;
  }

  function renderItems() {
    if (!menuGrid) return;
    const filtered = getFilteredItems();

    if (resultsCount) {
      resultsCount.textContent = filtered.length;
    }

    if (filtered.length === 0) {
      menuGrid.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <h3>لا توجد نتائج مطابقة</h3>
          <p>جرّب البحث بكلمة أخرى أو اعرض جميع أقسام القائمة.</p>
          <button type="button" class="btn-primary" id="resetFilterBtn">عرض جميع الأطباق</button>
        </div>
      `;
      const resetBtn = document.getElementById('resetFilterBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          activeCategory = 'ALL';
          searchQuery = '';
          if (searchInput) searchInput.value = '';
          if (searchClear) searchClear.classList.remove('visible');
          updateActiveTab();
          renderItems();
        });
      }
      return;
    }

    menuGrid.innerHTML = filtered.map((it, idx) => {
      const p = formatPrice(it.price);
      const qty = getCartQty(it.id);
      const delay = Math.min(idx * 25, 300);
      return `
        <article
          class="dish-card${qty > 0 ? ' in-cart' : ''}"
          style="animation-delay:${delay}ms"
          tabindex="0"
          role="button"
          aria-label="${escapeHtml(it.name)} — ${escapeHtml(it.size)} — ${escapeHtml(p.text)}"
          data-id="${it.id}"
        >
          <div class="dish-media">
            <img
              src="${escapeHtml(it.image)}"
              alt="${escapeHtml(it.name)}"
              loading="lazy"
              decoding="async"
              width="640"
              height="480"
            />
            <span class="dish-cat-badge">${escapeHtml(it.category)}</span>
          </div>
          <div class="dish-body">
            <h3 class="dish-name">${escapeHtml(it.name)}</h3>
            <div class="dish-meta-row">
              <span class="dish-size">${escapeHtml(it.size)}</span>
              <span class="dish-price${p.isNumeric ? '' : ' by-weight'}">${p.html}</span>
            </div>
            <div class="dish-cart-action" data-stop-card="true">
              ${buildCardCartControl(it.id, qty)}
            </div>
          </div>
        </article>
      `;
    }).join('');

    menuGrid.querySelectorAll('.dish-card').forEach(card => {
      const openHandler = () => {
        const id = Number(card.getAttribute('data-id'));
        const item = getItemById(id);
        if (item) openModal(item);
      };
      card.addEventListener('click', e => {
        if (e.target.closest('[data-stop-card]')) return;
        openHandler();
      });
      card.addEventListener('keydown', e => {
        if (e.target.closest('[data-stop-card]')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openHandler();
        }
      });
    });

    bindCardCartButtons();
  }

  function bindCardCartButtons() {
    if (!menuGrid) return;
    menuGrid.querySelectorAll('.js-card-add').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        addToCart(Number(btn.getAttribute('data-id')), 1);
      });
    });
    menuGrid.querySelectorAll('.js-card-plus').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(btn.getAttribute('data-id'));
        setCartQty(id, getCartQty(id) + 1);
      });
    });
    menuGrid.querySelectorAll('.js-card-minus').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(btn.getAttribute('data-id'));
        setCartQty(id, getCartQty(id) - 1);
      });
    });
  }

  function updateCardCartStates() {
    if (!menuGrid) return;
    menuGrid.querySelectorAll('.dish-card').forEach(card => {
      const id = Number(card.getAttribute('data-id'));
      const qty = getCartQty(id);
      card.classList.toggle('in-cart', qty > 0);
      const wrap = card.querySelector('.dish-cart-action');
      if (wrap) {
        wrap.innerHTML = buildCardCartControl(id, qty);
      }
    });
    bindCardCartButtons();
  }

  function updateModalAddLabel() {
    if (!modalAddToCartLabel || !currentModalItem) return;
    const isNumeric = typeof currentModalItem.price === 'number';
    if (isNumeric) {
      const total = (currentModalItem.price * currentModalQty).toLocaleString('en-US');
      modalAddToCartLabel.textContent = `أضف إلى السلة — ${total} ${currencyLabel}`;
    } else {
      modalAddToCartLabel.textContent = `أضف إلى السلة (${currentModalQty})`;
    }
  }

  function openModal(item) {
    if (!modal) return;
    currentModalItem = item;
    currentModalQty = 1;

    const p = formatPrice(item.price);
    modalImg.src = item.image;
    modalImg.alt = item.name;
    modalCat.textContent = item.category;
    modalTitle.textContent = item.name;
    modalSize.textContent = item.size;
    modalPrice.textContent = p.isNumeric ? `${p.text} ${currencyLabel}` : p.text;
    if (modalQtyVal) modalQtyVal.textContent = String(currentModalQty);
    updateModalAddLabel();

    const msg = encodeURIComponent(
      `السلام عليكم الشيف يونس، أود الاستفسار وطلب:\n` +
      `الصنف: ${item.name}\n` +
      `القسم: ${item.category}\n` +
      `الحجم: ${item.size}\n` +
      `السعر: ${p.isNumeric ? p.text + ' ' + currencyLabel : p.text}`
    );
    modalOrderBtn.href = `https://wa.me/${whatsappPhone}?text=${msg}`;

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    syncBodyScrollLock();
    modalClose.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    syncBodyScrollLock();
  }

  function openCartDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    renderCartDrawer();
    cartBackdrop.classList.add('open');
    cartBackdrop.setAttribute('aria-hidden', 'false');
    cartDrawer.classList.add('open');
    cartDrawer.setAttribute('aria-hidden', 'false');
    syncBodyScrollLock();
    if (cartCloseBtn) cartCloseBtn.focus();
  }

  function closeCartDrawer() {
    if (!cartDrawer || !cartBackdrop) return;
    resetClearConfirm();
    cartBackdrop.classList.remove('open');
    cartBackdrop.setAttribute('aria-hidden', 'true');
    cartDrawer.classList.remove('open');
    cartDrawer.setAttribute('aria-hidden', 'true');
    syncBodyScrollLock();
  }

  function syncCartUI() {
    const { totalQty, numericSubtotal, hasByWeight } = getCartTotals();

    if (headerCartBadge) {
      headerCartBadge.textContent = String(totalQty);
      headerCartBadge.hidden = totalQty === 0;
    }

    if (floatingCartBar) {
      floatingCartBar.hidden = totalQty === 0;
      document.body.classList.toggle('has-cart-bar', totalQty > 0);
    }
    if (fcbCount) fcbCount.textContent = String(totalQty);
    if (fcbTotal) {
      if (numericSubtotal > 0 && hasByWeight) {
        fcbTotal.textContent = `${numericSubtotal.toLocaleString('en-US')} ${currencyLabel} + وزن`;
      } else if (numericSubtotal > 0) {
        fcbTotal.textContent = `${numericSubtotal.toLocaleString('en-US')} ${currencyLabel}`;
      } else if (hasByWeight) {
        fcbTotal.textContent = 'حسب الوزن';
      } else {
        fcbTotal.textContent = `0 ${currencyLabel}`;
      }
    }

    updateCardCartStates();
    renderCartDrawer();
  }

  function renderCartDrawer() {
    const { totalQty, numericSubtotal, hasByWeight, detailed } = getCartTotals();

    if (cartHeaderCount) cartHeaderCount.textContent = String(totalQty);
    if (cartClearBtn) cartClearBtn.hidden = detailed.length === 0;
    if (cartEmptyState) cartEmptyState.hidden = detailed.length > 0;
    if (cartCustomerForm) cartCustomerForm.hidden = detailed.length === 0;
    if (cartDrawerFooter) cartDrawerFooter.hidden = detailed.length === 0;

    if (cartItemsList) {
      cartItemsList.innerHTML = detailed.map(({ item, qty, isNumeric, lineTotal }) => {
        const unitLabel = isNumeric
          ? `${item.price.toLocaleString('en-US')} ${currencyLabel}`
          : String(item.price);
        const linePriceHtml = isNumeric
          ? `<span class="cart-item-price">${lineTotal.toLocaleString('en-US')} ${currencyLabel}</span>`
          : `<span class="cart-item-price by-weight">حسب الوزن</span>`;
        return `
          <div class="cart-item" data-id="${item.id}">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" class="cart-item-img" loading="lazy" />
            <div class="cart-item-content">
              <div class="cart-item-top">
                <div class="cart-item-title">${escapeHtml(item.name)}</div>
                <button type="button" class="cart-item-remove js-cart-remove" data-id="${item.id}" aria-label="حذف الصنف">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                  </svg>
                </button>
              </div>
              <div class="cart-item-meta">${escapeHtml(item.size)} • ${escapeHtml(unitLabel)}</div>
              <div class="cart-item-bottom">
                <div class="qty-stepper qty-stepper-sm">
                  <button type="button" class="qty-btn js-cart-minus" data-id="${item.id}" aria-label="تقليل الكمية">−</button>
                  <span class="qty-val">${qty}</span>
                  <button type="button" class="qty-btn js-cart-plus" data-id="${item.id}" aria-label="زيادة الكمية">+</button>
                </div>
                ${linePriceHtml}
              </div>
            </div>
          </div>
        `;
      }).join('');

      cartItemsList.querySelectorAll('.js-cart-plus').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-id'));
          setCartQty(id, getCartQty(id) + 1);
        });
      });
      cartItemsList.querySelectorAll('.js-cart-minus').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-id'));
          setCartQty(id, getCartQty(id) - 1);
        });
      });
      cartItemsList.querySelectorAll('.js-cart-remove').forEach(btn => {
        btn.addEventListener('click', () => {
          setCartQty(Number(btn.getAttribute('data-id')), 0);
        });
      });
    }

    if (cartTotalQty) cartTotalQty.textContent = String(totalQty);
    if (cartSubtotal) {
      if (numericSubtotal > 0) {
        cartSubtotal.textContent = `${numericSubtotal.toLocaleString('en-US')} ${currencyLabel}`;
      } else if (hasByWeight) {
        cartSubtotal.textContent = 'يُحدد حسب الوزن';
      } else {
        cartSubtotal.textContent = `0 ${currencyLabel}`;
      }
    }
    if (cartWeightNote) cartWeightNote.hidden = !hasByWeight;
  }

  function buildOrderMessage() {
    const { totalQty, numericSubtotal, hasByWeight, detailed } = getCartTotals();
    if (detailed.length === 0) return '';

    const lines = [
      'السلام عليكم الشيف يونس، أود طلب الأصناف التالية:',
      ''
    ];

    detailed.forEach(({ item, qty, isNumeric, lineTotal }, idx) => {
      const priceText = isNumeric
        ? `${lineTotal.toLocaleString('en-US')} ${currencyLabel}`
        : 'حسب الوزن';
      lines.push(`${idx + 1}. ${item.name} (${item.size})`);
      lines.push(`   الكمية: ${qty} — السعر: ${priceText}`);
    });

    lines.push('');
    lines.push(`إجمالي القطع: ${totalQty}`);
    if (numericSubtotal > 0) {
      lines.push(`المجموع التقديري: ${numericSubtotal.toLocaleString('en-US')} ${currencyLabel}`);
    }
    if (hasByWeight) {
      lines.push('ملاحظة: لا يشمل المجموع الأصناف المسعّرة حسب الوزن.');
    }

    lines.push('');
    lines.push(`طريقة الاستلام: ${customer.mode}`);
    if (customer.name.trim()) lines.push(`الاسم: ${customer.name.trim()}`);
    if (customer.phone.trim()) lines.push(`الهاتف: ${customer.phone.trim()}`);
    if (customer.mode === 'توصيل' && customer.address.trim()) {
      lines.push(`العنوان: ${customer.address.trim()}`);
    }
    if (customer.notes.trim()) lines.push(`ملاحظات: ${customer.notes.trim()}`);

    return lines.join('\n');
  }

  function syncCustomerFormUI() {
    if (custName) custName.value = customer.name;
    if (custPhone) custPhone.value = customer.phone;
    if (custAddress) custAddress.value = customer.address;
    if (custNotes) custNotes.value = customer.notes;
    fulfillmentBtns.forEach(btn => {
      const isActive = btn.getAttribute('data-mode') === customer.mode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', isActive ? 'true' : 'false');
    });
    if (custAddressWrap) {
      custAddressWrap.hidden = customer.mode !== 'توصيل';
    }
  }

  // Modal listeners
  if (modalQtyMinus) {
    modalQtyMinus.addEventListener('click', () => {
      if (currentModalQty > 1) {
        currentModalQty -= 1;
        if (modalQtyVal) modalQtyVal.textContent = String(currentModalQty);
        updateModalAddLabel();
      }
    });
  }
  if (modalQtyPlus) {
    modalQtyPlus.addEventListener('click', () => {
      if (currentModalQty < 99) {
        currentModalQty += 1;
        if (modalQtyVal) modalQtyVal.textContent = String(currentModalQty);
        updateModalAddLabel();
      }
    });
  }
  if (modalAddToCartBtn) {
    modalAddToCartBtn.addEventListener('click', () => {
      if (!currentModalItem) return;
      addToCart(currentModalItem.id, currentModalQty);
      closeModal();
    });
  }
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modal) {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal();
    });
  }

  // Cart listeners
  if (headerCartBtn) headerCartBtn.addEventListener('click', openCartDrawer);
  if (floatingCartBar) floatingCartBar.addEventListener('click', openCartDrawer);
  if (cartCloseBtn) cartCloseBtn.addEventListener('click', closeCartDrawer);
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCartDrawer);
  if (cartBrowseBtn) cartBrowseBtn.addEventListener('click', closeCartDrawer);

  if (cartClearBtn) {
    cartClearBtn.addEventListener('click', () => {
      if (cartClearBtn.classList.contains('confirming')) {
        clearCart();
      } else {
        cartClearBtn.classList.add('confirming');
        cartClearBtn.textContent = 'تأكيد الإفراغ؟';
        clearConfirmTimer = setTimeout(resetClearConfirm, 3000);
      }
    });
  }

  fulfillmentBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      customer.mode = btn.getAttribute('data-mode') || 'توصيل';
      saveCustomer();
      syncCustomerFormUI();
    });
  });

  [
    [custName, 'name'],
    [custPhone, 'phone'],
    [custAddress, 'address'],
    [custNotes, 'notes']
  ].forEach(([el, key]) => {
    if (!el) return;
    el.addEventListener('input', () => {
      customer[key] = el.value;
      saveCustomer();
    });
  });

  if (cartCustomerForm) {
    cartCustomerForm.addEventListener('submit', e => e.preventDefault());
  }

  if (cartSendWhatsappBtn) {
    cartSendWhatsappBtn.addEventListener('click', () => {
      const msg = buildOrderMessage();
      if (!msg) return;
      const url = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  if (cartCopyBtn) {
    cartCopyBtn.addEventListener('click', async () => {
      const msg = buildOrderMessage();
      if (!msg) return;
      try {
        await navigator.clipboard.writeText(msg);
        showToast('تم نسخ تفاصيل الطلب');
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = msg;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast('تم نسخ تفاصيل الطلب');
        } catch (__) {
          showToast('تعذّر النسخ التلقائي');
        }
        document.body.removeChild(ta);
      }
    });
  }

  // Global Escape handler
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (cartDrawer && cartDrawer.classList.contains('open')) {
      closeCartDrawer();
    } else if (modal && modal.classList.contains('open')) {
      closeModal();
    }
  });

  // Search handlers
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      if (searchClear) {
        searchClear.classList.toggle('visible', searchQuery.trim().length > 0);
      }
      renderItems();
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', () => {
      searchQuery = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      searchClear.classList.remove('visible');
      renderItems();
    });
  }

  // Scroll listeners
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('scrolled', y > 24);
    if (backToTop) backToTop.classList.toggle('visible', y > 420);
  }, { passive: true });

  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Initial render
  syncCustomerFormUI();
  renderCategories();
  renderItems();
  syncCartUI();
})();
