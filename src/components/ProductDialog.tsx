import { useEffect, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Switch } from './ui/switch';
import { ProductThumbnail } from './ProductThumbnail';
import { isSupabaseConfigured, uploadProductImage } from '../lib/supabase';
import type { Category, Product } from '../types/database';

interface ProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shopId: string;
  initialProduct: Product | null;
  categories: Category[];
  onAddCategory: (name: string) => Promise<Category>;
  onSave: (
    payload: Omit<Product, 'id' | 'shop_id' | 'created_at' | 'updated_at'> & { id?: string }
  ) => Promise<void>;
}

export function ProductDialog({
  open,
  onOpenChange,
  shopId,
  initialProduct,
  categories,
  onAddCategory,
  onSave,
}: ProductDialogProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryName, setCategoryName] = useState('Fresh Produce');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [unit, setUnit] = useState('each');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('15');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setCreatingCategory(false);
    setNewCategoryName('');
    if (initialProduct) {
      setName(initialProduct.name);
      setSku(initialProduct.sku);
      setCategoryName(initialProduct.category_name);
      setUnit(initialProduct.unit);
      setPrice(String(initialProduct.price));
      setCompareAtPrice(initialProduct.compare_at_price ? String(initialProduct.compare_at_price) : '');
      setStockQuantity(String(initialProduct.stock_quantity));
      setLowStockThreshold(String(initialProduct.low_stock_threshold));
      setDescription(initialProduct.description ?? '');
      setImageUrl(initialProduct.image_url);
      setIsAvailable(initialProduct.is_available);
    } else {
      setName('');
      setSku(`ZPL-${Math.floor(100 + Math.random() * 900)}`);
      setCategoryName(categories[0]?.name || 'Fresh Produce');
      setUnit('each');
      setPrice('');
      setCompareAtPrice('');
      setStockQuantity('20');
      setLowStockThreshold('5');
      setDescription('');
      setImageUrl(null);
      setIsAvailable(true);
    }
  }, [open, initialProduct, categories]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      if (isSupabaseConfigured) {
        const publicUrl = await uploadProductImage(shopId, file);
        setImageUrl(publicUrl);
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setImageUrl(reader.result);
          }
        };
        reader.readAsDataURL(file);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsedPrice = Number(price);
    const parsedCompare = compareAtPrice.trim() ? Number(compareAtPrice) : null;
    const parsedStock = Math.max(0, Math.floor(Number(stockQuantity) || 0));
    const parsedThreshold = Math.max(1, Math.floor(Number(lowStockThreshold) || 5));

    if (!name.trim()) {
      setErrorMsg('Product name is required.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setErrorMsg('Enter a valid non-negative price.');
      return;
    }

    setSaving(true);
    try {
      const matchedCategory = categories.find(
        (c) => c.name.toLowerCase() === categoryName.trim().toLowerCase()
      );
      await onSave({
        id: initialProduct?.id,
        category_id: matchedCategory?.id ?? initialProduct?.category_id ?? null,
        category_name: categoryName.trim() || 'General',
        sku: sku.trim() || 'ZPL-SKU',
        name: name.trim(),
        description: description.trim() || null,
        unit: unit.trim() || 'each',
        price: parsedPrice,
        compare_at_price: parsedCompare,
        stock_quantity: parsedStock,
        low_stock_threshold: parsedThreshold,
        image_url: imageUrl,
        is_available: isAvailable,
      });
      onOpenChange(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{initialProduct ? 'Edit Catalog Item' : 'Add New Product'}</DialogTitle>
          <DialogDescription>
            Changes sync immediately to your Cafe 24/7 customer storefront catalog.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Product Photo Upload */}
          <div className="flex items-center gap-4 rounded-xl border border-[#E4E6EF] bg-[#F8F9FC] p-3.5">
            <ProductThumbnail src={imageUrl} alt={name || 'Product preview'} className="h-16 w-16" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900">Product Image</p>
              <p className="text-xs text-slate-500">
                {isSupabaseConfigured
                  ? 'Uploads directly to Supabase Storage (product-images bucket).'
                  : 'Preview image attaches locally until Supabase Storage is connected.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E6EF] bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handleImageUpload}
                disabled={uploading}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="prod-name">Product Title</Label>
              <Input
                id="prod-name"
                required
                placeholder="e.g. Organic Hass Avocados"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="prod-category">Category</Label>
                {!creatingCategory && (
                  <button
                    type="button"
                    onClick={() => setCreatingCategory(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B21B6] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    New Category
                  </button>
                )}
              </div>

              {creatingCategory ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    id="prod-category"
                    placeholder="Category name..."
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={addingCategory || !newCategoryName.trim()}
                    onClick={async () => {
                      const trimmed = newCategoryName.trim();
                      if (!trimmed) return;
                      setErrorMsg(null);
                      setAddingCategory(true);
                      try {
                        const created = await onAddCategory(trimmed);
                        setCategoryName(created.name);
                        setCreatingCategory(false);
                        setNewCategoryName('');
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Unable to add category.');
                      } finally {
                        setAddingCategory(false);
                      }
                    }}
                  >
                    {addingCategory ? '...' : 'Add'}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Cancel new category"
                    onClick={() => {
                      setCreatingCategory(false);
                      setNewCategoryName('');
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <select
                  id="prod-category"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-[#E4E6EF] bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                  {categoryName && !categories.some((c) => c.name === categoryName) && (
                    <option value={categoryName}>{categoryName}</option>
                  )}
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU</Label>
              <Input id="prod-sku" value={sku} onChange={(e) => setSku(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-price">Selling Price</Label>
              <Input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="14.50"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-compare">Compare-At Price (Optional)</Label>
              <Input
                id="prod-compare"
                type="number"
                step="0.01"
                min="0"
                placeholder="17.00"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-unit">Pack / Unit Size</Label>
              <Input
                id="prod-unit"
                placeholder="500 g pack"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-stock">Stock Qty</Label>
                <Input
                  id="prod-stock"
                  type="number"
                  min="0"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-threshold">Low Alert</Label>
                <Input
                  id="prod-threshold"
                  type="number"
                  min="1"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                placeholder="Fresh details customers see before tapping Add to Cart..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E4E6EF] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Visible in Customer Storefront</p>
              <p className="text-xs text-slate-500">
                Toggle off to temporarily hide this item without deleting stock history.
              </p>
            </div>
            <Switch checked={isAvailable} onCheckedChange={setIsAvailable} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving ? 'Saving...' : initialProduct ? 'Save Changes' : 'Publish Product'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
