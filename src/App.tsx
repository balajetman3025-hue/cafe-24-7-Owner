import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { AuthGate } from './components/AuthGate';
import { Button } from './components/ui/button';
import { Switch } from './components/ui/switch';
import { ProductDialog } from './components/ProductDialog';
import { CategoryDialog } from './components/CategoryDialog';
import { OrderDetailDialog } from './components/OrderDetailDialog';
import { OverviewView } from './components/views/OverviewView';
import { OrdersView } from './components/views/OrdersView';
import { CatalogView } from './components/views/CatalogView';
import { DeliveriesView } from './components/views/DeliveriesView';
import { PayoutsView } from './components/views/PayoutsView';
import { StoreSettingsView } from './components/views/StoreSettingsView';
import { ArchitectureView } from './components/views/ArchitectureView';
import {
  PREVIEW_CATEGORIES,
  PREVIEW_ORDERS,
  PREVIEW_PAYOUTS,
  PREVIEW_PRODUCTS,
  PREVIEW_PROFILE,
  PREVIEW_SHOP,
} from './data/previewSeed';
import {
  createCategoryInSupabase,
  createOwnerShop,
  deleteCategoryInSupabase,
  deleteProductInSupabase,
  exchangeOwnerSupabaseToken,
  fetchOwnerWorkspace,
  getOwnerSession,
  isSupabaseConfigured,
  requestDeliveryDriverInSupabase,
  signOutOwner,
  subscribeToShopRealtime,
  updateOrderStatusInSupabase,
  updateOwnerAccountProfile,
  updateShopSettings,
  upsertProductInSupabase,
} from './lib/supabase';
import { supabaseAuth } from './lib/supabaseAuth';
import { CUSTOMER_PORTAL_URL, DRIVER_PORTAL_URL } from './lib/api';
import type { Category, Order, OrderStatus, Payout, PortalSection, Product, Profile, Shop } from './types/database';

const NAV_ITEMS: Array<{ id: PortalSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'catalog', label: 'Products & Stock', icon: Package },
  { id: 'deliveries', label: 'Deliveries', icon: Truck },
  { id: 'payouts', label: 'Payouts', icon: Receipt },
  { id: 'settings', label: 'Store Settings', icon: Settings },
  { id: 'architecture', label: 'Supabase Hub', icon: Database },
];

export default function App() {
  const [section, setSection] = useState<PortalSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<boolean>(!isSupabaseConfigured);

  const [profile, setProfile] = useState<Profile>(PREVIEW_PROFILE);
  const [shop, setShop] = useState<Shop | null>(!isSupabaseConfigured ? PREVIEW_SHOP : null);
  const [categories, setCategories] = useState<Category[]>(
    !isSupabaseConfigured ? PREVIEW_CATEGORIES : []
  );
  const [products, setProducts] = useState<Product[]>(!isSupabaseConfigured ? PREVIEW_PRODUCTS : []);
  const [orders, setOrders] = useState<Order[]>(!isSupabaseConfigured ? PREVIEW_ORDERS : []);
  const [payouts, setPayouts] = useState<Payout[]>(!isSupabaseConfigured ? PREVIEW_PAYOUTS : []);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadWorkspace = useCallback(async (userId: string) => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await fetchOwnerWorkspace(userId);
      if (data.profile) setProfile(data.profile);
      setShop(data.shop);
      setCategories(data.categories);
      setProducts(data.products);
      setOrders(data.orders);
      setPayouts(data.payouts);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load owner workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Owner Session Lifecycle
  useEffect(() => {
    let active = true;

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const oauthErr =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (oauthErr) {
        setErrorBanner(oauthErr);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }

    getOwnerSession().then(({ userId, profile: sessionProfile, error }) => {
      if (!active) return;
      if (error) {
        setErrorBanner(error);
      }
      setAuthUserId(userId);
      if (sessionProfile) setProfile(sessionProfile);
      if (userId) {
        loadWorkspace(userId);
      } else {
        setLoading(false);
      }
    });

    const { data: authSub } = supabaseAuth.auth.onAuthStateChange(async (event, session) => {
      if (!active || event !== 'SIGNED_IN' || !session?.access_token) return;
      try {
        const supaProfile = await exchangeOwnerSupabaseToken(session.access_token);
        if (!active) return;
        setErrorBanner(null);
        setAuthUserId(supaProfile.id);
        setProfile(supaProfile);
        loadWorkspace(supaProfile.id);
      } catch (err) {
        if (active) {
          setErrorBanner(err instanceof Error ? err.message : 'Unable to complete sign-in.');
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [loadWorkspace]);

  // Real-time Socket.IO Subscription for Orders, Deliveries & Inventory
  useEffect(() => {
    if (!shop || !authUserId) return;
    const socket = subscribeToShopRealtime(shop.id, () => {
      loadWorkspace(authUserId);
    });
    return () => {
      socket?.disconnect();
    };
  }, [shop, authUserId, loadWorkspace]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const pendingOrderCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders]
  );

  // Handlers
  const handleToggleStoreOpen = async (nextOpen: boolean) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      const updated = await updateShopSettings(shop.id, { is_open: nextOpen });
      setShop(updated);
    } else {
      setShop((prev) => (prev ? { ...prev, is_open: nextOpen } : prev));
    }
    showToast(nextOpen ? 'Storefront is now open for orders' : 'Storefront paused');
  };

  const handleSaveShopSettings = async (patch: Partial<Shop>) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      const updated = await updateShopSettings(shop.id, patch);
      setShop(updated);
    } else {
      setShop((prev) => (prev ? { ...prev, ...patch, updated_at: new Date().toISOString() } : prev));
    }
    showToast('Storefront settings saved');
  };

  const handleSaveOwnerProfile = async (patch: {
    full_name: string;
    phone: string;
    avatar_url?: string | null;
  }) => {
    if (isSupabaseConfigured && authUserId) {
      const updated = await updateOwnerAccountProfile(patch);
      setProfile(updated);
    } else {
      setProfile((prev) => ({
        ...prev,
        full_name: patch.full_name,
        phone: patch.phone,
        avatar_url: patch.avatar_url ?? prev.avatar_url,
        updated_at: new Date().toISOString(),
      }));
    }
    showToast('Owner account data saved');
  };

  const handleSaveProduct = async (
    payload: Omit<Product, 'id' | 'shop_id' | 'created_at' | 'updated_at'> & { id?: string }
  ) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      const saved = await upsertProductInSupabase(shop.id, payload);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
    } else {
      const now = new Date().toISOString();
      if (payload.id) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === payload.id ? { ...p, ...payload, id: payload.id, updated_at: now } : p
          )
        );
      } else {
        const created: Product = {
          ...payload,
          id: `prod-${Date.now()}`,
          shop_id: shop.id,
          created_at: now,
          updated_at: now,
        };
        setProducts((prev) => [created, ...prev]);
      }
    }
    showToast(payload.id ? 'Product updated' : 'New product published');
  };

  const handleToggleProductAvailability = async (productId: string, nextValue: boolean) => {
    if (!shop) return;
    const target = products.find((p) => p.id === productId);
    if (!target) return;

    if (isSupabaseConfigured && authUserId) {
      const updated = await upsertProductInSupabase(shop.id, {
        ...target,
        is_available: nextValue,
      });
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    } else {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, is_available: nextValue } : p))
      );
    }
    showToast(`${target.name} ${nextValue ? 'is live' : 'hidden from storefront'}`);
  };

  const handleAdjustStock = async (productId: string, delta: number) => {
    if (!shop) return;
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const nextQty = Math.max(0, target.stock_quantity + delta);

    if (isSupabaseConfigured && authUserId) {
      const updated = await upsertProductInSupabase(shop.id, {
        ...target,
        stock_quantity: nextQty,
      });
      setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    } else {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock_quantity: nextQty } : p))
      );
    }
    if (delta >= 10) {
      showToast(`Restocked ${target.name} (+${delta})`);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      await deleteProductInSupabase(shop.id, productId);
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast('Product removed from catalog');
  };

  const handleCreateCategory = async (name: string): Promise<Category> => {
    if (!shop) throw new Error('Storefront not loaded.');
    const trimmed = name.trim();
    const existing = categories.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;

    if (isSupabaseConfigured && authUserId) {
      const created = await createCategoryInSupabase(shop.id, trimmed, categories.length + 1);
      setCategories((prev) => [...prev, created]);
      showToast(`Category "${created.name}" added`);
      return created;
    }

    const created: Category = {
      id: `cat-${Date.now()}`,
      shop_id: shop.id,
      name: trimmed,
      sort_order: categories.length + 1,
      created_at: new Date().toISOString(),
    };
    setCategories((prev) => [...prev, created]);
    showToast(`Category "${created.name}" added`);
    return created;
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      await deleteCategoryInSupabase(shop.id, categoryId);
    }
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    showToast('Category removed');
  };

  const handleAdvanceOrder = async (orderId: string, nextStatus: OrderStatus) => {
    if (!shop) return;
    const now = new Date().toISOString();

    if (isSupabaseConfigured && authUserId) {
      await updateOrderStatusInSupabase(shop.id, orderId, nextStatus);
      await loadWorkspace(authUserId);
    } else {
      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          let nextDelivery = order.delivery;
          if (nextStatus === 'ready_for_pickup' && !nextDelivery) {
            nextDelivery = {
              id: `del-${Date.now()}`,
              order_id: order.id,
              shop_id: shop.id,
              driver_id: null,
              driver_name: null,
              driver_phone: null,
              vehicle_info: null,
              status: 'awaiting_driver',
              pickup_otp: String(Math.floor(1000 + Math.random() * 9000)),
              eta_minutes: null,
              distance_km: null,
              assigned_at: null,
              picked_up_at: null,
              delivered_at: null,
              created_at: now,
              updated_at: now,
            };
          } else if (nextStatus === 'out_for_delivery' && nextDelivery) {
            nextDelivery = { ...nextDelivery, status: 'picked_up', picked_up_at: now };
          } else if (nextStatus === 'delivered' && nextDelivery) {
            nextDelivery = { ...nextDelivery, status: 'delivered', eta_minutes: 0, delivered_at: now };
          }
          return {
            ...order,
            status: nextStatus,
            updated_at: now,
            accepted_at: nextStatus === 'accepted' ? now : order.accepted_at,
            ready_at: nextStatus === 'ready_for_pickup' ? now : order.ready_at,
            delivered_at: nextStatus === 'delivered' ? now : order.delivered_at,
            delivery: nextDelivery,
          };
        })
      );
    }
    showToast(`Order updated to ${nextStatus.replace(/_/g, ' ')}`);
  };

  const handleCancelOrder = async (orderId: string, reason: string) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      await updateOrderStatusInSupabase(shop.id, orderId, 'cancelled', reason);
      await loadWorkspace(authUserId);
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'cancelled', cancellation_reason: reason } : o
        )
      );
    }
    showToast('Order cancelled');
  };

  const handleRequestDriver = async (orderId: string) => {
    if (!shop) return;
    if (isSupabaseConfigured && authUserId) {
      await requestDeliveryDriverInSupabase(shop.id, orderId);
      await loadWorkspace(authUserId);
    } else {
      const now = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                delivery: {
                  id: `del-${Date.now()}`,
                  order_id: o.id,
                  shop_id: shop.id,
                  driver_id: 'drv-22',
                  driver_name: 'Samira Patel',
                  driver_phone: '+1 (415) 555-0198',
                  vehicle_info: 'Cargo E-Bike · Nearby',
                  status: 'assigned',
                  pickup_otp: String(Math.floor(1000 + Math.random() * 9000)),
                  eta_minutes: 5,
                  distance_km: 1.1,
                  assigned_at: now,
                  picked_up_at: null,
                  delivered_at: null,
                  created_at: now,
                  updated_at: now,
                },
              }
            : o
        )
      );
    }
    showToast('Dispatch request broadcast to nearby Cafe 24/7 drivers');
  };

  const handleSignOut = async () => {
    await signOutOwner();
    setAuthUserId(null);
    setShop(null);
    setCategories([]);
    setProducts([]);
    setOrders([]);
    setPayouts([]);
    setPreviewMode(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/login');
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BrandLogo size="lg" className="justify-center" />
          <p className="text-sm text-slate-500">Loading your Cafe 24/7 storefront...</p>
        </div>
      </div>
    );
  }

  // Auth Gate (when Supabase is configured & signed out, or user exited preview, or new owner needs shop onboarding)
  const needsAuth = isSupabaseConfigured ? !authUserId : !previewMode;
  const needsOnboarding = Boolean(isSupabaseConfigured && authUserId && !shop);

  if (needsAuth || needsOnboarding || !shop) {
    return (
      <AuthGate
        needsShopOnboarding={needsOnboarding}
        externalError={errorBanner}
        onAuthenticated={(uid) => {
          setErrorBanner(null);
          setAuthUserId(uid);
          if (typeof window !== 'undefined' && (window.location.pathname === '/login' || window.location.pathname === '/register')) {
            window.history.replaceState({}, '', '/');
          }
          loadWorkspace(uid);
        }}
        onCreateShop={async (payload) => {
          if (!authUserId) return;
          const created = await createOwnerShop(authUserId, payload);
          setShop(created);
          showToast('Storefront launched');
        }}
        onSignOut={handleSignOut}
        onEnterPreview={() => {
          setShop(PREVIEW_SHOP);
          setCategories(PREVIEW_CATEGORIES);
          setProducts(PREVIEW_PRODUCTS);
          setOrders(PREVIEW_ORDERS);
          setPayouts(PREVIEW_PAYOUTS);
          setPreviewMode(true);
        }}
      />
    );
  }

  const activeNavTitle = NAV_ITEMS.find((item) => item.id === section)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E4E6EF] bg-white">
        <div className="h-16 px-5 flex items-center border-b border-[#E4E6EF]">
          <BrandLogo size="md" />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Owner Portal Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-50 text-[#5B21B6]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#5B21B6]' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'orders' && pendingOrderCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-[#5B21B6] tabular-nums">
                    {pendingOrderCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Owner Profile Footer */}
        <div className="p-4 border-t border-[#E4E6EF] space-y-3">
          <button
            type="button"
            onClick={() => setSection('settings')}
            className="w-full flex items-center gap-3 text-left rounded-lg p-1.5 -m-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Edit Owner Account & Store Settings"
          >
            <img
              src={profile.avatar_url || '/src/assets/images/owner_avatar_1796551913593.jpg'}
              alt={profile.full_name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-[#E4E6EF] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 truncate">{profile.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{shop.name}</p>
            </div>
          </button>
          <a
            href={CUSTOMER_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-violet-200 bg-violet-50/70 py-2 text-xs font-medium text-[#5B21B6] hover:bg-violet-100/70 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Customer Storefront
          </a>
          <a
            href={DRIVER_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E4E6EF] bg-[#F8F9FC] py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Truck className="h-3.5 w-3.5 text-[#5B21B6]" />
            Open Driver Portal
          </a>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E4E6EF] py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E4E6EF] z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E4E6EF]">
              <BrandLogo size="md" />
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-violet-50 text-[#5B21B6]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'orders' && pendingOrderCount > 0 && (
                      <span className="font-mono text-xs font-semibold text-[#5B21B6] tabular-nums">
                        {pendingOrderCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E4E6EF]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E4E6EF] py-2 text-xs font-medium text-slate-600 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                {isSupabaseConfigured ? 'Sign Out' : 'Exit Preview'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-[#E4E6EF] bg-white/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate max-w-[180px]">{shop.name}</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {activeNavTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-2.5">
              <Switch
                checked={shop.is_open}
                onCheckedChange={handleToggleStoreOpen}
                aria-label="Toggle storefront open or paused"
              />
              <span
                className={`text-xs font-semibold whitespace-nowrap ${
                  shop.is_open ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {shop.is_open ? 'Store Open' : 'Paused'}
              </span>
            </div>

            <Button
              size="sm"
              onClick={() => {
                setEditingProduct(null);
                setProductDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Add Product</span>
            </Button>
          </div>
        </header>

        {/* Preview Notice Strip (shown only when Supabase env vars are not yet configured) */}
        {!isSupabaseConfigured && (
          <div className="border-b border-violet-200/80 bg-violet-50/70 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-violet-950">
            <span>
              Interactive Preview Mode · Configure{' '}
              <code className="font-mono font-medium">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono font-medium">VITE_SUPABASE_ANON_KEY</code> to connect your shared Supabase project.
            </span>
            <button
              type="button"
              onClick={() => setSection('architecture')}
              className="font-semibold text-[#5B21B6] hover:underline whitespace-nowrap cursor-pointer"
            >
              View SQL Schema &amp; Setup →
            </button>
          </div>
        )}

        {errorBanner && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorBanner}
          </div>
        )}

        {/* Active Section Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              shop={shop}
              orders={orders}
              products={products}
              onNavigate={setSection}
              onSelectOrder={(order) => setSelectedOrderId(order.id)}
              onAdvanceOrder={handleAdvanceOrder}
              onQuickRestock={handleAdjustStock}
            />
          )}
          {section === 'orders' && (
            <OrdersView
              orders={orders}
              currency={shop.currency}
              onSelectOrder={(order) => setSelectedOrderId(order.id)}
              onAdvanceOrder={handleAdvanceOrder}
            />
          )}
          {section === 'catalog' && (
            <CatalogView
              products={products}
              categories={categories}
              currency={shop.currency}
              onAddProduct={() => {
                setEditingProduct(null);
                setProductDialogOpen(true);
              }}
              onManageCategories={() => setCategoryDialogOpen(true)}
              onEditProduct={(product) => {
                setEditingProduct(product);
                setProductDialogOpen(true);
              }}
              onToggleAvailability={handleToggleProductAvailability}
              onAdjustStock={handleAdjustStock}
              onDeleteProduct={handleDeleteProduct}
            />
          )}
          {section === 'deliveries' && (
            <DeliveriesView
              shop={shop}
              orders={orders}
              onSelectOrder={(order) => setSelectedOrderId(order.id)}
              onRequestDriver={handleRequestDriver}
              onAdvanceOrder={handleAdvanceOrder}
            />
          )}
          {section === 'payouts' && <PayoutsView payouts={payouts} currency={shop.currency} />}
          {section === 'settings' && (
            <StoreSettingsView
              shop={shop}
              profile={profile}
              onSaveSettings={handleSaveShopSettings}
              onSaveProfile={handleSaveOwnerProfile}
            />
          )}
          {section === 'architecture' && <ArchitectureView />}
        </main>
      </div>

      {/* Modals */}
      <ProductDialog
        open={productDialogOpen}
        onOpenChange={setProductDialogOpen}
        shopId={shop.id}
        initialProduct={editingProduct}
        categories={categories}
        onAddCategory={handleCreateCategory}
        onSave={handleSaveProduct}
      />

      <CategoryDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        categories={categories}
        products={products}
        onAddCategory={handleCreateCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <OrderDetailDialog
        order={selectedOrder}
        shop={shop}
        currency={shop.currency}
        onClose={() => setSelectedOrderId(null)}
        onAdvanceStatus={handleAdvanceOrder}
        onCancelOrder={handleCancelOrder}
        onRequestDriver={handleRequestDriver}
      />

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-violet-200 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-violet-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
