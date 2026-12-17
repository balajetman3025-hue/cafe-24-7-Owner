import { useState } from 'react';
import { Save, UserCheck } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Switch } from '../ui/switch';
import { HyperlocalMap } from '../HyperlocalMap';
import type { CurrencyCode, Profile, Shop } from '../../types/database';

interface StoreSettingsViewProps {
  shop: Shop;
  profile?: Profile;
  onSaveSettings: (patch: Partial<Shop>) => Promise<void>;
  onSaveProfile?: (patch: { full_name: string; phone: string; avatar_url?: string | null }) => Promise<void>;
}

export function StoreSettingsView({ shop, profile, onSaveSettings, onSaveProfile }: StoreSettingsViewProps) {
  const [ownerFullName, setOwnerFullName] = useState(profile?.full_name ?? '');
  const [ownerPhone, setOwnerPhone] = useState(profile?.phone ?? '');
  const [ownerAvatarUrl, setOwnerAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [name, setName] = useState(shop.name);
  const [category, setCategory] = useState(shop.category);
  const [description, setDescription] = useState(shop.description ?? '');
  const [phone, setPhone] = useState(shop.phone ?? '');
  const [addressLine, setAddressLine] = useState(shop.address_line);
  const [neighbourhood, setNeighbourhood] = useState(shop.neighbourhood);
  const [city, setCity] = useState(shop.city);
  const [postalCode, setPostalCode] = useState(shop.postal_code);
  const [currency, setCurrency] = useState<CurrencyCode>(shop.currency);
  const [prepTime, setPrepTime] = useState(String(shop.prep_time_minutes));
  const [radiusKm, setRadiusKm] = useState(String(shop.delivery_radius_km));
  const [minOrder, setMinOrder] = useState(String(shop.min_order_amount));
  const [deliveryFee, setDeliveryFee] = useState(String(shop.delivery_fee));
  const [isOpen, setIsOpen] = useState(shop.is_open);
  const [autoAccept, setAutoAccept] = useState(shop.auto_accept_orders);
  const [latitude, setLatitude] = useState<number>(shop.latitude ?? 12.9716);
  const [longitude, setLongitude] = useState<number>(shop.longitude ?? 77.5946);
  const [saving, setSaving] = useState(false);

  const handleSaveOwnerAccount = async () => {
    if (!onSaveProfile || !ownerFullName.trim() || !ownerPhone.trim()) return;
    setSavingProfile(true);
    try {
      await onSaveProfile({
        full_name: ownerFullName.trim(),
        phone: ownerPhone.trim(),
        avatar_url: ownerAvatarUrl.trim() || null,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        name: name.trim(),
        category: category.trim(),
        description: description.trim() || null,
        phone: phone.trim() || null,
        address_line: addressLine.trim(),
        neighbourhood: neighbourhood.trim(),
        city: city.trim(),
        postal_code: postalCode.trim(),
        latitude,
        longitude,
        currency,
        prep_time_minutes: Math.min(120, Math.max(5, Number(prepTime) || 15)),
        delivery_radius_km: Math.max(0.5, Number(radiusKm) || 4),
        min_order_amount: Math.max(0, Number(minOrder) || 0),
        delivery_fee: Math.max(0, Number(deliveryFee) || 0),
        is_open: isOpen,
        auto_accept_orders: autoAccept,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Store Settings
          </h1>
          <p className="text-sm text-slate-500">
            Configure storefront details, neighbourhood delivery radius, and fulfillment defaults.
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Storefront'}
        </Button>
      </div>

      {/* Owner Account Profile */}
      {profile && (
        <Card>
          <CardHeader className="border-b border-[#E4E6EF] flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Owner Account Profile</CardTitle>
              <CardDescription>
                Your personal owner account details, saved across sessions and synced to Supabase &amp; backend.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={savingProfile || !ownerFullName.trim() || !ownerPhone.trim()}
              onClick={() => void handleSaveOwnerAccount()}
            >
              <UserCheck className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Owner Data'}
            </Button>
          </CardHeader>
          <CardContent className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="owner-name">Owner Full Name</Label>
              <Input
                id="owner-name"
                value={ownerFullName}
                onChange={(e) => setOwnerFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-email">Account Email</Label>
              <Input id="owner-email" value={profile.email} disabled className="bg-slate-50 text-slate-600" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-phone">Mobile Number</Label>
              <Input
                id="owner-phone"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="+91 98450 11223"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="owner-avatar">Profile Photo URL (Optional)</Label>
              <Input
                id="owner-avatar"
                value={ownerAvatarUrl}
                onChange={(e) => setOwnerAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Storefront Identity */}
      <Card>
        <CardHeader className="border-b border-[#E4E6EF]">
          <CardTitle>Storefront Profile</CardTitle>
          <CardDescription>Displayed to shoppers browsing the Cafe 24/7 Customer Portal.</CardDescription>
        </CardHeader>
        <CardContent className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-name">Store Name</Label>
            <Input id="set-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-category">Store Category</Label>
            <Input id="set-category" required value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="set-desc">Store Bio / Tagline</Label>
            <Textarea
              id="set-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-phone">Merchant Phone</Label>
            <Input id="set-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-currency">Display Currency</Label>
            <select
              id="set-currency"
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
        </CardContent>
      </Card>

      {/* Pickup Location */}
      <Card>
        <CardHeader className="border-b border-[#E4E6EF]">
          <CardTitle>Pickup Location &amp; Dispatch Zone</CardTitle>
          <CardDescription>Used by the Cafe 24/7 Driver Portal for shop pickup routing.</CardDescription>
        </CardHeader>
        <CardContent className="pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="set-address">Street Address</Label>
            <Input id="set-address" required value={addressLine} onChange={(e) => setAddressLine(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-neighbourhood">Neighbourhood</Label>
            <Input
              id="set-neighbourhood"
              required
              value={neighbourhood}
              onChange={(e) => setNeighbourhood(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-city">City</Label>
            <Input id="set-city" required value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-postal">Postal Code</Label>
            <Input id="set-postal" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-radius">Delivery Radius (km)</Label>
            <Input
              id="set-radius"
              type="number"
              step="0.5"
              min="0.5"
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 space-y-2 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Storefront Pickup Coordinates</Label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {latitude.toFixed(4)}, {longitude.toFixed(4)}
              </span>
            </div>
            <HyperlocalMap
              interactivePick
              heightClass="h-60"
              shopPoint={{ lat: latitude, lng: longitude, label: name || 'Store Pickup' }}
              onPickLocation={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Operations & Fulfillment Rules */}
      <Card>
        <CardHeader className="border-b border-[#E4E6EF]">
          <CardTitle>Fulfillment &amp; Pricing Rules</CardTitle>
          <CardDescription>Control live availability, prep estimates, and checkout minimums.</CardDescription>
        </CardHeader>
        <CardContent className="pt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-prep">Target Prep Time (min)</Label>
              <Input
                id="set-prep"
                type="number"
                min="5"
                max="120"
                value={prepTime}
                onChange={(e) => setPrepTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-min-order">Minimum Order</Label>
              <Input
                id="set-min-order"
                type="number"
                step="0.5"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-deliv-fee">Standard Delivery Fee</Label>
              <Input
                id="set-deliv-fee"
                type="number"
                step="0.25"
                min="0"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
              />
            </div>
          </div>

          <div className="divide-y divide-[#E4E6EF] rounded-xl border border-[#E4E6EF]">
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-slate-900">Storefront Accepting Orders</p>
                <p className="text-xs text-slate-500">
                  Pause temporarily during rush periods or stock restocks.
                </p>
              </div>
              <Switch checked={isOpen} onCheckedChange={setIsOpen} />
            </div>
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-slate-900">Auto-Accept Paid Orders</p>
                <p className="text-xs text-slate-500">
                  Skip manual pending approval and move new orders straight to packing.
                </p>
              </div>
              <Switch checked={autoAccept} onCheckedChange={setAutoAccept} />
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
