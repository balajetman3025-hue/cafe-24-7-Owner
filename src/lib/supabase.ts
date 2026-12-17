import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL, apiRequest, getOwnerToken, setOwnerToken } from './api';
import { signOutOwnerSupabase, supabaseAuth, updateOwnerSupabaseMetadata } from './supabaseAuth';
import type { Category, Delivery, DeliveryStatus, Order, OrderStatus, Payout, Product, Profile, Shop } from '../types/database';

export const isSupabaseConfigured = true;
export const supabase = null;

interface BackendUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'shop_owner' | 'driver';
  avatar_url?: string;
  created_at: string;
}

interface BackendShop {
  id: string;
  owner_id: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  lat: number;
  lng: number;
  delivery_radius_km: number;
  image_url: string;
  opening_hours: string;
  closing_hours: string;
  is_open: number;
  category: string;
  rating: number;
  eta_mins: number;
  created_at: string;
}

interface BackendCategory {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

interface BackendProduct {
  id: string;
  shop_id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string;
  selling_price: number;
  original_price: number;
  stock_qty: number;
  is_available: number;
  variants_json: string;
  images_json: string;
  sales_count: number;
  created_at: string;
}

interface BackendOrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  variant: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface BackendOrder {
  id: string;
  order_code: string;
  shop_id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  shop_lat?: number | null;
  shop_lng?: number | null;
  order_status: string;
  subtotal: number;
  delivery_fee: number;
  tax_amount: number;
  final_amount: number;
  payment_method: string;
  payment_status: string;
  driver_id?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_vehicle_type?: string | null;
  driver_vehicle_number?: string | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  eta_mins?: number | null;
  created_at: string;
  updated_at: string;
  items?: BackendOrderItem[];
}

function parseJsonArray(raw: string | undefined | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapProfile(u: BackendUser): Profile {
  return {
    id: u.id,
    role: u.role === 'shop_owner' ? 'owner' : (u.role as Profile['role']),
    full_name: u.name,
    email: u.email,
    phone: u.phone || null,
    avatar_url: u.avatar_url || null,
    is_verified: true,
    created_at: u.created_at,
    updated_at: u.created_at,
  };
}

function mapShop(s: BackendShop): Shop {
  const parts = s.address.split(',').map((p) => p.trim()).filter(Boolean);
  const addressLine = parts[0] || s.address;
  const neighbourhood = parts[1] || 'Central Neighbourhood';
  const city = parts[2] || 'Bengaluru';

  return {
    id: s.id,
    owner_id: s.owner_id,
    name: s.name,
    slug: s.id,
    description: `Open ${s.opening_hours} – ${s.closing_hours} · Connected live to Cafe 24/7 Customer Storefront`,
    category: s.category,
    address_line: addressLine,
    neighbourhood,
    city,
    postal_code: '560038',
    latitude: Number(s.lat) || null,
    longitude: Number(s.lng) || null,
    phone: s.phone || null,
    banner_url: s.image_url || null,
    logo_url: s.image_url || null,
    currency: 'INR',
    is_open: Boolean(s.is_open),
    auto_accept_orders: false,
    prep_time_minutes: Number(s.eta_mins) || 12,
    delivery_radius_km: Number(s.delivery_radius_km) || 8,
    min_order_amount: 0,
    delivery_fee: 25,
    rating: Number(s.rating) || 4.8,
    created_at: s.created_at,
    updated_at: s.created_at,
  };
}

function mapCategory(c: BackendCategory, shopId: string): Category {
  return {
    id: c.id,
    shop_id: shopId,
    name: c.name,
    sort_order: Number(c.sort_order) || 0,
    created_at: new Date().toISOString(),
  };
}

function mapProduct(p: BackendProduct, categoryLookup: Map<string, string>): Product {
  const variants = parseJsonArray(p.variants_json);
  const images = parseJsonArray(p.images_json);
  const selling = Number(p.selling_price) || 0;
  const original = Number(p.original_price) || selling;

  return {
    id: p.id,
    shop_id: p.shop_id,
    category_id: p.category_id,
    category_name: p.category_name || categoryLookup.get(p.category_id) || 'General',
    sku: p.id.toUpperCase(),
    name: p.name,
    description: p.description || null,
    unit: variants[0] || 'Standard Pack',
    price: selling,
    compare_at_price: original > selling ? original : null,
    stock_quantity: Number(p.stock_qty) || 0,
    low_stock_threshold: 10,
    image_url: images[0] || null,
    is_available: Boolean(p.is_available),
    created_at: p.created_at,
    updated_at: p.created_at,
  };
}

function mapOrderStatus(status: string): OrderStatus {
  switch (status) {
    case 'placed':
      return 'pending';
    case 'accepted':
      return 'accepted';
    case 'preparing':
      return 'preparing';
    case 'ready_for_pickup':
      return 'ready_for_pickup';
    case 'driver_assigned':
    case 'picked_up':
    case 'out_for_delivery':
    case 'reached_customer':
    case 'reached_shop':
      return 'out_for_delivery';
    case 'delivered':
      return 'delivered';
    case 'rejected':
    case 'cancelled':
      return 'cancelled';
    default:
      return 'pending';
  }
}

function mapDeliveryStatus(orderStatus: string): DeliveryStatus {
  switch (orderStatus) {
    case 'delivered':
      return 'delivered';
    case 'picked_up':
    case 'out_for_delivery':
    case 'reached_customer':
      return 'picked_up';
    case 'reached_shop':
      return 'arrived_at_shop';
    case 'driver_assigned':
      return 'assigned';
    default:
      return 'awaiting_driver';
  }
}

function mapOrder(o: BackendOrder): Order {
  const mappedStatus = mapOrderStatus(o.order_status);
  const hasDelivery =
    Boolean(o.driver_id) || ['ready_for_pickup', 'driver_assigned', 'picked_up', 'out_for_delivery', 'reached_customer', 'delivered'].includes(o.order_status);

  const delivery: Delivery | null = hasDelivery
    ? {
        id: `del_${o.id}`,
        order_id: o.id,
        shop_id: o.shop_id,
        driver_id: o.driver_id || null,
        driver_name: o.driver_name || null,
        driver_phone: o.driver_phone || null,
        vehicle_info: [o.driver_vehicle_type, o.driver_vehicle_number].filter(Boolean).join(' · ') || null,
        status: mapDeliveryStatus(o.order_status),
        pickup_otp: o.order_code.replace(/\D/g, '').padStart(4, '0').slice(-4),
        eta_minutes: o.eta_mins ?? null,
        distance_km: null,
        assigned_at: o.driver_id ? o.updated_at : null,
        picked_up_at: ['picked_up', 'out_for_delivery', 'reached_customer', 'delivered'].includes(o.order_status)
          ? o.updated_at
          : null,
        delivered_at: o.order_status === 'delivered' ? o.updated_at : null,
        created_at: o.created_at,
        updated_at: o.updated_at,
      }
    : null;

  return {
    id: o.id,
    order_number: o.order_code,
    shop_id: o.shop_id,
    customer_id: o.customer_id,
    customer_name: o.customer_name || 'Customer',
    customer_phone: o.customer_phone || '',
    delivery_address: o.delivery_address,
    delivery_lat: o.delivery_lat != null ? Number(o.delivery_lat) : null,
    delivery_lng: o.delivery_lng != null ? Number(o.delivery_lng) : null,
    shop_lat: o.shop_lat != null ? Number(o.shop_lat) : null,
    shop_lng: o.shop_lng != null ? Number(o.shop_lng) : null,
    driver_lat: o.driver_lat != null ? Number(o.driver_lat) : null,
    driver_lng: o.driver_lng != null ? Number(o.driver_lng) : null,
    delivery_notes: null,
    status: mappedStatus,
    subtotal: Number(o.subtotal) || 0,
    delivery_fee: Number(o.delivery_fee) || 0,
    tax_amount: Number(o.tax_amount) || 0,
    total_amount: Number(o.final_amount) || 0,
    payment_method: o.payment_method,
    payment_status: o.payment_status,
    cancellation_reason: mappedStatus === 'cancelled' ? 'Cancelled by shop' : null,
    accepted_at: ['accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered'].includes(mappedStatus)
      ? o.updated_at
      : null,
    ready_at: ['ready_for_pickup', 'out_for_delivery', 'delivered'].includes(mappedStatus) ? o.updated_at : null,
    delivered_at: mappedStatus === 'delivered' ? o.updated_at : null,
    created_at: o.created_at,
    updated_at: o.updated_at,
    items: (o.items || []).map((item) => ({
      id: item.id,
      order_id: item.order_id,
      product_id: item.product_id,
      product_name: item.product_name,
      unit: item.variant || 'Standard',
      quantity: Number(item.quantity) || 1,
      unit_price: Number(item.unit_price) || 0,
      total_price: Number(item.total_price) || 0,
    })),
    delivery,
  };
}

export interface OwnerWorkspacePayload {
  profile: Profile | null;
  shop: Shop | null;
  categories: Category[];
  products: Product[];
  orders: Order[];
  payouts: Payout[];
}

async function resolveSupabaseOwnerIdentity(): Promise<{
  authUid: string;
  appUserId: string;
  email: string;
} | null> {
  if (!supabaseAuth) return null;
  try {
    const { data } = await supabaseAuth.auth.getUser();
    const authUser = data.user;
    if (!authUser?.id) return null;

    const { data: existing } = await supabaseAuth
      .from('users')
      .select('id')
      .eq('auth_uid', authUser.id)
      .maybeSingle();

    return {
      authUid: authUser.id,
      appUserId: (existing?.id as string | undefined) || `usr_${authUser.id.replace(/-/g, '')}`,
      email: (authUser.email || '').trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}

async function syncOwnerProfileToSupabase(profile: Profile): Promise<void> {
  if (!supabaseAuth) return;
  try {
    const identity = await resolveSupabaseOwnerIdentity();
    if (!identity) return;

    const cleanPhone = (profile.phone || '').trim() || null;
    const basePayload = {
      name: profile.full_name || 'Shop Owner',
      role: 'shop_owner' as const,
      avatar_url: profile.avatar_url || '',
    };

    const { data: updated, error } = await supabaseAuth
      .from('users')
      .update({ ...basePayload, ...(cleanPhone ? { phone: cleanPhone } : {}) })
      .eq('auth_uid', identity.authUid)
      .select('id')
      .maybeSingle();

    if (error && cleanPhone) {
      // Retry without phone in case phone belongs to another row
      await supabaseAuth.from('users').update(basePayload).eq('auth_uid', identity.authUid);
    }

    if (!updated) {
      await supabaseAuth.from('users').upsert(
        {
          id: identity.appUserId,
          auth_uid: identity.authUid,
          email: (profile.email || identity.email || `${identity.authUid}@users.local`).toLowerCase(),
          phone: cleanPhone,
          password_hash: 'supabase_auth',
          created_at: profile.created_at || new Date().toISOString(),
          ...basePayload,
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // Non-blocking mirror: keep Render API response primary
  }
}

async function syncOwnerShopToSupabase(shop: Shop, ownerName?: string, ownerEmail?: string): Promise<void> {
  if (!supabaseAuth) return;
  try {
    const identity = await resolveSupabaseOwnerIdentity();
    if (!identity) return;

    const address = [shop.address_line, shop.neighbourhood, shop.city, shop.postal_code]
      .filter(Boolean)
      .join(', ');

    await supabaseAuth.from('shops').upsert(
      {
        id: shop.id,
        owner_id: identity.appUserId,
        name: shop.name,
        owner_name: ownerName || shop.name || 'Owner',
        phone: shop.phone || '',
        email: ownerEmail || identity.email || '',
        address: address || shop.address_line || '',
        lat: shop.latitude ?? 12.9716,
        lng: shop.longitude ?? 77.5946,
        delivery_radius_km: shop.delivery_radius_km ?? 5,
        image_url: shop.logo_url || shop.banner_url || '',
        opening_hours: '09:00',
        closing_hours: '22:00',
        is_open: shop.is_open ? 1 : 0,
        category: shop.category || 'Cafe & Snacks',
        rating: shop.rating || 4.8,
        eta_mins: shop.prep_time_minutes || 20,
        created_at: shop.created_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-blocking mirror
  }
}

async function syncOwnerProductToSupabase(product: Product): Promise<void> {
  if (!supabaseAuth) return;
  try {
    const identity = await resolveSupabaseOwnerIdentity();
    if (!identity) return;

    let categoryId = product.category_id || '';
    if (categoryId) {
      const { data: catMatch } = await supabaseAuth
        .from('categories')
        .select('id')
        .eq('id', categoryId)
        .maybeSingle();
      if (!catMatch?.id) categoryId = '';
    }
    if (!categoryId) {
      const { data: firstCat } = await supabaseAuth.from('categories').select('id').limit(1).maybeSingle();
      categoryId = (firstCat?.id as string | undefined) || 'cat_grocery';
    }

    await supabaseAuth.from('products').upsert(
      {
        id: product.id,
        shop_id: product.shop_id,
        category_id: categoryId,
        name: product.name,
        description: product.description || product.name,
        selling_price: product.price,
        original_price: product.compare_at_price ?? product.price,
        stock_qty: product.stock_quantity,
        is_available: product.is_available ? 1 : 0,
        variants_json: JSON.stringify([product.unit || 'Standard Pack']),
        images_json: JSON.stringify(product.image_url ? [product.image_url] : []),
        sales_count: 0,
        created_at: product.created_at || new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-blocking mirror
  }
}

let inFlightTokenExchange: { accessToken: string; promise: Promise<Profile> } | null = null;

export async function exchangeOwnerSupabaseToken(accessToken: string): Promise<Profile> {
  if (inFlightTokenExchange && inFlightTokenExchange.accessToken === accessToken) {
    return inFlightTokenExchange.promise;
  }
  const promise = apiRequest<{ token: string; user: BackendUser }>('/auth/supabase', {
    method: 'POST',
    body: JSON.stringify({ access_token: accessToken, role: 'shop_owner' }),
  })
    .then(async (res) => {
      setOwnerToken(res.token);
      const profile = mapProfile(res.user);
      await syncOwnerProfileToSupabase(profile);
      return profile;
    })
    .finally(() => {
      if (inFlightTokenExchange?.accessToken === accessToken) {
        inFlightTokenExchange = null;
      }
    });

  inFlightTokenExchange = { accessToken, promise };
  return promise;
}

export async function getOwnerSession(): Promise<{ userId: string | null; profile: Profile | null; error?: string }> {
  try {
    const { data, error } = await supabaseAuth.auth.getSession();
    if (error) {
      return { userId: null, profile: null, error: error.message };
    }
    const supaAccess = data.session?.access_token;
    if (supaAccess) {
      const profile = await exchangeOwnerSupabaseToken(supaAccess);
      return { userId: profile.id, profile };
    }
  } catch (err) {
    return {
      userId: null,
      profile: null,
      error: err instanceof Error ? err.message : 'Unable to complete sign-in.',
    };
  }

  const token = getOwnerToken();
  if (!token) {
    return { userId: null, profile: null };
  }
  try {
    const res = await apiRequest<{ user: BackendUser }>('/auth/me');
    if (res.user.role !== 'shop_owner') {
      setOwnerToken(null);
      return { userId: null, profile: null };
    }
    return { userId: res.user.id, profile: mapProfile(res.user) };
  } catch {
    setOwnerToken(null);
    return { userId: null, profile: null };
  }
}

const OWNER_SAVED_DATA_PREFIX = 'cafe247_owner_saved_data_v1:';
const OWNER_LAST_EMAIL_KEY = 'cafe247_owner_last_email';

interface SavedOwnerSnapshot {
  profile?: Profile;
  shop?: Shop | null;
  categories?: Category[];
  products?: Product[];
  savedAt: string;
}

export function getSavedOwnerEmail(): string {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(OWNER_LAST_EMAIL_KEY) || '' : '';
  } catch {
    return '';
  }
}

export function setSavedOwnerEmail(email: string): void {
  try {
    if (typeof window !== 'undefined' && email.trim()) {
      window.localStorage.setItem(OWNER_LAST_EMAIL_KEY, email.trim().toLowerCase());
    }
  } catch {
    // ignore storage errors
  }
}

function readOwnerSnapshot(email: string): SavedOwnerSnapshot | null {
  try {
    if (typeof window === 'undefined' || !email) return null;
    const raw = window.localStorage.getItem(`${OWNER_SAVED_DATA_PREFIX}${email.trim().toLowerCase()}`);
    return raw ? (JSON.parse(raw) as SavedOwnerSnapshot) : null;
  } catch {
    return null;
  }
}

export function saveOwnerSnapshot(email: string, patch: Partial<SavedOwnerSnapshot>): void {
  try {
    if (typeof window === 'undefined' || !email) return;
    const key = `${OWNER_SAVED_DATA_PREFIX}${email.trim().toLowerCase()}`;
    const prev = readOwnerSnapshot(email) || { savedAt: new Date().toISOString() };
    window.localStorage.setItem(
      key,
      JSON.stringify({
        ...prev,
        ...patch,
        savedAt: new Date().toISOString(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function signInOwnerWithPassword(email: string, password: string): Promise<Profile> {
  const normalizedEmail = email.trim().toLowerCase();
  setSavedOwnerEmail(normalizedEmail);

  try {
    const res = await apiRequest<{ token: string; user: BackendUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: normalizedEmail, password }),
    });
    if (res.user.role !== 'shop_owner') {
      throw new Error('This account is not a Shop Owner account. Please use an Owner account.');
    }
    setOwnerToken(res.token);
    const profile = mapProfile(res.user);
    saveOwnerSnapshot(profile.email, { profile });
    return profile;
  } catch (backendErr) {
    // Fallback to Supabase Auth (and auto-sync user back into backend if SQLite reset)
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.session?.access_token) {
      throw backendErr instanceof Error
        ? backendErr
        : new Error(error?.message || 'Invalid email or password.');
    }
    const profile = await exchangeOwnerSupabaseToken(data.session.access_token);
    saveOwnerSnapshot(profile.email, { profile });
    return profile;
  }
}

export async function signUpOwnerWithPassword(params: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<Profile> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim();
  const cleanPhone = params.phone.trim();
  setSavedOwnerEmail(normalizedEmail);

  // Persist user identity in Supabase Auth alongside backend account creation
  let supabaseSessionToken: string | null = null;
  try {
    const { data } = await supabaseAuth.auth.signUp({
      email: normalizedEmail,
      password: params.password,
      options: {
        data: {
          role: 'shop_owner',
          full_name: cleanName,
          name: cleanName,
          phone: cleanPhone,
        },
      },
    });
    supabaseSessionToken = data.session?.access_token ?? null;
  } catch {
    // Continue with backend registration even if Supabase rate-limits signup
  }

  try {
    const res = await apiRequest<{ token: string; user: BackendUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: cleanName,
        email: normalizedEmail,
        phone: cleanPhone,
        password: params.password,
        role: 'shop_owner',
      }),
    });
    setOwnerToken(res.token);
    const profile = mapProfile(res.user);
    saveOwnerSnapshot(profile.email, { profile });
    return profile;
  } catch (err) {
    if (supabaseSessionToken) {
      const profile = await exchangeOwnerSupabaseToken(supabaseSessionToken);
      const updated = await updateOwnerAccountProfile({
        full_name: cleanName,
        phone: cleanPhone,
      }).catch(() => profile);
      saveOwnerSnapshot(updated.email, { profile: updated });
      return updated;
    }
    throw err;
  }
}

export async function updateOwnerAccountProfile(patch: {
  full_name: string;
  phone: string;
  avatar_url?: string | null;
}): Promise<Profile> {
  const res = await apiRequest<{ user: BackendUser }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({
      name: patch.full_name.trim(),
      phone: patch.phone.trim(),
      ...(patch.avatar_url !== undefined ? { avatar_url: patch.avatar_url || '' } : {}),
    }),
  });
  const profile = mapProfile(res.user);
  await updateOwnerSupabaseMetadata({
    full_name: profile.full_name,
    phone: profile.phone || '',
    avatar_url: profile.avatar_url,
  });
  await syncOwnerProfileToSupabase(profile);
  saveOwnerSnapshot(profile.email, { profile });
  return profile;
}

export async function demoLoginOwner(persona: 'shop_ananya' | 'shop_kabir'): Promise<Profile> {
  const res = await apiRequest<{ token: string; user: BackendUser }>('/auth/demo-login', {
    method: 'POST',
    body: JSON.stringify({ persona }),
  });
  setOwnerToken(res.token);
  return mapProfile(res.user);
}

export async function signOutOwner(): Promise<void> {
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors
  }
  await signOutOwnerSupabase();
  setOwnerToken(null);
}

export async function fetchOwnerWorkspace(_userId: string): Promise<OwnerWorkspacePayload> {
  const meRes = await apiRequest<{ user: BackendUser; shop: BackendShop | null }>('/auth/me');
  let profile = mapProfile(meRes.user);
  const snapshot = readOwnerSnapshot(profile.email);

  // If saved snapshot has a custom name/phone/avatar and backend reset to default, restore user profile
  if (
    snapshot?.profile &&
    (snapshot.profile.full_name !== profile.full_name ||
      (snapshot.profile.phone && !profile.phone) ||
      (snapshot.profile.avatar_url && !profile.avatar_url))
  ) {
    try {
      profile = await updateOwnerAccountProfile({
        full_name: snapshot.profile.full_name,
        phone: snapshot.profile.phone || profile.phone || '+91 90000 00000',
        avatar_url: snapshot.profile.avatar_url,
      });
    } catch {
      // keep backend profile if update fails
    }
  }

  let backendShop = meRes.shop;
  if (!backendShop && snapshot?.shop) {
    try {
      const restored = await createOwnerShop(profile.id, {
        name: snapshot.shop.name,
        category: snapshot.shop.category,
        address_line: snapshot.shop.address_line,
        neighbourhood: snapshot.shop.neighbourhood,
        city: snapshot.shop.city,
        postal_code: snapshot.shop.postal_code,
        phone: snapshot.shop.phone,
        currency: snapshot.shop.currency,
      });
      backendShop = (await apiRequest<{ shop: BackendShop | null }>('/shop/me')).shop;
      if (!backendShop) {
        return {
          profile,
          shop: restored,
          categories: snapshot.categories || [],
          products: snapshot.products || [],
          orders: [],
          payouts: [],
        };
      }
    } catch {
      // fall through to onboarding
    }
  }

  if (!backendShop) {
    saveOwnerSnapshot(profile.email, { profile, shop: null });
    return {
      profile,
      shop: null,
      categories: [],
      products: [],
      orders: [],
      payouts: [],
    };
  }

  const shop = mapShop(backendShop);
  const [catRes, prodRes, ordRes] = await Promise.all([
    apiRequest<{ categories: BackendCategory[] }>('/shop/categories'),
    apiRequest<{ products: BackendProduct[] }>('/shop/products'),
    apiRequest<{ orders: BackendOrder[] }>('/shop/orders'),
  ]);

  const categories = (catRes.categories || []).map((c) => mapCategory(c, shop.id));
  const catLookup = new Map(categories.map((c) => [c.id, c.name]));
  const products = (prodRes.products || []).map((p) => mapProduct(p, catLookup));
  const orders = (ordRes.orders || []).map(mapOrder);

  saveOwnerSnapshot(profile.email, {
    profile,
    shop,
    categories,
    products,
  });

  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const activeOrders = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
  const payouts: Payout[] = [];

  if (deliveredOrders.length > 0) {
    const gross = deliveredOrders.reduce((s, o) => s + o.total_amount, 0);
    const fee = Math.round(gross * 0.08 * 100) / 100;
    const nowIso = new Date().toISOString();
    payouts.push({
      id: `pay_${shop.id}_settled`,
      shop_id: shop.id,
      reference_code: `STL-${shop.id.slice(-4).toUpperCase()}-01`,
      period_start: new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10),
      period_end: nowIso.slice(0, 10),
      gross_sales: Math.round(gross * 100) / 100,
      platform_fee: fee,
      net_payout: Math.round((gross - fee) * 100) / 100,
      status: 'paid',
      paid_at: nowIso,
      created_at: nowIso,
    });
  }

  if (activeOrders.length > 0) {
    const gross = activeOrders.reduce((s, o) => s + o.total_amount, 0);
    const fee = Math.round(gross * 0.08 * 100) / 100;
    const nowIso = new Date().toISOString();
    payouts.unshift({
      id: `pay_${shop.id}_pending`,
      shop_id: shop.id,
      reference_code: `STL-${shop.id.slice(-4).toUpperCase()}-LIVE`,
      period_start: nowIso.slice(0, 10),
      period_end: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      gross_sales: Math.round(gross * 100) / 100,
      platform_fee: fee,
      net_payout: Math.round((gross - fee) * 100) / 100,
      status: 'scheduled',
      paid_at: null,
      created_at: nowIso,
    });
  }

  return {
    profile,
    shop,
    categories,
    products,
    orders,
    payouts,
  };
}

export async function createOwnerShop(
  _ownerId: string,
  payload: Pick<
    Shop,
    'name' | 'category' | 'address_line' | 'neighbourhood' | 'city' | 'postal_code' | 'phone' | 'currency'
  >
): Promise<Shop> {
  const fullAddress = [payload.address_line, payload.neighbourhood, payload.city, payload.postal_code]
    .filter(Boolean)
    .join(', ');

  const res = await apiRequest<{ shop: BackendShop }>('/shop/register', {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name,
      category: payload.category,
      address: fullAddress,
      phone: payload.phone || '',
    }),
  });
  const shop = mapShop(res.shop);
  await syncOwnerShopToSupabase(shop, res.shop.owner_name, res.shop.email);
  return shop;
}

export async function updateShopSettings(_shopId: string, patch: Partial<Shop>): Promise<Shop> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.category !== undefined) body.category = patch.category;
  if (patch.phone !== undefined) body.phone = patch.phone ?? '';
  if (patch.delivery_radius_km !== undefined) body.delivery_radius_km = patch.delivery_radius_km;
  if (patch.latitude !== undefined && patch.latitude !== null) body.lat = patch.latitude;
  if (patch.longitude !== undefined && patch.longitude !== null) body.lng = patch.longitude;
  if (patch.is_open !== undefined) body.is_open = patch.is_open;
  if (patch.address_line || patch.neighbourhood || patch.city) {
    body.address = [patch.address_line, patch.neighbourhood, patch.city].filter(Boolean).join(', ');
  }

  const res = await apiRequest<{ shop: BackendShop }>('/shop/profile', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  const shop = mapShop(res.shop);
  await syncOwnerShopToSupabase(shop, res.shop.owner_name, res.shop.email);
  return shop;
}

export async function upsertProductInSupabase(
  _shopId: string,
  product: Omit<Product, 'id' | 'shop_id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<Product> {
  const body: Record<string, unknown> = {
    name: product.name,
    description: product.description || product.name,
    category_id: product.category_id || undefined,
    selling_price: product.price,
    original_price: product.compare_at_price && product.compare_at_price >= product.price ? product.compare_at_price : product.price,
    stock_qty: product.stock_quantity,
    is_available: product.is_available,
    variants: [product.unit || 'Standard Pack'],
    ...(product.image_url ? { images: [product.image_url] } : {}),
  };

  const res = product.id
    ? await apiRequest<{ product: BackendProduct }>(`/shop/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      })
    : await apiRequest<{ product: BackendProduct }>('/shop/products', {
        method: 'POST',
        body: JSON.stringify(body),
      });

  const catLookup = new Map<string, string>();
  if (product.category_id && product.category_name) {
    catLookup.set(product.category_id, product.category_name);
  }
  const savedProduct = mapProduct(res.product, catLookup);
  await syncOwnerProductToSupabase(savedProduct);
  return savedProduct;
}

export async function createCategoryInSupabase(
  shopId: string,
  name: string,
  _sortOrder = 0
): Promise<Category> {
  const res = await apiRequest<{ category: BackendCategory }>('/shop/categories', {
    method: 'POST',
    body: JSON.stringify({ name: name.trim() }),
  });
  return mapCategory(res.category, shopId);
}

export async function deleteCategoryInSupabase(_shopId: string, categoryId: string): Promise<void> {
  await apiRequest(`/shop/categories/${categoryId}`, { method: 'DELETE' });
}

export async function deleteProductInSupabase(_shopId: string, productId: string): Promise<void> {
  await apiRequest(`/shop/products/${productId}`, { method: 'DELETE' });
  if (supabaseAuth) {
    try {
      await supabaseAuth.from('products').delete().eq('id', productId);
    } catch {
      // Non-blocking mirror
    }
  }
}

export async function updateOrderStatusInSupabase(
  _shopId: string,
  orderId: string,
  nextStatus: OrderStatus,
  _cancellationReason?: string
): Promise<void> {
  const backendStatus = nextStatus === 'cancelled' ? 'rejected' : nextStatus === 'pending' ? 'placed' : nextStatus;
  await apiRequest(`/shop/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: backendStatus }),
  });
}

export async function requestDeliveryDriverInSupabase(
  _shopId: string,
  orderId: string
): Promise<Delivery> {
  const driversRes = await apiRequest<{
    drivers: Array<{ id: string; full_name: string; phone: string; vehicle_type: string; vehicle_number: string; is_online: number }>;
  }>('/shop/drivers/available');

  const onlineDriver = driversRes.drivers.find((d) => Boolean(d.is_online)) || driversRes.drivers[0];
  if (!onlineDriver) {
    await apiRequest(`/shop/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'ready_for_pickup' }),
    });
    const now = new Date().toISOString();
    return {
      id: `del_${orderId}`,
      order_id: orderId,
      shop_id: _shopId,
      driver_id: null,
      driver_name: null,
      driver_phone: null,
      vehicle_info: null,
      status: 'awaiting_driver',
      pickup_otp: '4829',
      eta_minutes: null,
      distance_km: null,
      assigned_at: null,
      picked_up_at: null,
      delivered_at: null,
      created_at: now,
      updated_at: now,
    };
  }

  const res = await apiRequest<{ order: BackendOrder }>(`/shop/orders/${orderId}/assign-driver`, {
    method: 'POST',
    body: JSON.stringify({ driver_id: onlineDriver.id }),
  });
  return mapOrder(res.order).delivery!;
}

export async function uploadProductImage(_shopId: string, file: File): Promise<string> {
  const formData = new FormData();
  formData.append('files', file);
  const res = await apiRequest<{ urls: string[] }>('/uploads', {
    method: 'POST',
    body: formData,
  });
  return res.urls[0] || '';
}

export function subscribeToShopRealtime(
  _shopId: string,
  onSyncNeeded: () => void
): Socket | null {
  const token = getOwnerToken();
  if (!token) return null;

  const socket = io(API_BASE_URL, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });

  socket.on('order:created', onSyncNeeded);
  socket.on('order:updated', onSyncNeeded);
  socket.on('catalog:updated', onSyncNeeded);
  socket.on('shop:updated', onSyncNeeded);
  socket.on('categories:updated', onSyncNeeded);

  return socket;
}
