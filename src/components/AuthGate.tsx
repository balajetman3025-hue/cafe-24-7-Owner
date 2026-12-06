import { useState } from 'react';
import { ArrowRight, Lock, Mail, Store, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CurrencyCode, Shop } from '../types/database';

interface AuthGateProps {
  onEnterPreview: () => void;
  onAuthenticated: () => void;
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
  onEnterPreview,
  onAuthenticated,
  needsShopOnboarding = false,
  onCreateShop,
  onSignOut,
}: AuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Onboarding shop state
  const [shopName, setShopName] = useState('');
  const [category, setCategory] = useState('Neighbourhood Grocery & Market');
  const [addressLine, setAddressLine] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabase) {
      setErrorMsg('Supabase environment variables are not configured yet. Use Preview Mode below to explore the portal.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthenticated();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              role: 'owner',
              full_name: fullName.trim() || email.split('@')[0],
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          onAuthenticated();
        } else {
          setInfoMsg('Account created. Check your inbox to confirm your email, then sign in.');
          setMode('signin');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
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
                Dedicated operations portal for local shop owners. Accept incoming customer orders in real time, manage shelf inventory, dispatch nearby ZapLocal drivers, and track weekly payouts.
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
              <span>Realtime Dispatch</span>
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
                  Set up your shop profile once. Customers and drivers will discover your store on the shared ZapLocal network.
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
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="onboard-address">Street Address</Label>
                  <Input
                    id="onboard-address"
                    required
                    placeholder="418 Valencia Street"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-neighbourhood">Neighbourhood</Label>
                  <Input
                    id="onboard-neighbourhood"
                    required
                    placeholder="Mission District"
                    value={neighbourhood}
                    onChange={(e) => setNeighbourhood(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-city">City</Label>
                  <Input
                    id="onboard-city"
                    required
                    placeholder="San Francisco"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-postal">Postal / ZIP Code</Label>
                  <Input
                    id="onboard-postal"
                    required
                    placeholder="94103"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onboard-phone">Store Phone</Label>
                  <Input
                    id="onboard-phone"
                    placeholder="+1 (415) 555-0192"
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
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <BrandLogo size="md" />
                <div className="inline-flex rounded-lg border border-[#E4E6EF] bg-[#F3F4F8] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg(null);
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
                  {mode === 'signin' ? 'Sign in to Owner Portal' : 'Register your Shop Owner account'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {isSupabaseConfigured
                    ? 'Connected to your shared Supabase project.'
                    : 'Supabase environment variables are not set yet. Explore in interactive preview or configure VITE_SUPABASE_URL.'}
                </p>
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

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="auth-fullname">Owner Full Name</Label>
                    <div className="relative">
                      <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                      <Input
                        id="auth-fullname"
                        required
                        className="pl-10"
                        placeholder="Clara Vance"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">Work Email</Label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                    <Input
                      id="auth-email"
                      type="email"
                      required
                      className="pl-10"
                      placeholder="owner@yourshop.com"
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

                <Button type="submit" className="w-full" disabled={submitting || !isSupabaseConfigured}>
                  {submitting
                    ? 'Authenticating...'
                    : mode === 'signin'
                    ? 'Sign In with Supabase Auth'
                    : 'Create Owner Account'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              {!isSupabaseConfigured && (
                <div className="pt-4 border-t border-[#E4E6EF] space-y-3">
                  <Button
                    type="button"
                    variant="subtleViolet"
                    className="w-full"
                    onClick={onEnterPreview}
                  >
                    Open Interactive Owner Workspace Preview
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <p className="text-xs text-slate-500 text-center">
                    Includes live order workflow, catalog management, dispatch tracking, and the full shared Supabase SQL schema.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
