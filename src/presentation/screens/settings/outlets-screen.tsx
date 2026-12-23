import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Outlet } from '@model/Auth';
import {
  useOutlets,
  useOutletQuota,
  useUpdateOutletMutation,
  useCreateOutletMutation,
  useDeleteOutletMutation,
  useAccess,
} from '@domain/hooks';
import { useAuthStore } from '@domain/state/auth-store';
import { getEmailError, normalizeEmail } from '@domain/utils/validators';
import {
  Building2,
  Save,
  CheckCircle2,
  Plus,
  Phone,
  Mail,
  MapPin,
  Trash2,
  AlertTriangle,
  ArrowRightLeft,
  Wallet,
} from 'lucide-react';
import {
  Button,
  Card,
  FormInput,
  Modal,
  LoadingState,
  toast,
  confirmDialog,
} from '@presentation/components/ui';

export const OutletsScreen: React.FC = () => {
  const navigate = useNavigate();

  // Global auth state
  const currentOutlet = useAuthStore((state) => state.currentOutlet);
  const setCurrentOutlet = useAuthStore((state) => state.setCurrentOutlet);
  const addOutletToSession = useAuthStore((state) => state.addOutlet);
  const removeOutletFromSession = useAuthStore((state) => state.removeOutlet);

  // Queries & Mutations
  const { data: outlets = [], isLoading: loading, refetch } = useOutlets();
  const { data: quota, refetch: refetchQuota } = useOutletQuota();
  const updateOutletMutation = useUpdateOutletMutation();
  const createOutletMutation = useCreateOutletMutation();
  const deleteOutletMutation = useDeleteOutletMutation();
  const { hasAccess } = useAccess();
  const canDeleteOutlet = hasAccess('outlet.delete');

  const maxQuota = quota?.max ?? Math.max(1, outlets.length);
  const usedQuota = quota?.used ?? outlets.length;
  const isQuotaReached = usedQuota >= maxQuota;

  // Selected Outlet for editing
  const [selectedOutletId, setSelectedOutletId] = useState<string>('');
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
  });

  const [remainingBalanceError, setRemainingBalanceError] = useState<{
    outletName: string;
    totalBalance: number;
    accounts: Array<{ id?: string; name: string; type?: string; balance: number }>;
  } | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Create Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newOutletData, setNewOutletData] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
  });

  // Select an outlet and fill the form from it when the outlet list, the selection or the
  // active outlet changes (render-time sync instead of an effect)
  const [syncedFrom, setSyncedFrom] = useState<{
    outlets: Outlet[];
    selectedId: string;
    currentId: string | undefined;
  } | null>(null);
  if (
    outlets.length > 0 &&
    (syncedFrom?.outlets !== outlets ||
      syncedFrom.selectedId !== selectedOutletId ||
      syncedFrom.currentId !== currentOutlet?.id)
  ) {
    const active = outlets.find((o) => o.id === selectedOutletId) ||
      outlets.find((o) => o.id === currentOutlet?.id) ||
      outlets[0];
    setSyncedFrom({ outlets, selectedId: active.id, currentId: currentOutlet?.id });
    setSelectedOutletId(active.id);
    setFormData({
      name: active.name || '',
      address: active.address || '',
      phone: active.phone || '',
      email: active.email || '',
    });
  }

  const handleSelectOutlet = (outlet: Outlet) => {
    setSelectedOutletId(outlet.id);
    setFormData({
      name: outlet.name || '',
      address: outlet.address || '',
      phone: outlet.phone || '',
      email: outlet.email || '',
    });
    setErrors({});
  };

  const validate = () => {
    const err: Record<string, string> = {};
    if (!formData.name.trim()) err.name = 'Outlet name is required';
    const emailError = getEmailError(formData.email);
    if (emailError) err.email = emailError;
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOutletId || !validate()) return;

    try {
      await updateOutletMutation.mutateAsync({
        id: selectedOutletId,
        data: {
          name: formData.name.trim(),
          // null clears the field on the backend
          address: formData.address.trim() || null,
          phone: formData.phone.trim() || null,
          email: normalizeEmail(formData.email) || null,
        },
      });

      // Update current outlet in authStore if editing current outlet
      if (currentOutlet?.id === selectedOutletId) {
        setCurrentOutlet({
          ...currentOutlet,
          name: formData.name.trim(),
          address: formData.address.trim() || undefined,
          phone: formData.phone.trim() || undefined,
          email: normalizeEmail(formData.email) || undefined,
        });
      }

      setSuccessToast('Outlet details updated successfully.');
      setTimeout(() => setSuccessToast(null), 4000);
      refetch();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to update outlet details.'
      );
    }
  };

  const handleCreateNewOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOutletData.name.trim() || getEmailError(newOutletData.email)) return;

    try {
      const created = await createOutletMutation.mutateAsync({
        name: newOutletData.name.trim(),
        address: newOutletData.address.trim() || undefined,
        phone: newOutletData.phone.trim() || undefined,
        email: normalizeEmail(newOutletData.email) || undefined,
      });

      // Make the new outlet usable right away (POS, reports) without signing in again
      addOutletToSession(created);
      setIsAddModalOpen(false);
      setNewOutletData({ name: '', address: '', phone: '', email: '' });
      setSelectedOutletId(created.id);
      setSuccessToast(`New branch "${created.name}" created successfully.`);
      setTimeout(() => setSuccessToast(null), 4000);
      refetch();
      refetchQuota();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to create new outlet.'
      );
    }
  };

  const handleDeleteOutlet = async () => {
    if (!selectedOutletId) return;

    const targetOutlet = outlets.find((o) => o.id === selectedOutletId);
    if (!targetOutlet) return;

    if (outlets.length <= 1) {
      toast.warning('Tidak dapat menghapus cabang terakhir.');
      return;
    }

    const isCurrent = currentOutlet?.id === targetOutlet.id;
    const confirmMessage = isCurrent
      ? `Apakah Anda yakin ingin menghapus cabang "${targetOutlet.name}"? Cabang ini sedang aktif digunakan pada sesi Anda saat ini. Sesi operasional akan otomatis dialihkan ke cabang lain.`
      : `Apakah Anda yakin ingin menghapus cabang "${targetOutlet.name}"? Cabang ini akan dinonaktifkan dan kuota cabang Anda akan dibebaskan.`;

    const confirmed = await confirmDialog({
      title: 'Hapus Cabang',
      message: confirmMessage,
      confirmText: 'Ya, Hapus Cabang',
      cancelText: 'Batal',
      variant: 'danger',
    });

    if (!confirmed) return;

    try {
      await deleteOutletMutation.mutateAsync(targetOutlet.id);
      removeOutletFromSession(targetOutlet.id);

      // Find the next available outlet to switch to
      const remainingOutlets = outlets.filter((o) => o.id !== targetOutlet.id);
      const nextOutlet = remainingOutlets[0];

      if (isCurrent && nextOutlet) {
        setCurrentOutlet(nextOutlet);
      }

      if (nextOutlet) {
        setSelectedOutletId(nextOutlet.id);
        setFormData({
          name: nextOutlet.name || '',
          address: nextOutlet.address || '',
          phone: nextOutlet.phone || '',
          email: nextOutlet.email || '',
        });
      }

      setSuccessToast(`Cabang "${targetOutlet.name}" berhasil dihapus.`);
      setTimeout(() => setSuccessToast(null), 4000);
      refetch();
      refetchQuota();
    } catch (err: unknown) {
      const errData = (err as {
        response?: {
          data?: {
            code?: string;
            message?: string;
            data?: {
              totalBalance?: number;
              accounts?: Array<{ id?: string; name: string; type?: string; balance: number }>;
            };
          };
        };
      })?.response?.data;

      if (errData?.code === 'OUTLET_HAS_REMAINING_BALANCE') {
        setRemainingBalanceError({
          outletName: targetOutlet.name,
          totalBalance: errData.data?.totalBalance || 0,
          accounts: errData.data?.accounts || [],
        });
        return;
      }

      toast.error(
        errData?.message ||
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal menghapus cabang.'
      );
    }
  };

  if (loading && outlets.length === 0) {
    return <LoadingState message="Loading outlet details..." />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2.5 bg-emerald-800 text-white px-4 py-3 rounded-xl shadow-xl text-xs font-medium animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Outlet Identity</h1>
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                isQuotaReached
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-teal-50 text-teal-700 border-teal-200'
              }`}
            >
              Kuota: {usedQuota} / {maxQuota} Cabang
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your business contact details and location.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isQuotaReached ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                toast.warning(
                  `Batas kuota cabang telah tercapai (${usedQuota}/${maxQuota}). Silakan upgrade kuota cabang melalui Agilix Console.`
                )
              }
              leftIcon={<Plus className="w-4 h-4" />}
              className="self-start sm:self-auto rounded-xl border-amber-300 text-amber-700 hover:bg-amber-50"
            >
              Add New Branch
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAddModalOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
              className="self-start sm:self-auto rounded-xl"
            >
              Add New Branch
            </Button>
          )}
        </div>
      </div>

      {/* Multi-Branch Selector Tabs (if multiple outlets exist) */}
      {outlets.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {outlets.map((outlet) => {
            const isSelected = outlet.id === selectedOutletId;
            return (
              <button
                key={outlet.id}
                type="button"
                onClick={() => handleSelectOutlet(outlet)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap border ${
                  isSelected
                    ? 'bg-[#0D5C53] text-white border-[#0D5C53] shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Building2 className={`w-3.5 h-3.5 ${isSelected ? 'text-teal-200' : 'text-slate-400'}`} />
                <span>{outlet.name}</span>
                {outlet.id === currentOutlet?.id && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                      isSelected ? 'bg-teal-800 text-teal-100' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    Current
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Outlet Identity Main Card (Matching Figma Mockup) */}
      {outlets.length === 0 ? (
        <Card padding="lg" className="border-slate-200 shadow-xs text-center py-12 space-y-4">
          <div className="w-14 h-14 bg-teal-50 text-[#0D5C53] rounded-2xl flex items-center justify-center mx-auto border border-teal-100">
            <Building2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">Belum Ada Cabang Terdaftar</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Anda memiliki kuota <strong>{maxQuota} cabang</strong> dari paket Console. Daftarkan cabang pertama Anda untuk mulai operasional POS.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
            className="rounded-xl px-5 py-2 mx-auto bg-[#0D5C53] hover:bg-[#09423C] text-white"
          >
            Buat Cabang Pertama
          </Button>
        </Card>
      ) : (
        <Card padding="lg" className="border-slate-200 shadow-xs">
          <form onSubmit={handleSave} className="space-y-6">
          {/* Outlet Name Field */}
          <div className="space-y-1.5">
            <FormInput
              label="Outlet Name"
              required
              placeholder="e.g. Bistro POS - Downtown"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                if (errors.name) setErrors({ ...errors, name: '' });
              }}
              error={errors.name}
            />
          </div>

          {/* Address Field */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Address
            </label>
            <div className="relative">
              <textarea
                rows={3}
                placeholder="123 Culinary Ave, Suite 400&#10;Metropolis, NY 10001"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D5C53]/20 focus:border-[#0D5C53] transition-all resize-y"
              />
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Will appear on printed customer sales receipts
            </p>
          </div>

          {/* 2-Columns Row: Phone Number & Contact Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <FormInput
                label="Phone Number"
                placeholder="+1 (555) 123-4567"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Phone className="w-3 h-3" /> Branch contact number
              </p>
            </div>

            <div className="space-y-1.5">
              <FormInput
                label="Contact Email"
                type="email"
                placeholder="hello@bistropos.com"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (errors.email) setErrors({ ...errors, email: '' });
                }}
                error={errors.email || getEmailError(formData.email) || undefined}
              />
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Mail className="w-3 h-3" /> Official outlet inquiries email
              </p>
            </div>
          </div>

          {/* Bottom Divider & Action Button */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            {canDeleteOutlet ? (
              outlets.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteOutlet}
                  isLoading={deleteOutletMutation.isPending}
                  leftIcon={<Trash2 className="w-4 h-4 text-rose-500" />}
                  className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition-colors"
                >
                  Delete Branch
                </Button>
              ) : (
                <span className="text-[11px] text-slate-400 italic">
                  Cabang utama tidak dapat dihapus
                </span>
              )
            ) : <div />}

            <Button
              type="submit"
              variant="primary"
              isLoading={updateOutletMutation.isPending}
              disabled={!!getEmailError(formData.email)}
              leftIcon={<Save className="w-4 h-4" />}
              className="bg-[#0D5C53] hover:bg-[#09423C] text-white px-6 py-2.5 rounded-xl font-medium"
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Card>
      )}

      {/* Modal Add New Branch */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Branch / Outlet"
        maxWidth="md"
      >
        <form onSubmit={handleCreateNewOutlet} className="space-y-4 py-1">
          <FormInput
            label="Outlet Name"
            required
            autoFocus
            placeholder="e.g. Bistro POS - Uptown"
            value={newOutletData.name}
            onChange={(e) => setNewOutletData({ ...newOutletData, name: e.target.value })}
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Address</label>
            <textarea
              rows={3}
              placeholder="Branch street address, city, zip code"
              value={newOutletData.address}
              onChange={(e) => setNewOutletData({ ...newOutletData, address: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D5C53]/20 focus:border-[#0D5C53] transition-all resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Phone Number"
              placeholder="+1 (555) 000-0000"
              value={newOutletData.phone}
              onChange={(e) => setNewOutletData({ ...newOutletData, phone: e.target.value })}
            />

            <FormInput
              label="Contact Email"
              type="email"
              placeholder="branch@bistropos.com"
              value={newOutletData.email}
              onChange={(e) => setNewOutletData({ ...newOutletData, email: e.target.value })}
              error={getEmailError(newOutletData.email) ?? undefined}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={createOutletMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createOutletMutation.isPending}
              disabled={!!getEmailError(newOutletData.email)}
              className="bg-[#0D5C53] hover:bg-[#09423C] text-white"
            >
              Create Branch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Warning: Sisa Saldo Kas Terdeteksi */}
      <Modal
        isOpen={!!remainingBalanceError}
        onClose={() => setRemainingBalanceError(null)}
        title="Sisa Saldo Kas Terdeteksi"
        maxWidth="md"
      >
        {remainingBalanceError && (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-semibold">
                  Cabang &ldquo;{remainingBalanceError.outletName}&rdquo; tidak dapat dihapus.
                </p>
                <p className="text-amber-700 leading-relaxed">
                  Masih terdapat akumulasi sisa saldo pada akun kas/keuangan cabang ini sebesar{' '}
                  <strong className="text-amber-900 font-bold">
                    Rp {remainingBalanceError.totalBalance.toLocaleString('id-ID')}
                  </strong>
                  . Untuk keamanan pembukuan dan integritas kas, pindahkan (transfer) saldo tersebut ke akun kas/bank cabang lain terlebih dahulu hingga saldo Rp 0.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Rincian Akun Kas Cabang:</p>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {remainingBalanceError.accounts.map((acc, idx) => (
                  <div
                    key={acc.id || idx}
                    className="p-3 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#0D5C53] shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{acc.name}</p>
                        <p className="text-[10px] text-slate-400 capitalize">
                          {acc.type?.toLowerCase().replace(/_/g, ' ') || 'Akun Keuangan'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">
                        Rp {Number(acc.balance).toLocaleString('id-ID')}
                      </p>
                      <span className="text-[10px] text-amber-700 font-medium bg-amber-100/70 px-1.5 py-0.5 rounded">
                        Perlu Ditransfer
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRemainingBalanceError(null)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setRemainingBalanceError(null);
                  navigate('/finance/accounts');
                }}
                className="bg-[#0D5C53] hover:bg-[#09423C] text-white flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Buka Manajemen Akun Kas
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
