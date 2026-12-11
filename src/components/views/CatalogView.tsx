import { useMemo, useState } from 'react';
import { FolderPlus, Minus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { ProductThumbnail } from '../ProductThumbnail';
import { formatCurrency } from '../../lib/utils';
import type { Category, CurrencyCode, Product } from '../../types/database';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  currency: CurrencyCode;
  onAddProduct: () => void;
  onManageCategories: () => void;
  onEditProduct: (product: Product) => void;
  onToggleAvailability: (productId: string, nextValue: boolean) => Promise<void>;
  onAdjustStock: (productId: string, delta: number) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

export function CatalogView({
  products,
  categories,
  currency,
  onAddProduct,
  onManageCategories,
  onEditProduct,
  onToggleAvailability,
  onAdjustStock,
  onDeleteProduct,
}: CatalogViewProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const categoryTabs = useMemo(() => {
    const set = new Set<string>(categories.map((c) => c.name));
    products.forEach((p) => {
      if (p.category_name) set.add(p.category_name);
    });
    return ['all', ...Array.from(set)];
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category_name !== selectedCategory) return false;
      if (stockFilter === 'low' && !(p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold))
        return false;
      if (stockFilter === 'out' && p.stock_quantity !== 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q)
      );
    });
  }, [products, query, selectedCategory, stockFilter]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteProduct(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Products &amp; Inventory
          </h1>
          <p className="text-sm text-slate-500">
            Manage storefront pricing, shelf stock counts, and real-time item availability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button variant="outline" onClick={onManageCategories}>
            <FolderPlus className="h-4 w-4" />
            Add Category
          </Button>
          <Button onClick={onAddProduct}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E4E6EF] bg-[#F3F4F8] p-1">
            {categoryTabs.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'All Categories' : cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#E4E6EF] bg-[#F3F4F8] p-1">
            {(
              [
                { id: 'all', label: 'All Stock' },
                { id: 'low', label: 'Low Stock' },
                { id: 'out', label: 'Out of Stock' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStockFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  stockFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <Input
            placeholder="Search SKU or product..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Product Table */}
      <div className="rounded-xl border border-[#E4E6EF] bg-white overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">No products match your filter</p>
            <p className="text-xs text-slate-500">
              Add a new product to publish it to the Cafe 24/7 Customer Portal immediately.
            </p>
            <div className="flex items-center justify-center gap-2">
              {(query || selectedCategory !== 'all' || stockFilter !== 'all') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('all');
                    setStockFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              )}
              <Button size="sm" onClick={onAddProduct}>
                Add Product
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6EF] bg-[#F8F9FC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Product</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category · SKU</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Price</th>
                  <th className="py-3 px-4 whitespace-nowrap">Stock Level</th>
                  <th className="py-3 px-4 whitespace-nowrap">Storefront</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EF] text-sm">
                {filteredProducts.map((product) => {
                  const isOut = product.stock_quantity === 0;
                  const isLow =
                    product.stock_quantity > 0 && product.stock_quantity <= product.low_stock_threshold;

                  return (
                    <tr key={product.id} className="hover:bg-[#F8F9FC] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <ProductThumbnail
                            src={product.image_url}
                            alt={product.name}
                            className="h-11 w-11"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[260px]">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500">{product.unit}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800">{product.category_name}</p>
                        <p className="font-mono text-xs text-slate-400">{product.sku}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(product.price, currency)}
                        </span>
                        {product.compare_at_price && (
                          <span className="block text-xs text-slate-400 line-through">
                            {formatCurrency(product.compare_at_price, currency)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease stock for ${product.name}`}
                            onClick={() => onAdjustStock(product.id, -1)}
                            disabled={product.stock_quantity <= 0}
                            className="h-7 w-7 rounded-md border border-[#E4E6EF] bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className={`font-mono text-sm font-semibold w-8 text-center tabular-nums ${
                              isOut
                                ? 'text-red-600'
                                : isLow
                                ? 'text-amber-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {product.stock_quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase stock for ${product.name}`}
                            onClick={() => onAdjustStock(product.id, 1)}
                            className="h-7 w-7 rounded-md border border-[#E4E6EF] bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={product.is_available}
                            onCheckedChange={(checked) => onToggleAvailability(product.id, checked)}
                            aria-label={`Toggle availability for ${product.name}`}
                          />
                          <span className="text-xs text-slate-600">
                            {product.is_available ? 'Live' : 'Hidden'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Edit ${product.name}`}
                            onClick={() => onEditProduct(product)}
                          >
                            <Pencil className="h-4 w-4 text-slate-600" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Delete ${product.name}`}
                            disabled={deletingId === product.id}
                            onClick={() => handleDelete(product.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
