import { useState } from 'react';
import { Field } from '../components/Field';
import { PIXEL } from '../data';

export function CheckoutPage() {
  const [gift, setGift] = useState(false);

  return (
    <div className="checkout">
      <h1>Checkout</h1>
      <form className="form">
        <section className="panel">
          <h2>Contact</h2>
          <Field label="Name" />
          <Field label="Email" type="email" hint="We send the receipt here." />
        </section>
        <section className="panel">
          <h2>Delivery</h2>
          <Field label="Address" />
          <Field label="City" />
          <div className="choice">
            <input type="checkbox" checked={gift} onChange={() => setGift(!gift)} />
            <span>This is a gift</span>
          </div>
          {gift && <textarea className="note" placeholder="Message on the card" />}
        </section>
        <section className="panel">
          <h2>Payment</h2>
          <div className="logos">
            <img src={PIXEL} width="40" height="24" />
            <img src={PIXEL} width="40" height="24" />
          </div>
          <Field label="Card number" placeholder="0000 0000 0000 0000" />
        </section>
        <button type="button" className="button">
          Pay now
        </button>
      </form>
    </div>
  );
}
