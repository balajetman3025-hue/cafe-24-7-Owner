import { useState } from 'react';
import { Check, Copy, Database, Download, Layers, ShieldCheck } from 'lucide-react';
import sqlMigrationRaw from '../../../supabase/migrations/001_zaplocal_schema.sql?raw';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { API_BASE_URL, CUSTOMER_PORTAL_URL, DRIVER_PORTAL_URL } from '../../lib/api';
import { isSupabaseConfigured } from '../../lib/supabase';

export function ArchitectureView() {
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlMigrationRaw);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([sqlMigrationRaw], { type: 'text/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '001_zaplocal_schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Shared Supabase Hub &amp; Schema
          </h1>
          <p className="text-sm text-slate-500">
            One shared PostgreSQL database, Auth, Storage, and Realtime project powering all three Cafe 24/7 repositories.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadSql}>
            <Download className="h-4 w-4" />
            Download SQL
          </Button>
          <Button size="sm" onClick={handleCopySql}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied SQL' : 'Copy Migration SQL'}
          </Button>
        </div>
      </div>

      {/* 3-Repo Architecture Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-violet-300 bg-violet-50/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">1. Cafe 24/7 Owner Portal</CardTitle>
              <span className="text-xs font-semibold text-violet-700">This Repository</span>
            </div>
            <CardDescription>
              Manages `shops`, `categories`, `products`, `orders` fulfillment, `deliveries` OTP handoffs, and `payouts`.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">2. Cafe 24/7 Customer Portal</CardTitle>
              <span className="text-xs text-slate-500">Separate Repo</span>
            </div>
            <CardDescription>
              Reads open `shops` &amp; `products`, writes new `orders` &amp; `order_items`, subscribes to live `deliveries` updates.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">3. Cafe 24/7 Driver Portal</CardTitle>
              <span className="text-xs text-slate-500">Separate Repo</span>
            </div>
            <CardDescription>
              Claims `awaiting_driver` rows in `deliveries`, verifies 4-digit `pickup_otp`, and streams GPS to `driver_locations`.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* Environment & RLS Verification Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-violet-700" />
              Environment Configuration
            </CardTitle>
            <CardDescription>
              Connected to your shared Cafe 24/7 backend API, Socket.IO realtime bus, and Supabase PostgreSQL.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-lg border border-[#E4E6EF] bg-[#F8F9FC] p-3 font-mono text-xs space-y-1 text-slate-700">
              <p>VITE_API_URL=&quot;{API_BASE_URL}&quot;</p>
              <p>VITE_CUSTOMER_URL=&quot;{CUSTOMER_PORTAL_URL}&quot;</p>
              <p>VITE_DRIVER_URL=&quot;{DRIVER_PORTAL_URL}&quot;</p>
            </div>
            <p className="text-xs text-slate-600">
              Connection state:{' '}
              <strong className={isSupabaseConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                {isSupabaseConfigured
                  ? `Connected live to ${API_BASE_URL} (syncing with Customer & Driver portals)`
                  : 'Offline'}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-violet-700" />
              Row Level Security &amp; Realtime
            </CardTitle>
            <CardDescription>
              Included automatically in the migration script below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-600">
            <p className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Owner-scoped policies verify `shops.owner_id = auth.uid()` before any product or order mutation.</span>
            </p>
            <p className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Storage buckets `product-images` and `shop-assets` allow public CDN reads and authenticated owner uploads.</span>
            </p>
            <p className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Realtime publication enabled on `orders`, `deliveries`, `products`, and `driver_locations`.</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* SQL Schema Preview */}
      <Card>
        <CardHeader className="border-b border-[#E4E6EF]">
          <CardTitle>supabase/migrations/001_zaplocal_schema.sql</CardTitle>
          <CardDescription>
            Paste into Supabase SQL Editor and run once for your shared project.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          <pre className="max-h-[420px] overflow-auto p-5 text-xs font-mono leading-relaxed text-slate-800 bg-[#F8F9FC]">
            {sqlMigrationRaw}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
