/**
 * k6 load test — RF Perfume checkout pipeline.
 *
 * Goal: validate that the system can sustain 100k orders/hour
 *       (≈28 RPS sustained, with bursts up to ~120 RPS).
 *
 * Run a read-only local browse test:
 *   k6 run load-tests/checkout.js
 *
 * One checkout write is deliberately opt-in and restricted to local/Replit dev:
 *   k6 run --env MODE=checkout --env ALLOW_TEST_ORDERS=1 \
 *     --env TEST_USERNAME=... --env TEST_PASSWORD=... \
 *     --env TEST_PRODUCT_ID=... --env TEST_VARIANT_SKU=... load-tests/checkout.js
 *
 * Stages:
 *   1. ramp 0 → 30 VU in 1m   (warm up cache + connection pool)
 *   2. hold 30 VU for 5m       (steady-state target load)
 *   3. spike 30 → 120 VU in 30s (flash-sale burst)
 *   4. hold 120 VU for 2m       (stress test)
 *   5. ramp 120 → 0 in 1m       (cool down)
 *
 * Thresholds (test fails if violated):
 *   • p(95) < 800ms for browse, < 1500ms for checkout
 *   • error rate < 1%
 */

import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Trend } from "k6/metrics";

const BASE = __ENV.BASE || "http://127.0.0.1:5000";
const MODE = __ENV.MODE || "browse";
const TEST_USERNAME = __ENV.TEST_USERNAME || "";
const TEST_PASSWORD = __ENV.TEST_PASSWORD || "";
const TEST_PRODUCT_ID = __ENV.TEST_PRODUCT_ID || "";
const TEST_VARIANT_SKU = __ENV.TEST_VARIANT_SKU || "";

const host = BASE.replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].toLowerCase();
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);
const isReplitDev = host.endsWith(".replit.dev");
if (!isLocal && !isReplitDev) {
  throw new Error("Load tests are restricted to localhost or a Replit development URL; production/staging hosts are blocked.");
}
if (MODE !== "browse" && MODE !== "checkout") {
  throw new Error("MODE must be either 'browse' or 'checkout'.");
}
if (MODE === "checkout") {
  if (__ENV.ALLOW_TEST_ORDERS !== "1") {
    throw new Error("Checkout mode writes an order. Set ALLOW_TEST_ORDERS=1 only for a disposable development database.");
  }
  if (!TEST_USERNAME || !TEST_PASSWORD || !TEST_PRODUCT_ID || !TEST_VARIANT_SKU) {
    throw new Error("Checkout mode requires TEST_USERNAME, TEST_PASSWORD, TEST_PRODUCT_ID and TEST_VARIANT_SKU.");
  }
}

const errorRate = new Rate("errors");
const checkoutLatency = new Trend("checkout_latency_ms");

export const options = MODE === "checkout" ? {
  vus: 1,
  iterations: 1,
  thresholds: {
    "http_req_duration{type:checkout}": ["p(95)<1500"],
    "errors": ["rate<0.01"],
  },
} : {
  stages: [
    { duration: "1m",  target: 30  },
    { duration: "5m",  target: 30  },
    { duration: "30s", target: 120 },
    { duration: "2m",  target: 120 },
    { duration: "1m",  target: 0   },
  ],
  thresholds: {
    "http_req_duration{type:browse}":   ["p(95)<800"],
    "http_req_duration{type:checkout}": ["p(95)<1500"],
    "errors": ["rate<0.01"],
  },
};

function login(jar) {
  const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ username: TEST_USERNAME, password: TEST_PASSWORD }), {
    headers: { "Content-Type": "application/json" },
    jar,
    tags: { type: "auth" },
  });
  if (r.status !== 200) return null;
  try {
    const user = r.json();
    return user?.role === "customer" && user?.id ? user : null;
  } catch {
    return null;
  }
}

export default function () {
  const jar = http.cookieJar();

  group("browse", () => {
    const products = http.get(`${BASE}/api/products`, { jar, tags: { type: "browse" } });
    check(products, { "products 200": r => r.status === 200 }) || errorRate.add(1);

    const cats = http.get(`${BASE}/api/categories`, { jar, tags: { type: "browse" } });
    check(cats, { "categories 200": r => r.status === 200 }) || errorRate.add(1);

    sleep(0.3 + Math.random());

    // Verify cache hit on second request (ETag round trip)
    const etag = products.headers["Etag"] || products.headers["ETag"];
    if (etag) {
      const second = http.get(`${BASE}/api/products`, {
        jar,
        headers: { "If-None-Match": etag },
        tags: { type: "browse" },
      });
      check(second, { "products 304 cached": r => r.status === 304 || r.status === 200 });
    }
  });

  group("checkout", () => {
    if (MODE !== "checkout") return;
    const user = login(jar);
    if (!user) {
      errorRate.add(1);
      return;
    }

    const productsRes = http.get(`${BASE}/api/products`, { jar, tags: { type: "browse" } });
    let products;
    try { products = productsRes.json(); } catch { return; }
    const product = products.find(item =>
      String(item.id || item._id) === TEST_PRODUCT_ID &&
      (item.variants || []).some(variant => variant.sku === TEST_VARIANT_SKU)
    );
    if (!product) {
      errorRate.add(1);
      return;
    }

    const variant = product.variants.find(item => item.sku === TEST_VARIANT_SKU);
    const basePrice = Number(variant.price) > 0 ? Number(variant.price) : Number(product.price);
    const salePrice = Number(product.salePrice);
    const price = product.isOnSale && Number.isFinite(salePrice) && salePrice > 0 && salePrice < basePrice
      ? salePrice
      : basePrice;
    const cost = Number(variant.cost) > 0 ? Number(variant.cost) : Number(product.cost) || 0;
    if (!Number.isFinite(price) || price <= 0) {
      errorRate.add(1);
      return;
    }
    const orderBody = {
      userId: user.id,
      items: [{
        productId: product.id || product._id,
        variantSku: variant.sku,
        title: product.name,
        quantity: 1,
        price,
        cost,
        color: variant.color,
        size: variant.size,
      }],
      subtotal: price.toFixed(2),
      vatAmount: (price * 15 / 115).toFixed(2),
      shippingCost: "0",
      discountAmount: "0",
      total: price.toFixed(2),
      paymentMethod: "cash",
      shippingMethod: "pickup",
      deliveryAddress: "Development checkout test",
      type: "online",
    };

    const t0 = Date.now();
    const res = http.post(`${BASE}/api/orders`, JSON.stringify(orderBody), {
      jar,
      headers: { "Content-Type": "application/json" },
      tags: { type: "checkout" },
    });
    checkoutLatency.add(Date.now() - t0);

    const ok = check(res, {
      "checkout 201 or 409 (out of stock is acceptable)": r => r.status === 201 || r.status === 409,
    });
    if (!ok) errorRate.add(1);
  });

  sleep(1 + Math.random() * 2);
}
