"use client";

import { useState, useEffect } from "react";
import { loadTossPayments } from "@tosspayments/tosspayments-sdk";
import { products } from "../lib/products";

const money = n => n.toLocaleString("ko-KR") + "원";

export default function Home() {
  const [cart, setCart] = useState([]);
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("vyne-cart") || "[]");
      if (Array.isArray(saved)) {
        setCart(saved.filter(item =>
          products.some(p => p.id === item.id) &&
          Number.isInteger(item.qty) &&
          item.qty > 0 && item.qty <= 20
        ));
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      localStorage.setItem("vyne-cart", JSON.stringify(cart));
    }
  }, [cart, ready]);

  const total = cart.reduce((sum, item) => {
    const p = products.find(p => p.id === item.id);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);

  function add(id) {
    setCart(old => {
      const found = old.find(item => item.id === id);
      if (!found) return [...old, { id, qty: 1 }];
      return old.map(item => item.id === id
        ? { ...item, qty: Math.min(item.qty + 1, 20) }
        : item);
    });
    setMessage("장바구니에 담았습니다.");
    setTimeout(() => setMessage(""), 1800);
  }

  function change(id, amount) {
    setCart(old => old
      .map(item => item.id === id
        ? { ...item, qty: Math.min(20, item.qty + amount) }
        : item)
      .filter(item => item.qty > 0));
  }

  async function pay(event) {
    event.preventDefault();
    if (busy || !cart.length) return;

    const form = new FormData(event.currentTarget);
    setBusy(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart,
          name: form.get("name"),
          phone: form.get("phone"),
          address: form.get("address")
        })
      });

      const order = await response.json();
      if (!response.ok) throw new Error(order.error);

      const toss = await loadTossPayments(
        process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY
      );

      const payment = toss.payment({
        customerKey: crypto.randomUUID()
      });

      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: order.amount },
        orderId: order.id,
        orderName: order.orderName,
        successUrl: window.location.origin + "/success",
        failUrl: window.location.origin + "/?payment=failed"
      });
    } catch (error) {
      alert(error.message || "결제를 진행하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  const visible = products.filter(p =>
    p.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <header>
        <a className="logo" href="/">VYNE</a>
        <button onClick={() => setPanel("cart")}>
          장바구니 ({cart.reduce((n, i) => n + i.qty, 0)})
        </button>
      </header>

      <section className="hero">
        <p>VYNE COLLECTION</p>
        <h1>VYNE</h1>
        <p>Modern Fashion Collection</p>
        <a className="lightButton" href="#shop">쇼핑하기</a>
      </section>

      <main id="shop">
        <h2>NEW ARRIVALS</h2>

        <input
          placeholder="상품 검색"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />

        <div className="grid">
          {visible.map(p => (
            <article className="card" key={p.id}>
              <img src={p.image} alt={p.name} />
              <div className="cardBody">
                <h3>{p.name}</h3>
                <p>{money(p.price)}</p>
                <button onClick={() => add(p.id)}>
                  장바구니 담기
                </button>
              </div>
            </article>
          ))}
        </div>

        {!visible.length && <p>검색 결과가 없습니다.</p>}
      </main>

      {message && <div className="toast">{message}</div>}

      {panel && (
        <div className="overlay">
          <section className="panel">
            <button className="close" onClick={() => setPanel("")}>
              닫기
            </button>

            {panel === "cart" ? (
              <>
                <h2>장바구니</h2>

                {cart.map(item => {
                  const p = products.find(p => p.id === item.id);
                  return (
                    <div className="row" key={item.id}>
                      <div>
                        <strong>{p.name}</strong>
                        <p>{money(p.price * item.qty)}</p>
                      </div>
                      <div>
                        <button onClick={() => change(item.id, -1)}>−</button>
                        <span> {item.qty} </span>
                        <button onClick={() => change(item.id, 1)}>+</button>
                      </div>
                    </div>
                  );
                })}

                {!cart.length && <p>장바구니가 비어 있습니다.</p>}
                <h3>합계 {money(total)}</h3>

                <button disabled={!cart.length}
                  onClick={() => setPanel("checkout")}>
                  주문서 작성
                </button>
              </>
            ) : (
              <>
                <h2>주문서</h2>
                <form onSubmit={pay}>
                  <label>받는 분
                    <input name="name" required maxLength={50} />
                  </label>
                  <label>전화번호
                    <input name="phone" type="tel" required maxLength={20} />
                  </label>
                  <label>배송지
                    <input name="address" required maxLength={300} />
                  </label>
                  <p>주문 금액 {money(total)}</p>
                  <button disabled={busy}>
                    {busy ? "결제 준비 중" : "토스페이먼츠 결제하기"}
                  </button>
                  <button type="button" className="secondary"
                    onClick={() => setPanel("cart")}>
                    장바구니로 돌아가기
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      <footer>© VYNE · Fashion Store</footer>
    </>
  );
}
