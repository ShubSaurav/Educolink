import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  IoCheckmarkCircle,
  IoCheckmarkCircleOutline,
  IoCloseCircleOutline,
  IoLockClosedOutline,
  IoLockOpenOutline,
  IoShieldCheckmarkOutline,
  IoWalletOutline,
  IoFlaskOutline,
  IoCardOutline,
  IoSparkles,
  IoFlashOutline,
  IoHelpCircleOutline,
  IoSyncOutline,
  IoArrowForwardOutline,
  IoCheckmarkSharp,
  IoTimeOutline,
  IoInfiniteOutline
} from 'react-icons/io5';
import {
  SiRazorpay,
  SiGooglepay,
  SiVisa,
  SiMastercard
} from 'react-icons/si';
import { useAuth } from '../context/AuthContext';
import { getSubscriptionValidity } from '../utils/subscription';
import {
  createBillingOrder,
  getBillingPlans,
  syncBillingSubscription,
  verifyBillingPayment,
  devUpgradeBilling,
} from '../services/api';

const DEFAULT_PLANS = [
  {
    key: 'premium-monthly',
    tier: 'premium',
    label: 'Premium Monthly',
    description: 'Full monthly access to all AI tutors, smart workspaces, and study tools.',
    interval: 'month',
    currency: 'INR',
    amount: 199,
    durationDays: 30,
  },
  {
    key: 'premium-yearly',
    tier: 'premium',
    label: 'Premium Yearly',
    description: 'Annual VIP pass with full 365-day access at the best overall value.',
    interval: 'year',
    currency: 'INR',
    amount: 2999,
    durationDays: 365,
  },
];

const UNLOCKED_MODULES = [
  { name: 'Professor Alex (AI Tutor)', desc: '24/7 conversational voice & text tutoring' },
  { name: 'AI Study Architect', desc: 'Autonomous timetable & exam roadmap drafting' },
  { name: 'Smart Notes Scanner', desc: 'Handwritten OCR, formula cleanup & auto-summaries' },
  { name: 'Air Gesture Whiteboard', desc: 'Touchless hand-tracking collaborative canvas' },
  { name: 'Collaborative Study Rooms', desc: 'Virtual study sessions with peers' },
  { name: 'Visual Labs & Simulators', desc: 'Interactive concept visualizations' },
  { name: 'Productivity Suite', desc: 'Smart pomodoro, focus mode & habit metrics' },
  { name: 'Smart Workspace', desc: 'Unified scratchpad, code runner & reference manager' },
];

const COMPARISON_ROWS = [
  {
    feature: 'AI Tutor (Professor Alex)',
    detail: 'Interactive voice, Hinglish/English doubt solving',
    free: '5 queries / day',
    premium: 'Unlimited 24/7 Access',
  },
  {
    feature: 'Study Architect & Roadmap',
    detail: 'Exam-driven pacing & dynamic calendar allocation',
    free: 'Basic 7-day schedule',
    premium: 'Multi-Phase Adaptive Timetables',
  },
  {
    feature: 'Notes Scanner & OCR Hub',
    detail: 'Document upload, key takeaways & formula extraction',
    free: '3 scans / month',
    premium: 'Unlimited Scans & Cloud Storage',
  },
  {
    feature: 'Air Gesture Whiteboard',
    detail: 'Computer-vision hand tracking on virtual canvas',
    free: '10 min preview',
    premium: 'Uncapped 60 FPS Session Access',
  },
  {
    feature: 'Group Study Rooms',
    detail: 'Real-time collaborative audio & shared canvas',
    free: '15 min room limit',
    premium: 'Unlimited Peer Study Rooms',
  },
  {
    feature: 'AI Inference Queue',
    detail: 'Speed of model generation and voice streaming',
    free: 'Standard queue',
    premium: 'VIP High-Speed Priority Slots',
  },
];

const FAQS = [
  {
    question: 'How does live Razorpay payment work?',
    answer: 'Clicking "Pay with Razorpay" opens the secure Razorpay Checkout popup. You can complete the transaction using UPI (GPay, PhonePe, Paytm), Credit/Debit cards, or NetBanking. Once authorized, your account upgrades instantly.',
  },
  {
    question: 'What is the "Instant Test Upgrade" button?',
    answer: 'For development, review, and demo testing, the Instant Test Upgrade button allows you to instantly grant active premium status to your account without needing an actual payment card or deducting real funds.',
  },
  {
    question: 'Can I cancel or switch between plans?',
    answer: 'Yes. Monthly plans run for 30 days and Yearly plans run for 365 days. You can upgrade, renew, or switch anytime without losing your active saved notes, study roadmaps, or tutor history.',
  },
  {
    question: 'Is my transaction secure?',
    answer: 'All payments are powered by Razorpay using bank-grade 256-bit SSL encryption. EducoLink does not store your card details, UPI pins, or sensitive financial information.',
  },
];

export default function PremiumAccess({ lockedPath = '' }) {
  const { token, user, updateUser, refreshUser } = useAuth();
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [razorpayKeyId, setRazorpayKeyId] = useState('');
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [message, setMessage] = useState('');

  const sortedPlans = useMemo(() => {
    const list = plans && plans.length > 0 ? plans : DEFAULT_PLANS;
    return [...list].sort((a, b) => Number(a.amount || 0) - Number(b.amount || 0));
  }, [plans]);

  const loadRazorpayScript = () =>
    new Promise((resolve, reject) => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
        return;
      }

      const existing = document.querySelector('script[data-razorpay-checkout="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.Razorpay), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay checkout.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.dataset.razorpayCheckout = 'true';
      script.onload = () => resolve(window.Razorpay);
      script.onerror = () => reject(new Error('Failed to load Razorpay checkout.'));
      document.body.appendChild(script);
    });

  useEffect(() => {
    let active = true;

    getBillingPlans()
      .then((data) => {
        if (active && Array.isArray(data?.plans) && data.plans.length > 0) {
          setPlans(data.plans);
          if (data?.keyId) setRazorpayKeyId(data.keyId);
        }
      })
      .catch((error) => {
        console.warn('Using default billing plans:', error.message);
      })
      .finally(() => {
        if (active) setLoadingPlans(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshAccessState = async () => {
    if (!token) {
      setMessage('Please log in before syncing subscription status.');
      return;
    }

    setActionLoading('sync');
    setMessage('');
    try {
      const data = await syncBillingSubscription(token);
      if (data?.user) {
        updateUser(data.user);
      } else {
        await refreshUser();
      }
      setMessage('Access status refreshed successfully.');
    } catch (error) {
      setMessage(error.message || 'Unable to refresh subscription right now.');
    } finally {
      setActionLoading('');
    }
  };

  const handleDevUpgrade = async (planKey = 'premium-monthly') => {
    if (!token) {
      setMessage('Please log in first to activate test access.');
      return;
    }
    setActionLoading(`test-${planKey}`);
    setMessage('');
    try {
      const data = await devUpgradeBilling(token, planKey);
      if (data?.user) {
        updateUser(data.user);
        setMessage(`Sandbox Upgrade Succeeded: ${data.subscription?.planLabel || 'Premium'} is now active.`);
      } else {
        await refreshUser();
        setMessage('Test upgrade succeeded. Account updated.');
      }
    } catch (err) {
      setMessage(err.message || 'Test upgrade failed.');
    } finally {
      setActionLoading('');
    }
  };

  const startCheckout = async (planKey) => {
    if (!token) {
      setMessage('Please log in before starting a subscription.');
      return;
    }

    setActionLoading(planKey);
    setMessage('');

    try {
      const RazorpayConstructor = await loadRazorpayScript();
      const data = await createBillingOrder(token, planKey);
      const order = data?.order;
      const plan = data?.plan;

      if (!RazorpayConstructor || !order?.id || !plan?.key) {
        throw new Error('Razorpay order creation could not complete.');
      }

      const checkout = new RazorpayConstructor({
        key: data?.keyId || razorpayKeyId || 'rzp_live_Se1w46eeu5AGz3',
        amount: order.amount,
        currency: order.currency,
        name: 'EducoLink Premium',
        description: `${plan.label} Subscription`,
        order_id: order.id,
        prefill: data?.prefill || {
          name: user?.name || '',
          email: user?.email || '',
        },
        notes: {
          planKey: plan.key,
          learnerId: user?.id || '',
        },
        theme: {
          color: '#0284c7',
        },
        modal: {
          ondismiss: () => {
            setActionLoading('');
          },
        },
        handler: async (response) => {
          try {
            const verified = await verifyBillingPayment(token, {
              planKey: plan.key,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });

            if (verified?.user) {
              updateUser(verified.user);
            } else {
              await refreshUser();
            }

            setMessage('Payment verified successfully! EducoLink Premium is now active.');
          } catch (error) {
            setMessage(error.message || 'Payment received, but server verification is pending.');
          } finally {
            setActionLoading('');
          }
        },
      });

      checkout.on('payment.failed', function (response) {
        console.error('Razorpay payment failed:', response.error);
        setMessage(response.error.description || 'Payment was cancelled or failed.');
        setActionLoading('');
      });

      checkout.open();
    } catch (error) {
      setMessage(error.message || 'Unable to initiate Razorpay checkout right now.');
      setActionLoading('');
    }
  };

  const subInfo = getSubscriptionValidity(user);
  const isPremiumActive = subInfo.isPremium;

  return (
    <div className="premium-container">
      {/* 1. HERO HEADER */}
      <motion.div
        className="premium-hero-card"
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="premium-hero-inner">
          <div className="premium-badge-eyebrow">
            <IoSparkles />
            <span>EducoLink All-Access Pass</span>
          </div>

          <h1 className="premium-hero-title">
            Unlock the Full Power of <span>EducoLink Premium</span>
          </h1>

          <p className="premium-hero-subtitle">
            Accelerate your academic mastery with uncapped 1-on-1 AI tutoring, autonomous exam roadmap generation, touchless whiteboard collaboration, and high-speed priority servers.
          </p>

          <div className="premium-hero-pills">
            <span className="premium-pill-item razorpay-pill">
              <span className="premium-pill-icon"><SiRazorpay /></span>
              <span>Powered by Razorpay</span>
            </span>
            <span className="premium-pill-item">
              <span className="premium-pill-icon"><IoShieldCheckmarkOutline /></span>
              <span>256-Bit SSL Bank Grade Security</span>
            </span>
            <span className="premium-pill-item">
              <span className="premium-pill-icon"><IoFlashOutline /></span>
              <span>Instant Automatic Activation</span>
            </span>
            <span className="premium-pill-item">
              <span className="premium-pill-icon"><IoWalletOutline /></span>
              <span>Zero Setup Fees</span>
            </span>
          </div>
        </div>
      </motion.div>

      {/* FEEDBACK BANNER */}
      {message && (
        <div className="premium-feedback-alert">
          <IoShieldCheckmarkOutline style={{ fontSize: '1.25rem' }} />
          <span>{message}</span>
        </div>
      )}

      {/* 2. CURRENT MEMBERSHIP STATUS BAR */}
      <div className="premium-status-bar">
        <div className="status-bar-info">
          <div className={`status-avatar-indicator ${isPremiumActive ? 'active' : 'inactive'}`}>
            {isPremiumActive ? <IoLockOpenOutline /> : <IoLockClosedOutline />}
          </div>
          <div className="status-details">
            <span className="status-details-title">Account Access Tier</span>
            <div className="status-details-main">
              <span>{isPremiumActive ? subInfo.label : 'Standard Learner (Free Tier)'}</span>
              <span className={`status-live-tag ${isPremiumActive ? 'active' : 'free'}`}>
                {isPremiumActive && <span className="pulse-dot"></span>}
                {isPremiumActive ? 'Active' : 'Free Plan'}
              </span>
              {isPremiumActive && (
                <span className="status-validity-countdown-badge">
                  <IoTimeOutline />
                  <span>{subInfo.validityText} remaining</span>
                </span>
              )}
            </div>
            {isPremiumActive && subInfo.validUntilFormatted && (
              <small style={{ color: '#64748b', fontSize: '0.82rem', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span>Valid until <strong>{subInfo.validUntilFormatted}</strong></span>
                <span>• Full uninterrupted access</span>
              </small>
            )}
            {lockedPath && !isPremiumActive && (
              <small style={{ color: '#b91c1c', fontSize: '0.8rem', marginTop: '0.15rem' }}>
                Module access required for: <strong>{lockedPath}</strong>
              </small>
            )}
          </div>
        </div>

        <div className="status-bar-actions">
          {token && (
            <button
              type="button"
              className="btn-status-sync"
              onClick={refreshAccessState}
              disabled={actionLoading === 'sync'}
              title="Sync subscription state with server"
            >
              <IoSyncOutline className={actionLoading === 'sync' ? 'animate-spin' : ''} />
              <span>{actionLoading === 'sync' ? 'Syncing...' : 'Sync Status'}</span>
            </button>
          )}
          {isPremiumActive && (
            <Link to="/educoassist" className="btn-pay-razorpay" style={{ padding: '0.65rem 1.15rem', fontSize: '0.85rem', width: 'auto' }}>
              <span>Open AI Tutor</span>
              <IoArrowForwardOutline />
            </Link>
          )}
        </div>
      </div>

      {/* 3. PRICING CARDS SECTION */}
      <section className="premium-plans-section">
        <div className="plans-section-header">
          <h2 className="plans-section-title">Transparent & Flexible Investment</h2>
          <p className="plans-section-desc">
            Choose the subscription frequency that best matches your academic schedule. All plans include live Razorpay checkout as well as 1-click test activation.
          </p>
        </div>

        <div className="premium-cards-grid">
          {sortedPlans.map((plan, idx) => {
            const isYearly = plan.interval === 'year' || plan.key === 'premium-yearly';
            return (
              <motion.div
                key={plan.key}
                className={`plan-card ${isYearly ? 'recommended-card' : ''}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.1 }}
              >
                {isYearly && <div className="plan-card-ribbon">Recommended • VIP Pass</div>}

                <div>
                  <div className="plan-card-header">
                    <div className="plan-title-row">
                      <h3 className="plan-title">{plan.label}</h3>
                    </div>
                    <p className="plan-desc">{plan.description}</p>
                  </div>

                  <div className="plan-price-wrapper">
                    <span className="plan-currency">{plan.currency === 'INR' ? '₹' : plan.currency}</span>
                    <span className="plan-amount">{plan.amount}</span>
                    <span className="plan-duration">/ {plan.interval}</span>
                  </div>

                  <div className="plan-features-list">
                    <div className="plan-feature-row">
                      <IoCheckmarkCircle className="plan-feature-icon" />
                      <span className="plan-feature-text">
                        <strong>Unlimited Professor Alex:</strong> 24/7 conversational AI academic tutoring
                      </span>
                    </div>

                    <div className="plan-feature-row">
                      <IoCheckmarkCircle className="plan-feature-icon" />
                      <span className="plan-feature-text">
                        <strong>AI Study Architect:</strong> Dynamic syllabus roadmaps & timetable planner
                      </span>
                    </div>

                    <div className="plan-feature-row">
                      <IoCheckmarkCircle className="plan-feature-icon" />
                      <span className="plan-feature-text">
                        <strong>Smart Notes Scanner:</strong> Unlimited handwritten OCR & executive summaries
                      </span>
                    </div>

                    <div className="plan-feature-row">
                      <IoCheckmarkCircle className="plan-feature-icon" />
                      <span className="plan-feature-text">
                        <strong>Air Gesture Whiteboard:</strong> Real-time touchless canvas collaboration
                      </span>
                    </div>

                    <div className="plan-feature-row">
                      <IoCheckmarkCircle className="plan-feature-icon" />
                      <span className="plan-feature-text">
                        <strong>Collaborative Study Rooms:</strong> Peer audio sync & distraction-free zones
                      </span>
                    </div>

                    {isYearly && (
                      <div className="plan-feature-row">
                        <IoCheckmarkCircle className="plan-feature-icon" />
                        <span className="plan-feature-text">
                          <strong>VIP Infrastructure:</strong> Priority dedicated GPU inference speed
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="plan-actions-box">
                  {/* Live Payment Button */}
                  <button
                    type="button"
                    className="btn-pay-razorpay"
                    onClick={() => startCheckout(plan.key)}
                    disabled={Boolean(actionLoading)}
                  >
                    <SiRazorpay style={{ fontSize: '1.25rem' }} />
                    <span>
                      {actionLoading === plan.key
                        ? 'Opening Razorpay...'
                        : `Pay ₹${plan.amount} with Razorpay`}
                    </span>
                  </button>

                  {/* Dev / Test Bypass Button */}
                  <button
                    type="button"
                    className="btn-test-bypass"
                    onClick={() => handleDevUpgrade(plan.key)}
                    disabled={Boolean(actionLoading)}
                    title="1-Click sandbox testing mode to test premium features without a credit card"
                  >
                    <IoFlaskOutline style={{ fontSize: '1.1rem' }} />
                    <span>
                      {actionLoading === `test-${plan.key}`
                        ? 'Activating Sandbox...'
                        : `Instant Test Upgrade (${plan.label})`}
                    </span>
                  </button>

                  <div className="plan-footer-note">
                    Powered by Razorpay • UPI, Cards, NetBanking, Wallets
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 4. POWERED BY RAZORPAY TRUST & SECURITY SECTION */}
      <section className="razorpay-trust-section">
        <div className="razorpay-trust-header">
          <div className="razorpay-brand-lockup">
            <div className="razorpay-logo-badge">
              <SiRazorpay />
            </div>
            <div className="razorpay-brand-text">
              <span className="razorpay-brand-name">Powered by Razorpay</span>
              <span className="razorpay-brand-subtitle">
                Official Payment Gateway Partner • India&apos;s most trusted checkout platform
              </span>
            </div>
          </div>

          <div className="razorpay-trust-methods">
            <div className="payment-method-badge">
              <SiGooglepay style={{ color: '#4285F4', fontSize: '1.2rem' }} />
              <span>UPI & GPay</span>
            </div>
            <div className="payment-method-badge">
              <SiVisa style={{ color: '#1A1F71', fontSize: '1.2rem' }} />
              <span>Visa</span>
            </div>
            <div className="payment-method-badge">
              <SiMastercard style={{ color: '#EB001B', fontSize: '1.2rem' }} />
              <span>MasterCard</span>
            </div>
            <div className="payment-method-badge">
              <IoCardOutline style={{ color: '#0284c7', fontSize: '1.1rem' }} />
              <span>RuPay & Cards</span>
            </div>
            <div className="payment-method-badge">
              <IoWalletOutline style={{ color: '#059669', fontSize: '1.1rem' }} />
              <span>NetBanking (50+ Banks)</span>
            </div>
          </div>
        </div>

        <div className="razorpay-guarantees-grid">
          <div className="guarantee-card">
            <div className="guarantee-icon-box">
              <IoShieldCheckmarkOutline />
            </div>
            <div>
              <h4 className="guarantee-title">PCI-DSS Level 1 Security</h4>
              <p className="guarantee-desc">
                Bank-level payment processing compliant with the highest global security standards.
              </p>
            </div>
          </div>

          <div className="guarantee-card">
            <div className="guarantee-icon-box">
              <IoFlashOutline />
            </div>
            <div>
              <h4 className="guarantee-title">Real-Time Webhook Verification</h4>
              <p className="guarantee-desc">
                Instant HMAC signature checks ensure your premium capabilities unlock the second your payment clears.
              </p>
            </div>
          </div>

          <div className="guarantee-card">
            <div className="guarantee-icon-box">
              <IoFlaskOutline />
            </div>
            <div>
              <h4 className="guarantee-title">Built-In Testing Sandbox</h4>
              <p className="guarantee-desc">
                Full developer test bypass enabled so educators and reviewers can preview premium features friction-free.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. ALL UNLOCKED MODULES SHOWCASE */}
      <section className="premium-unlocked-modules">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem' }}>
              Everything Included in Premium
            </h3>
            <p style={{ fontSize: '0.86rem', color: '#64748b', margin: 0 }}>
              One single subscription unlocks all advanced workspaces, AI tools, and real-time collaboration suites.
            </p>
          </div>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#2563eb', background: '#eff6ff', padding: '0.35rem 0.75rem', borderRadius: '8px' }}>
            8 Core Modules Included
          </span>
        </div>

        <div className="unlocked-modules-grid">
          {UNLOCKED_MODULES.map((mod) => (
            <div key={mod.name} className="unlocked-module-card">
              <IoCheckmarkSharp className="unlocked-module-icon" />
              <div>
                <div>{mod.name}</div>
                <small style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>{mod.desc}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. COMPARISON MATRIX (FREE VS PREMIUM) */}
      <section className="premium-comparison-section">
        <div className="plans-section-header">
          <h2 className="plans-section-title">Free vs. Premium Comparison</h2>
          <p className="plans-section-desc">
            See the exact differences in quota, AI response capabilities, and multi-user collaboration tools.
          </p>
        </div>

        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th className="col-feature">Learning Capability</th>
                <th className="col-free">Free Learner Tier</th>
                <th className="col-premium">EducoLink Premium Pass</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="col-feature">
                    <div className="feature-title-cell">
                      <span>{row.feature}</span>
                      <small>{row.detail}</small>
                    </div>
                  </td>
                  <td className="col-free">
                    <span className="badge-limited">
                      <IoTimeOutline />
                      {row.free}
                    </span>
                  </td>
                  <td className="col-premium">
                    <span className="badge-included">
                      <IoCheckmarkCircle />
                      {row.premium}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. FAQ ACCORDION SECTION */}
      <section className="premium-faq-section">
        <div className="plans-section-header">
          <h2 className="plans-section-title">Frequently Asked Questions</h2>
          <p className="plans-section-desc">
            Answers to common questions regarding Razorpay billing, test modes, and subscription access.
          </p>
        </div>

        <div className="faq-grid">
          {FAQS.map((faq) => (
            <div key={faq.question} className="faq-card">
              <h4 className="faq-question">
                <IoHelpCircleOutline className="faq-icon" />
                <span>{faq.question}</span>
              </h4>
              <p className="faq-answer">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
