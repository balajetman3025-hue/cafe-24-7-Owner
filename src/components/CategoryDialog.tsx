import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import type { Category, Product } from '../types/database';

interface CategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  products: Product[];
  onAddCategory: (name: string) => Promise<Category>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
}

export function CategoryDialog({
  open,
  onOpenChange,
  categories,
  products,
  onAddCategory,
  onDeleteCategory,
}: CategoryDialogProps) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    setErrorMsg(null);

    if (!trimmed) {
      setErrorMsg('Enter a category name.');
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`"${trimmed}" already exists in your catalog.`);
      return;
    }

    setSaving(true);
    try {
      await onAddCategory(trimmed);
      setName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (categoryId: string) => {
    setErrorMsg(null);
    setDeletingId(categoryId);
    try {
      await onDeleteCategory(categoryId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove category.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Store Categories</DialogTitle>
          <DialogDescription>
            Organize your products into aisles or collections for customers browsing Cafe 24/7.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="new-category-name">New Category Name</Label>
            <div className="flex items-center gap-2">
              <Input
                id="new-category-name"
                placeholder="e.g. Organic Snacks"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" />
                {saving ? 'Adding...' : 'Add'}
              </Button>
            </div>
          </div>
        </form>

        <div className="mt-4">
          <p className="text-xs font-medium text-slate-500 mb-2">
            Active Categories ({categories.length})
          </p>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-[#E4E6EF] divide-y divide-[#E4E6EF]">
            {categories.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 text-center">
                No categories created yet. Add your first category above.
              </p>
            ) : (
              categories.map((cat) => {
                const count = products.filter(
                  (p) => p.category_id === cat.id || p.category_name.toLowerCase() === cat.name.toLowerCase()
                ).length;

                return (
                  <div key={cat.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{cat.name}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {count} {count === 1 ? 'product' : 'products'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={count > 0 || deletingId === cat.id}
                      title={
                        count > 0
                          ? 'Move or remove products in this category before deleting'
                          : `Delete ${cat.name}`
                      }
                      aria-label={`Delete ${cat.name}`}
                      onClick={() => handleDelete(cat.id)}
                    >
                      <Trash2
                        className={`h-4 w-4 ${count > 0 ? 'text-slate-300' : 'text-red-600'}`}
                      />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
