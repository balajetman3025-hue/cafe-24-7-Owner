import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Category, Delivery, Order, OrderStatus, Payout, Product, Profile, Shop } from '../types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_ID') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export interface OwnerWorkspacePayload {
  profile: Profile | null;
  shop: Shop | null;
  categories: Category[];
  products: Product[];
  orders: Order[];
  payouts: Payout[];
}

export async function fetchOwnerWorkspace(userId: string): Promise<OwnerWorkspacePayload> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (profileError) throw profileError;

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (shopError) throw shopError;

  if (!shop) {
    return {
      profile: (profile as Profile) ?? null,
      shop: null,
      categories: [],
      products: [],
      orders: [],
      payouts: [],
    };
  }

  const [categoriesRes, productsRes, ordersRes, payoutsRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .eq('shop_id', shop.id)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('products')
      .select('*')
      .eq('shop_id', shop.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('orders')
      .select('*, items:order_items(*), delivery:deliveries(*)')
      .eq('shop_id', shop.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('payouts')
      .select('*')
      .eq('shop_id', shop.id)
      .order('period_end', { ascending: false }),
  ]);

  if (categoriesRes.error) throw categoriesRes.error;
  if (productsRes.error) throw productsRes.error;
  if (ordersRes.error) throw ordersRes.error;
  if (payoutsRes.error) throw payoutsRes.error;

  const normalizedOrders: Order[] = (ordersRes.data ?? []).map((row) => ({
    ...row,
    items: Array.isArray(row.items) ? row.items : [],
    delivery: Array.isArray(row.delivery) ? row.delivery[0] ?? null : row.delivery ?? null,
  }));

  return {
    profile: (profile as Profile) ?? null,
    shop: shop as Shop,
    categories: (categoriesRes.data ?? []) as Category[],
    products: (productsRes.data ?? []) as Product[],
    orders: normalizedOrders,
    payouts: (payoutsRes.data ?? []) as Payout[],
  };
}

export async function createOwnerShop(
  ownerId: string,
  payload: Pick<
    Shop,
    'name' | 'category' | 'address_line' | 'neighbourhood' | 'city' | 'postal_code' | 'phone' | 'currency'
  >
): Promise<Shop> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const slugBase = payload.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  const { data, error } = await supabase
    .from('shops')
    .insert({
      owner_id: ownerId,
      slug,
      ...payload,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Shop;
}

export async function updateShopSettings(shopId: string, patch: Partial<Shop>): Promise<Shop> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase
    .from('shops')
    .update(patch)
    .eq('id', shopId)
    .select('*')
    .single();
  if (error) throw error;
  return data as Shop;
}

export async function upsertProductInSupabase(
  shopId: string,
  product: Omit<Product, 'id' | 'shop_id' | 'created_at' | 'updated_at'> & { id?: string }
): Promise<Product> {
  if (!supabase) throw new Error('Supabase client is not configured.');

  if (product.id) {
    const { id, ...fields } = product;
    const { data, error } = await supabase
      .from('products')
      .update(fields)
      .eq('id', id)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (error) throw error;
    return data as Product;
  }

  const { data, error } = await supabase
    .from('products')
    .insert({ ...product, shop_id: shopId })
    .select('*')
    .single();
  if (error) throw error;
  return data as Product;
}

export async function createCategoryInSupabase(
  shopId: string,
  name: string,
  sortOrder = 0
): Promise<Category> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase
    .from('categories')
    .insert({ shop_id: shopId, name: name.trim(), sort_order: sortOrder })
    .select('*')
    .single();
  if (error) throw error;
  return data as Category;
}

export async function deleteCategoryInSupabase(shopId: string, categoryId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('shop_id', shopId);
  if (error) throw error;
}

export async function deleteProductInSupabase(shopId: string, productId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { error } = await supabase.from('products').delete().eq('id', productId).eq('shop_id', shopId);
  if (error) throw error;
}

export async function updateOrderStatusInSupabase(
  shopId: string,
  orderId: string,
  nextStatus: OrderStatus,
  cancellationReason?: string
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: nextStatus };

  if (nextStatus === 'accepted') patch.accepted_at = now;
  if (nextStatus === 'ready_for_pickup') patch.ready_at = now;
  if (nextStatus === 'delivered') patch.delivered_at = now;
  if (nextStatus === 'cancelled' && cancellationReason) patch.cancellation_reason = cancellationReason;

  const { error } = await supabase.from('orders').update(patch).eq('id', orderId).eq('shop_id', shopId);
  if (error) throw error;

  if (nextStatus === 'ready_for_pickup') {
    await supabase.from('deliveries').upsert(
      {
        order_id: orderId,
        shop_id: shopId,
        status: 'awaiting_driver',
      },
      { onConflict: 'order_id' }
    );
  } else if (nextStatus === 'out_for_delivery') {
    await supabase
      .from('deliveries')
      .update({ status: 'picked_up', picked_up_at: now })
      .eq('order_id', orderId)
      .eq('shop_id', shopId);
  } else if (nextStatus === 'delivered') {
    await supabase
      .from('deliveries')
      .update({ status: 'delivered', delivered_at: now })
      .eq('order_id', orderId)
      .eq('shop_id', shopId);
  }
}

export async function requestDeliveryDriverInSupabase(
  shopId: string,
  orderId: string
): Promise<Delivery> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase
    .from('deliveries')
    .upsert(
      {
        order_id: orderId,
        shop_id: shopId,
        status: 'awaiting_driver',
      },
      { onConflict: 'order_id' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data as Delivery;
}

export async function uploadProductImage(shopId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `${shopId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, { cacheControl: '3600', upsert: false });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export function subscribeToShopRealtime(
  shopId: string,
  onSyncNeeded: () => void
): RealtimeChannel | null {
  if (!supabase) return null;

  const channel = supabase
    .channel(`owner-portal-shop-${shopId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders', filter: `shop_id=eq.${shopId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'deliveries', filter: `shop_id=eq.${shopId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products', filter: `shop_id=eq.${shopId}` },
      onSyncNeeded
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'categories', filter: `shop_id=eq.${shopId}` },
      onSyncNeeded
    )
    .subscribe();

  return channel;
}
