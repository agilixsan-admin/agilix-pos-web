import React, { useState } from 'react';
import type { Table } from '@model/Settings';
import type { Order } from '@model/Order';
import { useAuthStore } from '@domain/state/auth-store';
import { useOutlets, usePosSettings } from '@domain/hooks';
import {
  Plus,
  Utensils,
  Clock,
  Users,
  Search,
  Coffee,
  Layers,
  ArrowUpRight,
  Lock,
  Banknote,
} from 'lucide-react';
import { Button, Badge, LoadingState, EmptyState, CustomOutletSelect, toast } from '@presentation/components/ui';
import type { PosShift } from '@model/Shift';

interface TableFloorViewProps {
  tables: Table[];
  openOrders: Order[];
  loading: boolean;
  currentShift?: PosShift | null;
  onSelectTableForOrder: (table: Table) => void;
  onSelectOpenOrderForPayment: (order: Order) => void;
  onSelectOpenOrderForAppend: (order: Order) => void;
  onNewOrderClick: () => void;
  onOpenShiftClick?: () => void;
  onPettyCashClick?: () => void;
  onCloseShiftClick?: () => void;
}

export const TableFloorView: React.FC<TableFloorViewProps> = ({
  tables,
  openOrders,
  loading,
  currentShift,
  onSelectTableForOrder,
  onSelectOpenOrderForPayment,
  onSelectOpenOrderForAppend,
  onNewOrderClick,
  onOpenShiftClick,
  onPettyCashClick,
  onCloseShiftClick,
}) => {
  const { user, currentOutlet, setCurrentOutlet } = useAuthStore();
  const { data: rawOutlets = [] } = useOutlets();
  const outlets = Array.isArray(rawOutlets) && rawOutlets.length > 0
    ? rawOutlets
    : useAuthStore.getState().outlets || [];
  const effectiveOutlet = currentOutlet || (outlets.length > 0 ? outlets[0] : null);
  const { data: posSettings } = usePosSettings(effectiveOutlet?.id);
  // Remember which logo URL failed, so a new URL gets a fresh try
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const logoError = !!posSettings?.billLogoUrl && failedLogoUrl === posSettings.billLogoUrl;

  const [selectedFloor, setSelectedFloor] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'>('ALL');
  const [searchTable, setSearchTable] = useState<string>('');

  // Dynamically extract unique custom sections from the actual table list in this outlet
  const dynamicSections = Array.from(
    new Set(tables.map((t) => (t.section?.trim() ? t.section.trim() : 'Main Area')))
  );

  // Filter Tables by Search, Status, and Dynamic Section
  const filteredTables = tables.filter((t) => {
    const tableName = t.name || t.tableNumber || '';
    const matchesSearch = tableName.toLowerCase().includes(searchTable.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const tableSec = t.section?.trim() || 'Main Area';
    const matchesFloor = selectedFloor === 'ALL' || tableSec.toLowerCase() === selectedFloor.toLowerCase();
    return matchesSearch && matchesStatus && matchesFloor;
  });

  // Calculate Stats
  const availableCount = tables.filter((t) => t.status === 'AVAILABLE').length;
  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const reservedCount = tables.filter((t) => t.status === 'RESERVED').length;

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-6rem)] overflow-hidden bg-slate-50 dark:bg-slate-900 p-2 sm:p-4 space-y-3 sm:space-y-4">
      {/* Top POS Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white dark:bg-slate-800 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="flex items-center gap-3">
          {posSettings?.billLogoUrl && !logoError ? (
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-xs flex items-center justify-center shrink-0 p-1">
              <img
                src={posSettings.billLogoUrl}
                alt={effectiveOutlet?.name || 'Logo Outlet'}
                className="w-full h-full object-contain"
                onError={() => setFailedLogoUrl(posSettings?.billLogoUrl ?? null)}
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0">
              {effectiveOutlet?.name?.charAt(0) || 'A'}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{effectiveOutlet?.name || 'Belum ada outlet'}</h2>
              {currentShift ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Shift Aktif • {new Date(currentShift.openedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  Shift Belum Dibuka
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kasir: <span className="font-semibold text-slate-700 dark:text-slate-300">{user?.name || user?.email}</span> •{' '}
              {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          {outlets && outlets.length > 1 && (
            <CustomOutletSelect
              outlets={outlets}
              selectedOutletId={effectiveOutlet?.id}
              onSelectOutlet={(found) => setCurrentOutlet(found)}
            />
          )}

          {/* Shift Actions */}
          {currentShift ? (
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowUpRight className="w-4 h-4 text-rose-600" />}
                onClick={onPettyCashClick}
                className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/50"
              >
                Kas Keluar / Beli Bahan
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Lock className="w-4 h-4 text-slate-600 dark:text-slate-400" />}
                onClick={onCloseShiftClick}
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700"
              >
                Tutup Shift
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
              onClick={onOpenShiftClick}
              className="text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border-emerald-300 dark:border-emerald-800"
            >
              Buka Shift
            </Button>
          )}

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              if (!currentShift) {
                toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu untuk memulai pesanan.');
                onOpenShiftClick?.();
                return;
              }
              onNewOrderClick();
            }}
            className="font-bold shadow-md shadow-blue-900/10"
          >
            + Buat Pesanan Baru
          </Button>
        </div>
      </div>

      {/* Shift Not Open Warning Banner */}
      {!currentShift && (
        <div className="bg-amber-500/10 border border-amber-300 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-900">Shift Kasir Belum Dibuka</h4>
              <p className="text-xs text-amber-700">
                Semua transaksi kasir (pembuatan pesanan, pemilihan meja, dan pembayaran) dinonaktifkan sampai shift kasir dibuka.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={onOpenShiftClick}
            leftIcon={<Banknote className="w-4 h-4" />}
            className="bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 shadow-xs w-full sm:w-auto"
          >
            Buka Shift Sekarang
          </Button>
        </div>
      )}

      {/* Main Split Grid: Active Orders Banner & Table Floor Grid */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden">
        {/* Left / Main Floor Grid */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs overflow-hidden">
          {/* Controls Bar */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Dynamic Floor / Section Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  onClick={() => setSelectedFloor('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    selectedFloor === 'ALL'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Semua Area ({tables.length})
                </button>
                {dynamicSections.map((sec) => {
                  const count = tables.filter(
                    (t) => (t.section?.trim() || 'Main Area').toLowerCase() === sec.toLowerCase()
                  ).length;
                  return (
                    <button
                      key={sec}
                      onClick={() => setSelectedFloor(sec)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        selectedFloor.toLowerCase() === sec.toLowerCase()
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sec} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Search */}
              <div className="flex items-center gap-2">
                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari meja..."
                    value={searchTable}
                    onChange={(e) => setSearchTable(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>

            {/* Status Counts Legend */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => setStatusFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === 'ALL'
                    ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Semua ({tables.length})
              </button>
              <button
                onClick={() => setStatusFilter('AVAILABLE')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'AVAILABLE'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Tersedia ({availableCount})
              </button>
              <button
                onClick={() => setStatusFilter('OCCUPIED')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'OCCUPIED'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                Terisi ({occupiedCount})
              </button>
              <button
                onClick={() => setStatusFilter('RESERVED')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'RESERVED'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Reservasi ({reservedCount})
              </button>
            </div>
          </div>

          {/* Tables Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <LoadingState message="Memuat denah meja..." className="h-full" />
            ) : filteredTables.length === 0 ? (
              <EmptyState
                icon={<Utensils className="w-10 h-10 opacity-30 text-slate-400 mx-auto" />}
                title="Tidak Ada Meja Ditemukan"
                description={
                  selectedFloor === 'ALL'
                    ? 'Coba ubah filter status atau kata kunci pencarian.'
                    : `Tidak ada meja pada area "${selectedFloor}".`
                }
                className="h-full"
              />
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5">
                {filteredTables.map((table) => {
                  const clean = (s?: string | null) =>
                    (s || '').toLowerCase().replace(/^(meja\s*)/i, '').trim();

                  const activeOrder = openOrders.find((o) => {
                    if (o.tableId && o.tableId === table.id) return true;
                    if (o.table?.id && o.table.id === table.id) return true;
                    const oNum = clean(
                      o.tableNumber || o.tableName || o.table?.tableNumber || o.table?.name,
                    );
                    const tNum = clean(table.tableNumber || table.name);
                    return Boolean(oNum && tNum && oNum === tNum);
                  });
                  const isOccupied = table.status === 'OCCUPIED' || Boolean(activeOrder);

                  const rawName = table.name || table.tableNumber || '';
                  const displayName = /^meja\s+/i.test(rawName) ? rawName : `Meja ${rawName}`;

                  if (isOccupied && activeOrder) {
                    // Occupied Table Card with Active Order
                    return (
                      <div
                        key={table.id}
                        onClick={() => {
                          if (!currentShift) {
                            toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu.');
                            onOpenShiftClick?.();
                            return;
                          }
                          onSelectOpenOrderForAppend(activeOrder);
                        }}
                        className="bg-gradient-to-br from-blue-700 to-blue-900 dark:from-blue-950 dark:to-slate-900 text-white rounded-2xl p-3.5 flex flex-col justify-between shadow-md hover:shadow-lg transition-all border border-blue-600/50 dark:border-blue-800 cursor-pointer group active:scale-[0.98] min-h-[175px]"
                      >
                        <div className="space-y-1.5">
                          {/* Header: Title & Capacity */}
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-extrabold text-sm text-blue-100 truncate whitespace-nowrap">
                              {displayName}
                            </span>
                            <span className="text-[10px] bg-blue-800/80 dark:bg-blue-900/60 text-blue-200 px-2 py-0.5 rounded-full font-medium flex items-center gap-1 shrink-0 whitespace-nowrap">
                              <Users className="w-2.5 h-2.5" />
                              {table.capacity} Kursi
                            </span>
                          </div>

                          {/* Section Badge */}
                          <div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-200/90 bg-blue-900/50 dark:bg-blue-950/80 px-2 py-0.5 rounded-md whitespace-nowrap">
                              <Layers className="w-2.5 h-2.5 shrink-0" />
                              {table.section || 'Main Area'}
                            </span>
                          </div>

                          {/* Order Details */}
                          <div className="pt-0.5">
                            <div className="text-xs text-white font-semibold truncate">
                              {activeOrder.customerName || 'Tamu Dine-In'}
                            </div>
                            <div className="text-[11px] text-blue-200/80 flex items-center gap-1 mt-0.5 whitespace-nowrap">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {activeOrder.items?.length || 0} Menu •{' '}
                                {activeOrder.createdAt
                                  ? new Date(activeOrder.createdAt).toLocaleTimeString('id-ID', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '-'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Footer: Bill Amount & Action Buttons */}
                        <div className="mt-3 pt-2.5 border-t border-blue-700/70 dark:border-blue-800/60 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[10px] text-blue-200/70 uppercase font-semibold">Total Tagihan</span>
                            <span className="font-extrabold text-white text-xs font-mono">
                              Rp {Number(activeOrder.totalAmount || 0).toLocaleString('id-ID')}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!currentShift) {
                                  toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu.');
                                  onOpenShiftClick?.();
                                  return;
                                }
                                onSelectOpenOrderForAppend(activeOrder);
                              }}
                              className="w-full py-1.5 px-2 bg-blue-800 hover:bg-blue-700 active:bg-blue-900 text-blue-100 rounded-lg text-xs font-bold transition-colors cursor-pointer border border-blue-600/60 text-center flex items-center justify-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              Menu
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!currentShift) {
                                  toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu sebelum melakukan pembayaran.');
                                  onOpenShiftClick?.();
                                  return;
                                }
                                onSelectOpenOrderForPayment(activeOrder);
                              }}
                              className="w-full py-1.5 px-2 bg-white hover:bg-blue-50 active:bg-slate-100 text-[#2563EB] rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs text-center flex items-center justify-center gap-1"
                            >
                              Bayar →
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  if (isOccupied && !activeOrder) {
                    // Table marked OCCUPIED in database but no active order found
                    return (
                      <div
                        key={table.id}
                        className="bg-amber-50 dark:bg-amber-950/30 text-slate-800 dark:text-slate-200 rounded-2xl p-3.5 flex flex-col justify-between border-2 border-amber-300 dark:border-amber-700 shadow-xs min-h-[175px]"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-extrabold text-sm text-slate-800 dark:text-slate-100 truncate whitespace-nowrap">
                              {displayName}
                            </span>
                            <span className="text-[10px] bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                              Terisi
                            </span>
                          </div>

                          <div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-400 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-md whitespace-nowrap">
                              <Layers className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                              {table.section || 'Main Area'}
                            </span>
                          </div>

                          <div className="text-xs text-amber-800 dark:text-amber-400 font-medium pt-0.5">
                            Sedang Digunakan
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between">
                          <span className="text-[10px] text-amber-800 dark:text-amber-400 font-bold flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Terkunci
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                            Tanpa Pesanan Aktif
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // Available or Reserved Table Card
                  const isReserved = table.status === 'RESERVED';

                  return (
                    <div
                      key={table.id}
                      onClick={() => {
                        if (!currentShift) {
                          toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu untuk memilih meja.');
                          onOpenShiftClick?.();
                          return;
                        }
                        if (!isReserved) {
                          onSelectTableForOrder(table);
                        }
                      }}
                      className={`rounded-2xl p-3.5 flex flex-col justify-between transition-all border-2 min-h-[175px] ${
                        isReserved
                          ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50 cursor-not-allowed opacity-80'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-[#2563EB] dark:hover:border-blue-500 hover:shadow-md cursor-pointer group active:scale-[0.98]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        {/* Header: Title & Capacity */}
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-extrabold text-sm text-slate-800 dark:text-slate-100 truncate whitespace-nowrap">
                            {displayName}
                          </span>
                          <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full font-medium flex items-center gap-1 shrink-0 whitespace-nowrap">
                            <Users className="w-2.5 h-2.5" />
                            {table.capacity} Kursi
                          </span>
                        </div>

                        {/* Section Badge */}
                        <div>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md whitespace-nowrap">
                            <Layers className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                            {table.section || 'Main Area'}
                          </span>
                        </div>

                        {/* Subtitle */}
                        <div className="text-xs text-slate-400 dark:text-slate-500 pt-0.5">
                          {isReserved ? 'Meja Dipesan' : 'Siap Digunakan'}
                        </div>
                      </div>

                      {/* Footer: Status & Tap Action */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isReserved
                              ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isReserved ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                          {isReserved ? 'Reservasi' : 'Tersedia'}
                        </span>

                        {!isReserved && (
                          <span className="text-xs text-[#2563EB] dark:text-blue-400 font-bold group-hover:translate-x-0.5 transition-transform flex items-center gap-1 whitespace-nowrap">
                            Pilih Meja <Plus className="w-3 h-3 stroke-[2.5]" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Open Orders / Pesanan Berjalan */}
        <div className="w-full lg:w-80 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs flex flex-col overflow-hidden shrink-0">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm">Pesanan Berjalan</h3>
            </div>
            <Badge variant="warning" size="sm">
              {openOrders.length} Aktif
            </Badge>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {openOrders.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Coffee className="w-10 h-10 opacity-30 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tidak Ada Pesanan Aktif</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                  Semua transaksi telah diselesaikan atau belum ada pesanan baru.
                </p>
              </div>
            ) : (
              openOrders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => onSelectOpenOrderForAppend(order)}
                  className="p-3.5 bg-slate-50 dark:bg-slate-900/60 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 hover:shadow-xs rounded-xl transition-all space-y-2.5 cursor-pointer group active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900 dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                      {order.tableName || order.tableNumber || order.table?.name || order.table?.tableNumber
                        ? `Meja ${order.tableName || order.tableNumber || order.table?.name || order.table?.tableNumber}`
                        : order.orderType === 'TAKE_AWAY'
                        ? 'Take Away'
                        : 'Dine In'}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                      {order.orderNumber || order.id.slice(0, 8)}
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Pelanggan: <span className="font-semibold text-slate-800 dark:text-slate-200">{order.customerName || 'Umum'}</span>
                  </div>

                  {/* Items preview */}
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 bg-white dark:bg-slate-800/70 p-2 rounded-lg border border-slate-100 dark:border-slate-700/60">
                    {order.items?.slice(0, 3).map((item, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="truncate pr-1">{item.quantity}x {item.productName}</span>
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                          Rp {Number(item.subtotal ?? (Number(item.unitPrice || item.price || 0) * item.quantity)).toLocaleString('id-ID')}
                        </span>
                      </div>
                    ))}
                    {(order.items?.length || 0) > 3 && (
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 italic">
                        + {(order.items?.length || 0) - 3} item lainnya...
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block">Total Tagihan</span>
                      <span className="text-xs font-bold text-[#2563EB] dark:text-blue-400">
                        Rp {Number(order.totalAmount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!currentShift) {
                            toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu.');
                            onOpenShiftClick?.();
                            return;
                          }
                          onSelectOpenOrderForAppend(order);
                        }}
                        className="text-[11px] px-2 py-1"
                      >
                        + Menu
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!currentShift) {
                            toast.warning('Shift kasir belum dibuka. Silakan buka shift terlebih dahulu sebelum melakukan pembayaran.');
                            onOpenShiftClick?.();
                            return;
                          }
                          onSelectOpenOrderForPayment(order);
                        }}
                        className="text-[11px] px-2.5 py-1"
                      >
                        Bayar
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
