import { useState } from 'react';
import { ArrowRight, Lock, Mail, Phone, Store, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { API_BASE_URL } from '../lib/api';
import {
  demoLoginOwner,
  exchangeOwnerSupabaseToken,
  signInOwnerWithPassword,
  signUpOwnerWithPassword,
} from '../lib/supabase';
import { requestOwnerEmailOtp, signInOwnerWithGoogle, verifyOwnerEmailOtp } from '../lib/supabaseAuth';
import type { CurrencyCode, Shop } from '../types/database';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.22 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.03A7.22 7.22 0 0 1 4.64 12c0-.7.13-1.39.38-2.03V6.83H1.01A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.01 5.17l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.78 1.01 6.83l4.01 3.14C6 7.02 8.75 4.83 12 4.83Z"
      />
    </svg>
  );
}

interface AuthGateProps {
  onEnterPreview: () => void;
  onAuthenticated: (userId: string) => void;
  needsShopOnboarding?: boolean;
  onCreateShop?: (
    payload: Pick<
      Shop,
      'name' | 'category' | 'address_line' | 'neighbourhood' | 'city' | 'postal_code' | 'phone' | 'currency'
    >
  ) => Promise<void>;
  onSignOut?: () => void;
}

export function AuthGate({
  onAuthenticated,
  needsShopOnboarding = false,
  onCreateShop,
  onSignOut,
}: AuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'email_otp' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [fullName, setFullName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Onboarding shop state
  const [shopName, setShopName] = useState('');
  const [category, setCategory] = useState('Groceries & Produce');
  const [addressLine, setAddressLine] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  const handleGoogleContinue = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await signInOwnerWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setSubmitting(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (!email.trim()) {
      setErrorMsg('Please enter your owner email address.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await requestOwnerEmailOtp(email);
      setEmailOtpSent(true);
      setInfoMsg(`Verification email sent to ${email.trim()}. Enter the 6-digit code or open the email link.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const accessToken = await verifyOwnerEmailOtp(email, emailOtp);
      const profile = await exchangeOwnerSupabaseToken(accessToken);
      onAuthenticated(profile.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const profile = await signInOwnerWithPassword(email, password);
        onAuthenticated(profile.id);
      } else {
        const profile = await signUpOwnerWithPassword({
          name: fullName.trim() || email.split('@')[0],
          email: email.trim(),
          phone: ownerPhone.trim(),
          password,
        });
        onAuthenticated(profile.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (persona: 'shop_ananya' | 'shop_kabir') => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const profile = await demoLoginOwner(persona);
      onAuthenticated(profile.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateShop) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onCreateShop({
        name: shopName.trim(),
        category: category.trim(),
        address_line: addressLine.trim(),
        neighbourhood: neighbourhood.trim(),
        city: city.trim(),
        postal_code: postalCode.trim(),
        phone: phone.trim() || null,
        currency,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create storefront.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-[#E4E6EF] bg-white overflow-hidden">
        {/* Left Brand & Editorial Column */}
        <div className="lg:col-span-5 bg-[#2E1065] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 32 32" className="h-5 w-5 text-white" fill="none">
                  <path
                    d="M18.25 5.5L8.5 18.25H15.5L13.75 26.5L23.5 13.75H16.5L18.25 5.5Z"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
                ZapLocal <span className="font-normal text-violet-200">Owner</span>
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Your Neighbourhood, Just a Tap Away.
              </h1>
              <p className="text-sm leading-relaxed text-violet-100/85">
                Dedicated operations portal for local shop owners. Every change to products, prices, stock, and order statuses syncs directly to the live ZapLocal Customer Storefront.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-white/15">
              <img
                src="/src/assets/images/store_hero_cover_1796551913578.jpg"
                alt="Neighbourhood storefront counter"
                referrerPolicy="no-referrer"
                className="h-40 w-full object-cover"
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-violet-200/90">
              <span>Shared Supabase PostgreSQL</span>
              <span aria-hidden="true">·</span>
              <span>Live Storefront Sync</span>
              <span aria-hidden="true">·</span>
              <span>Owner-Only Access</span>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          {needsShopOnboarding ? (
            <form onSubmit={handleOnboardingSubmit} className="space-y-5">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Register Your Storefront
                  </h2>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Sign out
                    </button>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Set up your shop profile once. Customers on zaplocal.vercel.app will see your store immediately.
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="onboard-shop-name">Store Name</Label>
                  <Input
                    id="onboard-shop-name"
                    required
                    placeholder="e.g. Oak & Basket Market"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-category">Primary Category</Label>
                  <Input
                    id="onboard-category"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-currency">Store Currency</Label>
                  <select
                    id="onboard-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="flex h-10 w-full rounded-lg border border-[#E4E6EF] bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="onboard-address">Street Address</Label>
                  <Input
                    id="onboard-address"
                    required
                    placeholder="142 12th Main Rd"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-neighbourhood">Neighbourhood</Label>
                  <Input
                    id="onboard-neighbourhood"
                    required
                    placeholder="Indiranagar"
                    value={neighbourhood}
                    onChange={(e) => setNeighbourhood(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-city">City</Label>
                  <Input
                    id="onboard-city"
                    required
                    placeholder="Bengaluru"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-postal">Postal / ZIP Code</Label>
                  <Input
                    id="onboard-postal"
                    required
                    placeholder="560038"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-phone">Store Phone</Label>
                  <Input
                    id="onboard-phone"
                    placeholder="+91 98450 11223"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                <Store className="h-4 w-4" />
                {submitting ? 'Creating Storefront...' : 'Launch Owner Dashboard'}
              </Button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <BrandLogo size="md" />
                <div className="inline-flex rounded-lg border border-[#E4E6EF] bg-[#F3F4F8] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('email_otp');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'email_otp' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Email Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'signup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {mode === 'signin'
                    ? 'Sign in to Owner Portal'
                    : mode === 'email_otp'
                    ? 'Email Verification Sign-In'
                    : 'Register your Shop Owner account'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Connected live to <span className="font-mono text-xs">{API_BASE_URL}</span> and shared Supabase PostgreSQL.
                </p>
              </div>

              {/* Continue with Google */}
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleContinue}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-[#E4E6EF] bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                <GoogleIcon />
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#E4E6EF] w-full" />
                <span className="bg-white px-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  or with email
                </span>
                <div className="border-t border-[#E4E6EF] w-full" />
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                  {infoMsg}
                </div>
              )}

              {mode === 'email_otp' ? (
                <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-email">Owner Email</Label>
                    <div className="flex flex-wrap gap-2">
                      <div className="relative flex-1 min-w-[200px]">
                        <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                        <Input
                          id="otp-email"
                          type="email"
                          required
                          className="pl-10"
                          placeholder="owner@yourshop.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={submitting || !email}
                        onClick={handleSendEmailOtp}
                      >
                        {emailOtpSent ? 'Resend Code' : 'Send Code'}
                      </Button>
                    </div>
                  </div>

                  {emailOtpSent && (
                    <div className="space-y-1.5">
                      <Label htmlFor="otp-code">6-Digit Verification Code</Label>
                      <Input
                        id="otp-code"
                        required
                        className="font-mono"
                        placeholder="Enter 6-digit code from your email"
                        value={emailOtp}
                        onChange={(e) => setEmailOtp(e.target.value)}
                      />
                      <Button type="submit" className="w-full mt-2" disabled={submitting}>
                        {submitting ? 'Verifying...' : 'Verify Email & Sign In'}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {mode === 'signup' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="auth-fullname">Owner Full Name</Label>
                        <div className="relative">
                          <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                          <Input
                            id="auth-fullname"
                            required
                            className="pl-10"
                            placeholder="Ananya Patel"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="auth-phone">Mobile Number</Label>
                        <div className="relative">
                          <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                          <Input
                            id="auth-phone"
                            required
                            className="pl-10"
                            placeholder="+91 98450 11223"
                            value={ownerPhone}
                            onChange={(e) => setOwnerPhone(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="auth-email">Owner Email</Label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                      <Input
                        id="auth-email"
                        type="email"
                        required
                        className="pl-10"
                        placeholder="shop@zaplocal.demo"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="auth-password">Password</Label>
                    <div className="relative">
                      <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                      <Input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        className="pl-10"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting
                      ? 'Authenticating...'
                      : mode === 'signin'
                      ? 'Sign In to Owner Portal'
                      : 'Create Owner Account'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              )}

              {/* Quick Demo Owner Sign-In */}
              <div className="pt-3 border-t border-[#E4E6EF] space-y-2">
                <p className="text-xs font-semibold text-violet-900">Quick Sign In (Shared Storefronts)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin('shop_ananya')}
                    className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-violet-50/50 px-3.5 py-2.5 text-left hover:border-violet-400 hover:bg-violet-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Store className="h-4 w-4 text-violet-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">Ananya Patel</p>
                      <p className="text-[11px] text-slate-500 truncate">GreenLeaf Fresh Mart</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin('shop_kabir')}
                    className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-violet-50/50 px-3.5 py-2.5 text-left hover:border-violet-400 hover:bg-violet-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Store className="h-4 w-4 text-violet-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">Kabir Mehta</p>
                      <p className="text-[11px] text-slate-500 truncate">Artisan Crust &amp; Dairy</p>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
