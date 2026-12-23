import React, { useState } from 'react';
import type { TaxItem, TaxType, TaxStatus } from '@model/Settings';
import {
  useTaxes,
  useGlobalTaxConfig,
  useCreateTaxMutation,
  useUpdateTaxMutation,
  useDeleteTaxMutation,
  useUpdateGlobalTaxConfigMutation,
  useOutlets,
} from '@domain/hooks';
import { useAuthStore } from '@domain/state/auth-store';
import {
  Receipt,
  Plus,
  Edit2,
  Globe,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Search,
  Check,
  Store,
  Percent,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import {
  Button,
  Card,
  Modal,
  FormInput,
  LoadingState,
  EmptyState,
  CustomSelect,
} from '@presentation/components/ui';

export const TaxesScreen: React.FC = () => {
  const currentOutlet = useAuthStore((state) => state.currentOutlet);
  const { data: outlets = [], isLoading: outletsLoading } = useOutlets();

  // Selected Outlet for filtering & configuring: '' means "Semua Cabang (Global PT)"
  const [chosenOutletId, setChosenOutletId] = useState<string | null>(null);
  // Until the user picks one, follow the active outlet; '' (Semua Cabang) is a valid choice
  const selectedOutletId = chosenOutletId ?? (currentOutlet?.id ?? '');

  const activeOutlet = outlets.find((o) => o.id === selectedOutletId);

  // Queries
  const {
    data: taxes = [],
    isLoading: taxesLoading,
    error: taxesError,
  } = useTaxes(selectedOutletId ? { outletId: selectedOutletId } : undefined);

  const {
    data: globalConfig,
    isLoading: configLoading,
  } = useGlobalTaxConfig(selectedOutletId || undefined);

  // Mutations
  const createTaxMutation = useCreateTaxMutation();
  const updateTaxMutation = useUpdateTaxMutation();
  const deleteTaxMutation = useDeleteTaxMutation();
  const updateGlobalTaxConfigMutation = useUpdateGlobalTaxConfigMutation();

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTax, setEditingTax] = useState<TaxItem | null>(null);
  const [deletingTax, setDeletingTax] = useState<TaxItem | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Service Charge State
  const [serviceChargeRate, setServiceChargeRate] = useState<string>('5');
  const [serviceChargeApplicableTo, setServiceChargeApplicableTo] = useState<'ALL' | 'DINE_IN'>('DINE_IN');

  // Copy globalConfig into the form once per loaded record (render-time sync instead of an effect)
  const [syncedGlobalConfig, setSyncedGlobalConfig] = useState<typeof globalConfig | null>(null);
  if (globalConfig && globalConfig !== syncedGlobalConfig) {
    setSyncedGlobalConfig(globalConfig);
      setServiceChargeRate(String(globalConfig.serviceChargeRate ?? 5));
      setServiceChargeApplicableTo(globalConfig.serviceChargeApplicableTo ?? 'DINE_IN');
  }

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    rate: '11',
    type: 'EXCLUSIVE' as TaxType,
    status: 'ACTIVE' as TaxStatus,
    scope: 'GLOBAL' as 'GLOBAL' | 'OUTLET',
    outletId: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenAdd = () => {
    setEditingTax(null);
    setFormData({
      name: '',
      description: '',
      rate: '11',
      type: 'EXCLUSIVE',
      status: 'ACTIVE',
      scope: selectedOutletId ? 'OUTLET' : 'GLOBAL',
      outletId: selectedOutletId || (outlets[0]?.id || ''),
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tax: TaxItem) => {
    setEditingTax(tax);
    setFormData({
      name: tax.name,
      description: tax.description || '',
      rate: tax.rate.toString(),
      type: tax.type,
      status: tax.status || (tax.isActive ? 'ACTIVE' : 'INACTIVE'),
      scope: tax.isGlobal || !tax.outletId ? 'GLOBAL' : 'OUTLET',
      outletId: tax.outletId || selectedOutletId || (outlets[0]?.id || ''),
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) {
      errors.name = 'Nama pajak wajib diisi';
    }
    const rateNum = parseFloat(formData.rate);
    if (isNaN(rateNum) || rateNum < 0 || rateNum > 100) {
      errors.rate = 'Tarif harus berupa angka antara 0 - 100%';
    }
    if (formData.scope === 'OUTLET' && !formData.outletId) {
      errors.outletId = 'Silakan pilih cabang outlet';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const rate = parseFloat(formData.rate);
    const isGlobalScope = formData.scope === 'GLOBAL';
    const targetOutletId = isGlobalScope ? undefined : formData.outletId;

    try {
      if (editingTax) {
        await updateTaxMutation.mutateAsync({
          id: editingTax.id,
          data: {
            name: formData.name.trim(),
            description: formData.description.trim() || undefined,
            rate,
            type: formData.type,
            status: formData.status,
            isGlobal: isGlobalScope,
            outletId: isGlobalScope ? null : targetOutletId,
          },
        });
        showToast('Pajak berhasil diperbarui');
      } else {
        await createTaxMutation.mutateAsync({
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          rate,
          type: formData.type,
          status: formData.status,
          isGlobal: isGlobalScope,
          outletId: targetOutletId,
        });
        showToast('Pajak baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Terjadi kesalahan saat menyimpan pajak',
        'error'
      );
    }
  };

  const handleDelete = async () => {
    if (!deletingTax) return;
    try {
      await deleteTaxMutation.mutateAsync(deletingTax.id);
      showToast(`Pajak "${deletingTax.name}" berhasil dihapus`);
      setDeletingTax(null);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal menghapus pajak',
        'error'
      );
    }
  };

  const handleToggleCalculation = async (enabled: boolean) => {
    try {
      await updateGlobalTaxConfigMutation.mutateAsync({
        enableTaxCalculation: enabled,
        defaultGlobalTaxId: globalConfig?.defaultGlobalTaxId ?? null,
        serviceChargeEnabled: globalConfig?.serviceChargeEnabled ?? false,
        serviceChargeRate: Number(serviceChargeRate) || 0,
        serviceChargeApplicableTo,
        outletId: selectedOutletId || undefined,
      });
      showToast(
        enabled
          ? `Perhitungan pajak diaktifkan untuk ${activeOutlet ? activeOutlet.name : 'seluruh cabang'}`
          : `Perhitungan pajak dinonaktifkan untuk ${activeOutlet ? activeOutlet.name : 'seluruh cabang'}`
      );
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal memperbarui konfigurasi pajak',
        'error'
      );
    }
  };

  const handleDefaultTaxChange = async (taxId: string) => {
    try {
      await updateGlobalTaxConfigMutation.mutateAsync({
        enableTaxCalculation: globalConfig?.enableTaxCalculation ?? true,
        defaultGlobalTaxId: taxId ? taxId : null,
        serviceChargeEnabled: globalConfig?.serviceChargeEnabled ?? false,
        serviceChargeRate: Number(serviceChargeRate) || 0,
        serviceChargeApplicableTo,
        outletId: selectedOutletId || undefined,
      });
      showToast(`Pajak default ${activeOutlet ? activeOutlet.name : 'global'} berhasil diperbarui`);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal memperbarui pajak default',
        'error'
      );
    }
  };

  const handleToggleServiceCharge = async (enabled: boolean) => {
    try {
      await updateGlobalTaxConfigMutation.mutateAsync({
        enableTaxCalculation: globalConfig?.enableTaxCalculation ?? false,
        defaultGlobalTaxId: globalConfig?.defaultGlobalTaxId ?? null,
        serviceChargeEnabled: enabled,
        serviceChargeRate: Number(serviceChargeRate) || 0,
        serviceChargeApplicableTo,
        outletId: selectedOutletId || undefined,
      });
      showToast(
        enabled
          ? `Biaya layanan (Service Charge) diaktifkan (${serviceChargeRate}%)`
          : 'Biaya layanan (Service Charge) dinonaktifkan'
      );
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal memperbarui biaya layanan',
        'error'
      );
    }
  };

  const handleSaveServiceChargeSettings = async (rateVal?: string, applicableVal?: 'ALL' | 'DINE_IN') => {
    const rate = Number(rateVal ?? serviceChargeRate) || 0;
    const applicable = applicableVal ?? serviceChargeApplicableTo;
    try {
      await updateGlobalTaxConfigMutation.mutateAsync({
        enableTaxCalculation: globalConfig?.enableTaxCalculation ?? false,
        defaultGlobalTaxId: globalConfig?.defaultGlobalTaxId ?? null,
        serviceChargeEnabled: globalConfig?.serviceChargeEnabled ?? false,
        serviceChargeRate: rate,
        serviceChargeApplicableTo: applicable,
        outletId: selectedOutletId || undefined,
      });
      showToast('Pengaturan biaya layanan berhasil disimpan');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal menyimpan pengaturan biaya layanan',
        'error'
      );
    }
  };

  const handleUpdateVoidVerificationMode = async (mode: 'NONE' | 'SELF_PASSWORD' | 'SUPERVISOR_APPROVAL') => {
    try {
      await updateGlobalTaxConfigMutation.mutateAsync({
        enableTaxCalculation: globalConfig?.enableTaxCalculation ?? false,
        defaultGlobalTaxId: globalConfig?.defaultGlobalTaxId ?? null,
        serviceChargeEnabled: globalConfig?.serviceChargeEnabled ?? false,
        serviceChargeRate: Number(serviceChargeRate) || 0,
        serviceChargeApplicableTo: serviceChargeApplicableTo,
        voidVerificationMode: mode,
        outletId: selectedOutletId || undefined,
      });
      showToast('Kebijakan otorisasi void berhasil disimpan');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } }; message?: string };
      showToast(
        error.response?.data?.message || error.message || 'Gagal menyimpan kebijakan void',
        'error'
      );
    }
  };

  // Filtered taxes based on search query
  const filteredTaxes = taxes.filter((t) => {
    const q = searchQuery.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      (t.description && t.description.toLowerCase().includes(q)) ||
      (t.code && t.code.toLowerCase().includes(q))
    );
  });

  const isSaving = createTaxMutation.isPending || updateTaxMutation.isPending;
  const isDeleting = deleteTaxMutation.isPending;
  const isUpdatingConfig = updateGlobalTaxConfigMutation.isPending;
  const isLoading = taxesLoading || configLoading || outletsLoading;

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingState message="Memuat data pengaturan pajak..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`flex items-center gap-2.5 p-4 rounded-xl border text-xs font-semibold shadow-md animate-in fade-in slide-in-from-top-3 duration-200 ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header with Outlet Switcher */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Pengaturan Pajak</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Multi-Outlet
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Kelola tarif pajak dan konfigurasi pemungutan pajak per cabang outlet atau tingkat kebijakan PT.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-3">
          {/* Outlet Switcher Dropdown */}
          <div className="flex items-center gap-2">
            <CustomSelect
              ariaLabel="Pilih Cabang Pajak"
              icon={<Store className="w-4 h-4 text-[#0D5C53]" />}
              value={selectedOutletId}
              onChange={(val) => setChosenOutletId(val)}
              options={[
                { value: '', label: 'Semua Cabang (Global PT)' },
                ...outlets.map((outlet) => ({
                  value: outlet.id,
                  label: outlet.name,
                })),
              ]}
              buttonClassName="bg-slate-50 border-slate-200 text-xs py-2 px-3 rounded-xl font-semibold"
            />
          </div>

          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAdd}
            className="bg-[#0D5C53] hover:bg-[#09423c] text-white shadow-sm"
          >
            + Tambah Pajak
          </Button>
        </div>
      </div>

      {taxesError && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Gagal memuat data dari server. Silakan muat ulang halaman.</span>
        </div>
      )}

      {/* Card 1: Configuration per Selected Outlet or Global */}
      <Card className="border border-slate-200/90 shadow-sm overflow-hidden" padding="none">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0D5C53] flex items-center justify-center border border-teal-100/70">
              {activeOutlet ? <Store className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900">
                  Konfigurasi Pajak & Biaya Layanan: {activeOutlet ? activeOutlet.name : 'Kebijakan Global PT (Semua Cabang)'}
                </h2>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    activeOutlet
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                >
                  {activeOutlet ? 'Khusus Cabang Ini' : 'Berlaku Global'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pemisahan resmi antara Pajak Pemerintah (PBJT / PPN) dan Biaya Layanan (Service Charge) untuk outlet Anda.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* SEKSI 1: PAJAK PEMERINTAH (PBJT / PPN) */}
          <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-4.5 space-y-3">
            <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/60">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200/60 shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">1. Pajak Restoran / Pemerintah (PBJT / PPN)</h3>
                  <p className="text-[11px] text-slate-500">
                    Kewajiban pajak daerah (PBJT 10%) atau PPN (11%). Resto mikro / non-PKP dapat mematikan toggle ini.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={globalConfig?.enableTaxCalculation ?? false}
                  disabled={isUpdatingConfig}
                  onChange={(e) => handleToggleCalculation(e.target.checked)}
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0D5C53]"></div>
              </label>
            </div>

            {globalConfig?.enableTaxCalculation && (
              <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-xs font-semibold text-slate-800">Pajak Standar (Default Tax)</span>
                  <p className="text-[11px] text-slate-500">Tarif master pajak yang otomatis dikenakan pada kasir.</p>
                </div>
                <div className="w-full sm:w-80">
                  <CustomSelect
                    ariaLabel="Pilih Pajak Standar"
                    value={globalConfig?.defaultGlobalTaxId || ''}
                    disabled={isUpdatingConfig}
                    onChange={(val) => handleDefaultTaxChange(val)}
                    options={[
                      { value: '', label: '-- None (Tidak Ada Pajak Default) --' },
                      ...taxes
                        .filter((t) => t.status === 'ACTIVE' || t.isActive)
                        .map((tax) => ({
                          value: tax.id,
                          label: `${tax.name} (${tax.rate}%) - ${tax.type === 'INCLUSIVE' ? 'Inclusive' : 'Exclusive'} ${tax.isGlobal ? '[Global]' : ''}`,
                        })),
                    ]}
                    buttonClassName="w-full bg-slate-50 border-slate-200 text-xs py-2 px-3 rounded-lg font-medium"
                  />
                </div>
              </div>
            )}
          </div>

          {/* SEKSI 2: SERVICE CHARGE (BIAYA LAYANAN RESTO) */}
          <div className="bg-slate-50/70 border border-slate-200/90 rounded-2xl p-4.5 space-y-3">
            <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/60">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/60 shrink-0">
                  <Percent className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">2. Biaya Layanan (Service Charge)</h3>
                  <p className="text-[11px] text-slate-500">
                    Pendapatan internal resto untuk operasional / tips pelayan. Dihitung sebelum pengenaan pajak (UU HKPD).
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={globalConfig?.serviceChargeEnabled ?? false}
                  disabled={isUpdatingConfig}
                  onChange={(e) => handleToggleServiceCharge(e.target.checked)}
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0D5C53]"></div>
              </label>
            </div>

            {globalConfig?.serviceChargeEnabled && (
              <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-slate-200/80">
                <div>
                  <label className="text-xs font-semibold text-slate-800 block mb-1">Persentase Service Charge (%)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={serviceChargeRate}
                      onChange={(e) => setServiceChargeRate(e.target.value)}
                      onBlur={() => handleSaveServiceChargeSettings(serviceChargeRate, serviceChargeApplicableTo)}
                      placeholder="5"
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5C53]/20 focus:border-[#0D5C53]"
                    />
                    <span className="text-xs font-bold text-slate-500">%</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-800 block mb-1">Berlaku Untuk Pesanan</label>
                  <CustomSelect
                    ariaLabel="Pilih Tipe Pesanan Service Charge"
                    value={serviceChargeApplicableTo}
                    disabled={isUpdatingConfig}
                    onChange={(val) => {
                      const typedVal = val as 'ALL' | 'DINE_IN';
                      setServiceChargeApplicableTo(typedVal);
                      handleSaveServiceChargeSettings(serviceChargeRate, typedVal);
                    }}
                    options={[
                      { value: 'DINE_IN', label: 'Hanya Dine-In (Makan di Tempat)' },
                      { value: 'ALL', label: 'Semua Pesanan (Dine-In & Take-Away)' },
                    ]}
                    buttonClassName="w-full bg-slate-50 border-slate-200 text-xs py-2 px-3 rounded-lg font-medium"
                  />
                </div>
              </div>
            )}

            {/* Divider */}
            <div className="border-t border-slate-100 my-4" />

            {/* Void Authorization Policy */}
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#0D5C53] flex items-center justify-center border border-teal-100/60">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-800">Kebijakan Otorisasi Void (Pembatalan Menu)</h3>
                    <p className="text-[11px] text-slate-500">
                      Tentukan tingkat validasi keamanan saat kasir membatalkan menu yang sudah dikirim ke station/kitchen.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Option 1: SUPERVISOR_APPROVAL */}
                <div
                  onClick={() => handleUpdateVoidVerificationMode('SUPERVISOR_APPROVAL')}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    (globalConfig?.voidVerificationMode ?? 'SUPERVISOR_APPROVAL') === 'SUPERVISOR_APPROVAL'
                      ? 'border-[#0D5C53] bg-teal-50/40 ring-1 ring-[#0D5C53]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#0D5C53]" />
                      Otorisasi Atasan
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-[#0D5C53]">
                      Rekomendasi
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Wajib password atasan (Supervisor/Manager/Owner). Sistem mencatat data siapa yang menyetujui.
                  </p>
                </div>

                {/* Option 2: SELF_PASSWORD */}
                <div
                  onClick={() => handleUpdateVoidVerificationMode('SELF_PASSWORD')}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    globalConfig?.voidVerificationMode === 'SELF_PASSWORD'
                      ? 'border-[#0D5C53] bg-teal-50/40 ring-1 ring-[#0D5C53]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-600" />
                      Password Kasir
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Kasir menginput password akun kasirnya sendiri untuk konfirmasi pembatalan menu.
                  </p>
                </div>

                {/* Option 3: NONE */}
                <div
                  onClick={() => handleUpdateVoidVerificationMode('NONE')}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    globalConfig?.voidVerificationMode === 'NONE'
                      ? 'border-[#0D5C53] bg-teal-50/40 ring-1 ring-[#0D5C53]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900">
                      Bebas (Tanpa Password)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Kasir dapat langsung membatalkan menu tanpa verifikasi password apapun.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Card 2: Tax Master List */}
      <Card className="border border-slate-200/90 shadow-sm overflow-hidden" padding="none">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-[#0D5C53] flex items-center justify-center border border-teal-100/70">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daftar Tarif Pajak (Tax Master)</h2>
              <p className="text-xs text-slate-500">
                {activeOutlet
                  ? `Menampilkan tarif pajak yang berlaku untuk outlet ${activeOutlet.name} (termasuk pajak global PT).`
                  : 'Menampilkan seluruh master tarif pajak (kebijakan global PT dan cabang).'}
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama pajak..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50/70 border border-slate-200 rounded-lg text-xs text-slate-700 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D5C53]/20 focus:border-[#0D5C53] transition-all"
            />
          </div>
        </div>

        <div className="p-5">
          {filteredTaxes.length === 0 ? (
            <div className="py-8">
              <EmptyState
                icon={<Receipt className="w-10 h-10 text-slate-300 mx-auto" />}
                title={searchQuery ? 'Tidak ada pajak yang cocok' : 'Belum ada data master pajak'}
                description={
                  searchQuery
                    ? `Tidak ditemukan pajak dengan kata kunci "${searchQuery}".`
                    : 'Tambahkan master pajak untuk mengaktifkan perhitungan pajak pada pesanan POS.'
                }
              />
              {!searchQuery && (
                <div className="text-center mt-4">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="w-4 h-4" />}
                    onClick={handleOpenAdd}
                  >
                    Tambah Pajak Pertama
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTaxes.map((tax) => {
                const isActive = tax.status === 'ACTIVE' || tax.isActive;
                const isGlobalTax = tax.isGlobal || !tax.outletId;
                const outletName = tax.outlet?.name || outlets.find((o) => o.id === tax.outletId)?.name;

                return (
                  <div
                    key={tax.id}
                    className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    {/* Left Details */}
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-teal-50/80 text-[#0D5C53] flex items-center justify-center shrink-0 border border-teal-100/60">
                        <Receipt className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm">{tax.name}</span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>

                          {/* Outlet Scope Badge */}
                          {isGlobalTax ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              <Globe className="w-3 h-3" />
                              Global (Semua Cabang)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <Store className="w-3 h-3" />
                              Cabang: {outletName || 'Khusus Cabang'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {tax.description || 'Standard Tax Rate'}
                        </p>
                      </div>
                    </div>

                    {/* Right Info & Actions */}
                    <div className="flex items-center justify-between sm:justify-end gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      <div className="text-left sm:text-right">
                        <div className="text-base font-bold text-slate-900 tracking-tight">
                          {Number(tax.rate).toFixed(2)}%
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 capitalize">
                          {tax.type === 'INCLUSIVE' ? 'Inclusive' : 'Exclusive'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(tax)}
                          leftIcon={<Edit2 className="w-3.5 h-3.5" />}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Edit
                        </Button>
                        <button
                          onClick={() => setDeletingTax(tax)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors"
                          title="Hapus Pajak"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Add / Edit Tax Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTax ? 'Edit Pajak' : 'Tambah Pajak Baru'}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Nama Pajak"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Contoh: PB1 10% atau PPN 11%"
            error={formErrors.name}
          />

          <FormInput
            label="Deskripsi (Opsional)"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Contoh: Pajak Restoran Daerah"
          />

          <FormInput
            label="Tarif Pajak (%)"
            type="number"
            min="0"
            max="100"
            step="0.01"
            unit="%"
            required
            value={formData.rate}
            onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
            placeholder="10.00"
            error={formErrors.rate}
          />

          {/* Tax Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tipe Perhitungan Pajak <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'EXCLUSIVE' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  formData.type === 'EXCLUSIVE'
                    ? 'border-[#0D5C53] bg-teal-50/50 ring-1 ring-[#0D5C53]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Exclusive</span>
                  {formData.type === 'EXCLUSIVE' && (
                    <Check className="w-4 h-4 text-[#0D5C53]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Ditambahkan di luar harga produk (pada subtotal order).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'INCLUSIVE' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  formData.type === 'INCLUSIVE'
                    ? 'border-[#0D5C53] bg-teal-50/50 ring-1 ring-[#0D5C53]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Inclusive</span>
                  {formData.type === 'INCLUSIVE' && (
                    <Check className="w-4 h-4 text-[#0D5C53]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Harga produk sudah termasuk pajak di dalamnya.
                </p>
              </button>
            </div>
          </div>

          {/* Multi-Outlet Scope Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cakupan Penerapan Pajak <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, scope: 'GLOBAL' })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  formData.scope === 'GLOBAL'
                    ? 'border-[#0D5C53] bg-teal-50/50 ring-1 ring-[#0D5C53]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#0D5C53]" />
                    <span className="text-xs font-bold text-slate-900">Global PT</span>
                  </div>
                  {formData.scope === 'GLOBAL' && <Check className="w-4 h-4 text-[#0D5C53]" />}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Berlaku umum untuk semua cabang outlet PT.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setFormData({
                    ...formData,
                    scope: 'OUTLET',
                    outletId: formData.outletId || selectedOutletId || (outlets[0]?.id || ''),
                  })
                }
                className={`p-3 rounded-xl border text-left transition-all ${
                  formData.scope === 'OUTLET'
                    ? 'border-[#0D5C53] bg-teal-50/50 ring-1 ring-[#0D5C53]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#0D5C53]" />
                    <span className="text-xs font-bold text-slate-900">Khusus Cabang</span>
                  </div>
                  {formData.scope === 'OUTLET' && <Check className="w-4 h-4 text-[#0D5C53]" />}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Hanya berlaku spesifik untuk outlet tertentu.
                </p>
              </button>
            </div>
          </div>

          {/* Outlet Selection when Scope is OUTLET */}
          {formData.scope === 'OUTLET' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pilih Cabang Outlet <span className="text-red-500">*</span>
              </label>
              <CustomSelect
                ariaLabel="Pilih Cabang Outlet"
                value={formData.outletId}
                onChange={(val) => setFormData({ ...formData, outletId: val })}
                options={outlets.map((outlet) => ({
                  value: outlet.id,
                  label: outlet.name,
                }))}
                buttonClassName="w-full bg-white border-slate-200 text-xs py-2 px-3 rounded-lg font-medium"
              />
              {formErrors.outletId && (
                <p className="text-[11px] text-red-500 mt-1">{formErrors.outletId}</p>
              )}
            </div>
          )}

          {/* Status Toggle */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-slate-200/70">
              <div>
                <span className="text-xs font-semibold text-slate-900">Status Aktif</span>
                <p className="text-[11px] text-slate-500">Pajak aktif dapat digunakan saat transaksi penjualan kasir.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={formData.status === 'ACTIVE'}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      status: e.target.checked ? 'ACTIVE' : 'INACTIVE',
                    })
                  }
                />
                <div className="w-10 h-5.5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#0D5C53]"></div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSaving}
              className="bg-[#0D5C53] hover:bg-[#09423c] text-white"
            >
              {isSaving ? 'Menyimpan...' : editingTax ? 'Perbarui Pajak' : 'Simpan Pajak'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingTax)}
        onClose={() => setDeletingTax(null)}
        title="Hapus Master Pajak"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-red-50 text-red-800 text-xs">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <p className="font-semibold">Tindakan ini tidak dapat dibatalkan.</p>
              <p className="mt-0.5 text-red-700">
                Apakah Anda yakin ingin menghapus pajak <strong>"{deletingTax?.name}"</strong> ({deletingTax?.rate}%)?
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingTax(null)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Menghapus...' : 'Ya, Hapus Pajak'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
