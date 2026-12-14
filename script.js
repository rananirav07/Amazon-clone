const catalog = [
    { id: "headset", category: "gaming", name: "Gaming headset", price: 3999 },
    { id: "controller", category: "gaming", name: "Wireless game controller", price: 4499 },
    { id: "skillet", category: "cookware", name: "Cast iron skillet", price: 2499 },
    { id: "cookware-set", category: "cookware", name: "Nonstick cookware set", price: 5999 },
    { id: "earbuds", category: "electronics", name: "Wireless earbuds", price: 3499 },
    { id: "power-bank", category: "electronics", name: "USB-C power bank", price: 2999 },
    { id: "lamp", category: "decor", name: "Ceramic table lamp", price: 4499 },
    { id: "wall-art", category: "decor", name: "Framed wall art", price: 2799 }
];

const search = document.querySelector(".search");
const searchInput = search.querySelector(".input");
const categorySelect = search.querySelector(".all");
const categoryLinks = [...document.querySelectorAll("[data-category]")];
const categories = new Map(categoryLinks.map(link => {
    const id = link.dataset.category;
    const card = link.closest(".bborder");
    const heading = card.querySelector("h2").textContent;
    const name = [...categorySelect.options].find(option => option.value === id).text;
    return [id, { card, heading, name }];
}));
const noMatches = document.querySelector(".no-matches");
const cartButton = document.querySelector(".cart");
const cartCount = cartButton.querySelector(".cart-count");
const dialog = document.querySelector(".shop-dialog");
const title = dialog.querySelector("#shop-title");
const summary = dialog.querySelector(".shop-summary");
const items = dialog.querySelector(".shop-items");
const total = dialog.querySelector(".shop-total");
const switchButton = dialog.querySelector(".shop-switch");
const status = dialog.querySelector(".shop-status");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const storageKey = "amazon-clone-cart";
const maxQuantity = 99;

const cart = loadCart();
let view;
let lastCatalog = { category: "all", query: "" };

function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        return new Map(catalog.flatMap(({ id }) => {
            const quantity = saved?.[id];
            return Number.isInteger(quantity) && quantity > 0
                ? [[id, Math.min(quantity, maxQuantity)]]
                : [];
        }));
    } catch {
        return new Map();
    }
}

function updateCartCount() {
    const count = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
    cartCount.textContent = count;
    cartCount.hidden = count === 0;
    cartButton.setAttribute("aria-label", `Cart, ${count} ${count === 1 ? "item" : "items"}`);
}

function setQuantity(product, quantity) {
    if (quantity > 0) {
        cart.set(product.id, quantity);
    } else {
        cart.delete(product.id);
    }

    try {
        localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(cart)));
    } catch {
        // The cart still works for this visit when storage is unavailable.
    }

    updateCartCount();
}

function matchingProducts(category, query) {
    const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);

    return catalog.filter(product => {
        if (category !== "all" && product.category !== category) return false;
        const { name, heading } = categories.get(product.category);
        const searchable = normalize(`${product.name} ${name} ${heading}`);
        return terms.every(term => searchable.includes(term));
    });
}

function filterCards() {
    const category = categorySelect.value;
    const matches = matchingProducts(category, searchInput.value);
    const visibleCategories = new Set(matches.map(product => product.category));

    for (const [id, { card }] of categories) {
        card.hidden = !visibleCategories.has(id);
    }

    noMatches.hidden = matches.length > 0;
}

function control(label, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

function money(cents) {
    return currency.format(cents / 100);
}

function productRow(product, inCart) {
    const row = document.createElement("li");
    const details = document.createElement("div");
    const name = document.createElement("strong");
    const price = document.createElement("p");
    const actions = document.createElement("div");
    const quantity = cart.get(product.id) ?? 0;
    let controls;

    name.textContent = product.name;
    price.textContent = inCart && quantity > 1
        ? `${money(product.price)} each · ${money(product.price * quantity)}`
        : money(product.price);
    details.append(name, price);
    actions.className = "shop-actions";

    if (inCart) {
        const change = (action, newQuantity) => {
            setQuantity(product, newQuantity);
            const controls = renderCart(product.id);
            const next = controls?.[action];
            (next && !next.disabled ? next : controls?.remove ?? title).focus();
            status.textContent = newQuantity
                ? `${product.name} quantity updated to ${newQuantity}.`
                : `${product.name} removed from your cart.`;
        };
        const decrease = control("−", () => change("decrease", quantity - 1));
        const increase = control("+", () => change("increase", quantity + 1));
        const remove = control("Remove", () => change("remove", 0));
        const count = document.createElement("strong");
        count.textContent = quantity;
        decrease.disabled = quantity === 1;
        increase.disabled = quantity === maxQuantity;
        decrease.setAttribute("aria-label", `Decrease quantity of ${product.name}`);
        increase.setAttribute("aria-label", `Increase quantity of ${product.name}`);
        remove.setAttribute("aria-label", `Remove ${product.name}`);
        actions.append(decrease, count, increase, remove);
        controls = { decrease, increase, remove };
    } else {
        const add = control("Add to cart", () => {
            const newQuantity = (cart.get(product.id) ?? 0) + 1;
            setQuantity(product, newQuantity);
            status.textContent = `${product.name} added. ${newQuantity} in your cart.`;
            if (newQuantity === maxQuantity) {
                add.disabled = true;
                add.textContent = "Limit reached";
                switchButton.focus();
            }
        });
        add.setAttribute("aria-label", `Add ${product.name} to cart`);
        if (quantity === maxQuantity) {
            add.disabled = true;
            add.textContent = "Limit reached";
        }
        actions.append(add);
    }

    row.append(details, actions);
    return { row, controls };
}

function renderCart(focusProductId) {
    const products = catalog.filter(product => cart.has(product.id));
    let focusControls;
    const rows = products.map(product => {
        const { row, controls } = productRow(product, true);
        if (product.id === focusProductId) focusControls = controls;
        return row;
    });
    items.replaceChildren(...rows);
    summary.textContent = products.length ? "Items in your demo cart" : "Your cart is empty.";
    total.hidden = products.length === 0;
    total.textContent = `Subtotal ${money(products.reduce(
        (sum, product) => sum + product.price * cart.get(product.id), 0
    ))}`;
    return focusControls;
}

function showShop(nextView) {
    view = nextView;
    status.textContent = "";

    if (view === "cart") {
        title.textContent = "Shopping Cart";
        switchButton.textContent = "Continue shopping";
        renderCart();
    } else {
        const { category, query } = lastCatalog;
        const results = matchingProducts(category, query);
        const categoryTitle = categories.get(category)?.name ?? "Shop all";
        title.textContent = query ? `Results for “${query}”` : categoryTitle;
        summary.textContent = results.length
            ? `${results.length} demo ${results.length === 1 ? "product" : "products"}`
            : "No products found. Try a different search or category.";
        total.hidden = true;
        switchButton.textContent = "View cart";
        items.replaceChildren(...results.map(product => productRow(product, false).row));
    }

    if (!dialog.open) dialog.showModal();
    title.focus();
}

function browse(category, query = "") {
    lastCatalog = { category, query };
    showShop("catalog");
}

search.addEventListener("submit", event => {
    event.preventDefault();
    browse(categorySelect.value, searchInput.value.trim());
});
searchInput.addEventListener("input", filterCards);
categorySelect.addEventListener("change", filterCards);
window.addEventListener("pageshow", filterCards);

for (const link of categoryLinks) {
    link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        browse(link.dataset.category);
    });
}

document.querySelector(".browse-all").addEventListener("click", () => browse("all"));
cartButton.addEventListener("click", () => showShop("cart"));
switchButton.addEventListener("click", () => showShop(view === "cart" ? "catalog" : "cart"));
updateCartCount();

const navbar = document.querySelector(".navbar");
window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 20);
}, { passive: true });

document.querySelector(".footer_panel1").addEventListener("click", () => {
    searchInput.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
});

const hero = document.querySelector(".hero-section");
const banners = ["bgi1.jpg", "bgi2.jpg", "bgi3.jpg", "bgi4.jpg"];
let bannerIndex = 0;

setInterval(() => {
    if (reducedMotion.matches || document.hidden || dialog.open || hero.matches(":hover, :focus-within")) return;
    bannerIndex = (bannerIndex + 1) % banners.length;
    hero.style.backgroundImage = `url(${banners[bannerIndex]})`;
}, 3000);
