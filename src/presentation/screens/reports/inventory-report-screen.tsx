import React, { useState, useEffect, useMemo } from 'react';
import {
  ScrollText,
  DollarSign,
  AlertTriangle,
  Store,
  Boxes,
  Package,
} from 'lucide-react';
import { useAuthStore } from '@domain/state/auth-store';
import { useOutlets, useInventoryReport, useDebounce } from '@domain/hooks';
import {
  KpiCard,
  Badge,
  Card,
  SearchInput,
  LoadingState,
  EmptyState,
  CustomSelect,
  NoOutletState,
} from '@presentation/components/ui';
import { useHasNoOutlet } from '@domain/hooks';

export const InventoryReportScreen: React.FC = () => {
  const hasNoOutlet = useHasNoOutlet();
  const user = useAuthStore((state) => state.user);
  const userOutlets = useAuthStore((state) => state.outlets);
  const currentOutlet = useAuthStore((state) => state.currentOutlet);
  const { data: allTenantOutlets = [] } = useOutlets();

  const isSuperAdmin = Boolean(user?.isSuperAdmin);
  const accessibleOutlets = isSuperAdmin ? allTenantOutlets : userOutlets;

  // Super Admin defaults to 'ALL'; restricted user defaults to current outlet or primary assigned outlet
  const defaultOutletId = isSuperAdmin
    ? 'ALL'
    : currentOutlet?.id || accessibleOutlets[0]?.id || '';

  const [selectedOutletId, setSelectedOutletId] = useState<string>(defaultOutletId);

  useEffect(() => {
    if (!isSuperAdmin) {
      if (selectedOutletId === 'ALL' || !accessibleOutlets.some((o) => o.id === selectedOutletId)) {
        setSelectedOutletId(currentOutlet?.id || accessibleOutlets[0]?.id || '');
      }
    }
  }, [isSuperAdmin, currentOutlet, accessibleOutlets, selectedOutletId]);

  const isAllBranches = isSuperAdmin && selectedOutletId === 'ALL';
  const effectiveOutletId = isAllBranches ? undefined : selectedOutletId || undefined;
  const activeBranchName = isAllBranches
    ? 'Semua Cabang'
    : accessibleOutlets.find((o) => o.id === selectedOutletId)?.name || currentOutlet?.name || 'Belum ada outlet';

  const outletOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    if (isSuperAdmin) {
      list.push({ value: 'ALL', label: 'Semua Cabang' });
    }
    accessibleOutlets.forEach((o) => {
      list.push({ value: o.id, label: o.name });
    });
    return list;
  }, [isSuperAdmin, accessibleOutlets]);

  // Search filter
  const [search, setSearch] = useState<string>('');
  const debouncedSearch = useDebounce(search, 300);

  const { data: reportData, isLoading } = useInventoryReport({
    outletId: effectiveOutletId,
    search: debouncedSearch || undefined,
  });

  const summary = reportData?.summary || {
    totalItems: 0,
    lowStockItems: 0,
    totalValuation: 0,
  };

  const items = reportData?.items || [];

  if (hasNoOutlet) {
    return <NoOutletState title="Laporan Inventori & Valuasi Stok" />;
  }

  return (
    <div className="space-y-6 pb-16 max-w-7xl mx-auto">
      {/* Top Header with Multi-Outlet Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <ScrollText className="w-5 h-5 text-[#0D5C53]" />
              Laporan Inventori & Valuasi Stok
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                isAllBranches
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-teal-50 text-[#0D5C53] border-teal-200'
              }`}
            >
              {isAllBranches ? 'Semua Cabang' : activeBranchName}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Analisis nilai aset gudang, ketersediaan stok fisik, dan peringatan stok menipis{' '}
            {isAllBranches ? (
              <strong className="text-slate-700 font-semibold">seluruh cabang</strong>
            ) : (
              <>
                cabang <strong className="text-slate-700 font-semibold">{activeBranchName}</strong>
              </>
            )}
            .
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {/* Outlet Switcher Dropdown */}
          {accessibleOutlets.length > 1 || isSuperAdmin ? (
            <CustomSelect
              icon={<Store className="w-4 h-4 text-[#0D5C53]" />}
              value={selectedOutletId}
              onChange={(val) => setSelectedOutletId(val)}
              options={outletOptions}
            />
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700">
              <Store className="w-4 h-4 text-[#0D5C53]" />
              <span>{activeBranchName}</span>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Memuat valuasi inventori gudang..." className="h-64" />
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard
              title="Total Valuasi Aset Stok"
              value={`Rp ${Number(summary.totalValuation || 0).toLocaleString('id-ID')}`}
              icon={<DollarSign className="w-5 h-5 text-emerald-600" />}
              theme="emerald"
              subtitle="Estimasi nilai modal bahan baku"
            />

            <KpiCard
              title="Total Item Terdata"
              value={`${summary.totalItems || 0} Bahan / Kemasan`}
              icon={<Boxes className="w-5 h-5 text-teal-600" />}
              theme="teal"
              subtitle="Dalam sistem inventory"
            />

            <KpiCard
              title="Peringatan Stok Menipis"
              value={`${summary.lowStockItems || 0} Item Kritis`}
              icon={<AlertTriangle className="w-5 h-5 text-amber-600" />}
              theme="amber"
              subtitle="Perlu re-order / restock segera"
            />
          </div>

          {/* Table Card */}
          <Card padding="none">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#0D5C53]" />
                <h3 className="font-bold text-sm text-slate-900">Daftar Bahan Baku & Valuasi Stok</h3>
              </div>

              <div className="w-full sm:w-72">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Cari bahan atau SKU..."
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Nama Bahan / Item</th>
                    <th className="py-3 px-4">SKU / Kode</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4 text-center">Stok Saat Ini</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Nilai Valuasi Aset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState
                          icon={<ScrollText className="w-8 h-8 opacity-30 mx-auto text-[#0D5C53]" />}
                          title="Item Inventori Tidak Ditemukan"
                          description="Coba sesuaikan kata kunci pencarian atau cabang outlet."
                        />
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {item.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {item.sku || '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {item.category || 'Umum'}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-800">
                          {Number(item.currentStock || 0).toLocaleString('id-ID')} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {item.isLowStock ? (
                            <Badge variant="danger" size="sm" dot>
                              Stok Kritis
                            </Badge>
                          ) : (
                            <Badge variant="success" size="sm" dot>
                              Aman
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#0D5C53]">
                          Rp {Number(item.valuation || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
};
