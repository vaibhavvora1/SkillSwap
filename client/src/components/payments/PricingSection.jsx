import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle, Clock } from '@phosphor-icons/react';
import { apiRequest, newIdempotencyKey } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import './payments.css';

let checkoutScript;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function pollPaymentStatus(internalOrderId, setMessage, hours) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await wait(2000);
    const result = await apiRequest(`/payments/${internalOrderId}/status`).catch(() => null);
    const status = result?.data?.payment?.status;
    if (status === 'PAID') {
      setMessage({ type: 'success', text: `${hours} hour${hours > 1 ? 's' : ''} added to your SkillSwap wallet.` });
      window.dispatchEvent(new Event('skillswap:credits-updated'));
      return;
    }
    if (status === 'FAILED' || status === 'REFUNDED') {
      setMessage({ type: 'error', text: `Payment status: ${status.toLowerCase()}. Contact support if this does not match your Razorpay receipt.` });
      return;
    }
  }
  setMessage({ type: 'pending', text: `Payment for order ${internalOrderId} is still pending. Your balance will update after confirmation.` });
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Razorpay Checkout could not be loaded. Check your connection and retry.'));
    document.head.appendChild(script);
  }).catch((error) => {
    checkoutScript = null;
    throw error;
  });
  return checkoutScript;
}

export default function PricingSection({ compact = false }) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const [packages, setPackages] = useState([]);
  const idempotencyKey = useRef(null);

  useEffect(() => {
    let active = true;
    apiRequest('/payments/packages')
      .then((result) => { if (active) setPackages(result?.data?.packages || []); })
      .catch(() => { if (active) setMessage({ type: 'error', text: 'Pricing is temporarily unavailable. Please refresh to try again.' }); });
    return () => { active = false; };
  }, []);

  const startCheckout = async (item) => {
    if (authStatus !== 'authenticated' || !user) {
      navigate('/login');
      return;
    }
    if (busy) return;
    setBusy(item.id);
    setMessage(null);
    try {
      idempotencyKey.current ??= newIdempotencyKey();
      const result = await apiRequest('/payments/create-order', {
        method: 'POST',
        body: { packageId: item.id },
        headers: { 'Idempotency-Key': idempotencyKey.current },
      });
      const { checkout, payment } = result.data;
      await loadCheckout();
      let callbackStarted = false;
      const instance = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        order_id: checkout.orderId,
        prefill: { name: user.name || '', email: user.email || '' },
        theme: { color: '#b96c59' },
        handler: async (response) => {
          callbackStarted = true;
          setMessage({ type: 'pending', text: 'Payment received by Checkout. Verifying it with SkillSwap…' });
          try {
            const verified = await apiRequest('/payments/verify', { method: 'POST', body: response });
            if (verified.data.payment.status === 'PAID') {
              setMessage({ type: 'success', text: `${item.hours} hour${item.hours > 1 ? 's' : ''} added to your SkillSwap wallet.` });
              window.dispatchEvent(new Event('skillswap:credits-updated'));
            } else if (verified.data.payment.status === 'FAILED') {
              setMessage({ type: 'error', text: 'Razorpay confirmed that this payment failed.' });
            } else {
              setMessage({ type: 'pending', text: 'Your payment is awaiting capture confirmation. Credits will appear after confirmation.' });
              await pollPaymentStatus(payment.internalOrderId, setMessage, item.hours);
            }
          } catch {
            setMessage({ type: 'pending', text: `We could not confirm the payment yet. Checking order ${payment.internalOrderId}…` });
            await pollPaymentStatus(payment.internalOrderId, setMessage, item.hours);
          } finally {
            setBusy('');
          }
        },
        modal: {
          ondismiss: () => {
            if (!callbackStarted) {
              setMessage({ type: 'neutral', text: 'Checkout closed. If you completed payment, your wallet updates after server confirmation.' });
              setBusy('');
            }
          },
        },
      });
      instance.on('payment.failed', () => {
        setMessage({ type: 'error', text: 'Razorpay reported that this payment failed. You can retry when ready.' });
        setBusy('');
      });
      instance.open();
      idempotencyKey.current = null;
    } catch (error) {
      if (error?.status !== 0 && error?.code !== 'ORDER_PROCESSING') idempotencyKey.current = null;
      setMessage({ type: 'error', text: error?.message || 'Could not start checkout. Please try again.' });
      setBusy('');
    }
  };

  const freeAction = () => navigate(user ? '/explore' : '/signup');

  return (
    <div className={`ss-pricing ${compact ? 'ss-pricing--compact' : ''}`}>
      <article className="ss-price-card">
        <p className="ss-price-label">FREE</p>
        <p className="ss-price"><span>₹</span>0</p>
        <p className="ss-price-detail"><Clock size={16} />3 Hours Free</p>
        <p className="ss-price-note">Start learning after verifying your email.</p>
        <button type="button" className="ss-price-button ss-price-button--quiet" onClick={freeAction}>
          Get Started <ArrowRight size={16} />
        </button>
      </article>
      {packages.map((item) => (
        <article className={`ss-price-card ${item.id === 'popular' ? 'ss-price-card--featured' : ''}`} key={item.id}>
          {item.id === 'popular' && <span className="ss-price-badge"><CheckCircle size={14} /> Most popular</span>}
          <p className="ss-price-label">{item.name.toUpperCase()}</p>
          <p className="ss-price"><span>₹</span>{(item.amount / 100).toLocaleString('en-IN')}</p>
          <p className="ss-price-detail"><Clock size={16} />{item.hours} Hour{item.hours > 1 ? 's' : ''}</p>
          <p className="ss-price-note">
            {item.hours > 1 ? `Save ₹${item.savings} · ₹${item.effectivePricePerHour.toFixed(2)} per hour` : `₹${item.effectivePricePerHour.toFixed(2)} per hour · Pay as you go`}
          </p>
          <button
            type="button"
            className={`ss-price-button ${item.featured ? 'ss-price-button--featured' : ''}`}
            onClick={() => startCheckout(item)}
            disabled={Boolean(busy) || authStatus === 'loading'}
            aria-busy={busy === item.id}
          >
            {busy === item.id ? 'Preparing checkout…' : `Buy ${item.hours} Hour${item.hours > 1 ? 's' : ''}`}
            {!busy && <ArrowRight size={16} />}
          </button>
        </article>
      ))}
      {message && <p className={`ss-payment-message ss-payment-message--${message.type}`} role="status">{message.text}</p>}
    </div>
  );
}

export function PricingSectionBlock({ compact = false }) {
  return (
    <section id="pricing" className="ss-pricing-section">
      <div className="ss-pricing-heading">
        <p className="home-overline">Flexible learning time</p>
        <h2 className="home-display">Keep your next skill in reach.</h2>
        <p className="home-lead">Every credit minute is a minute of learning time. Choose a package that fits your plans.</p>
      </div>
      <PricingSection compact={compact} />
    </section>
  );
}
