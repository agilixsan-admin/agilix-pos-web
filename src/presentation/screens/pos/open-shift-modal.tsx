import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Banknote, ShieldAlert, Building2 } from 'lucide-react';
import { Modal, Button, FormField, toast, RupiahInput } from '@presentation/components/ui';
import { useOpenShiftMutation, useFinancialAccounts } from '@domain/hooks/queries';
import { useAuthStore } from '@domain/state/auth-store';
import { useAccess } from '@domain/hooks/use-access';
import { getApiErrorMessage } from '@utils/api-error';

interface OpenShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Active outlet; null when the tenant has no outlet yet. */
  outletId: string | null;
  outletName: string | null;
}

const QUICK_AMOUNTS = [100000, 200000, 300000, 500000];

export const OpenShiftModal: React.FC<OpenShiftModalProps> = ({
  isOpen,
  onClose,
  outletId,
  outletName,
}) => {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const { hasAccess } = useAccess();
  const canManageOutlets = hasAccess('outlet:read');
  const [openingCash, setOpeningCash] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [isManualEdit, setIsManualEdit] = useState<boolean>(false);
  const openShiftMutation = useOpenShiftMutation();

  const { data: financialAccounts } = useFinancialAccounts(outletId ?? undefined);
  const cashDrawerAccount = financialAccounts?.find(
    (acc) => acc.accountType === 'CASH' && (acc.outletId === outletId || !acc.outletId)
  );
  const systemDrawerBalance = Number(cashDrawerAccount?.currentBalance ?? 0);

  useEffect(() => {
    if (isOpen && cashDrawerAccount && !isManualEdit) {
      setOpeningCash(systemDrawerBalance);
    }
  }, [isOpen, cashDrawerAccount, systemDrawerBalance, isManualEdit]);

  const handleOpen = async () => {
    if (!outletId) {
      toast.error('Belum ada outlet aktif. Buat outlet terlebih dahulu.');
      return;
    }
    if (openingCash < 0) {
      toast.error('Modal awal tidak boleh negatif.');
      return;
    }

    try {
      await openShiftMutation.mutateAsync({
        outletId,
        openingCash,
        notes: notes.trim() || undefined,
      });
      toast.success('Shift kasir berhasil dibuka!');
      onClose();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gagal membuka shift kasir.'));
    }
  };

  if (!outletId) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Belum Ada Outlet"
        subtitle="Shift kasir hanya bisa dibuka di sebuah outlet"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="sm" onClick={onClose}>
              Tutup
            </Button>
            {canManageOutlets && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  navigate('/settings/outlets');
                }}
                leftIcon={<Building2 className="w-4 h-4" />}
                className="font-bold"
              >
                Buat Outlet
              </Button>
            )}
          </div>
        }
      >
        <div className="p-4 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800 rounded-xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <Building2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5 leading-relaxed">
            <p className="font-bold text-sm">Akun ini belum memiliki outlet.</p>
            <p>
              Transaksi dan shift kasir selalu tercatat di sebuah outlet (cabang). Buat outlet
              pertama Anda terlebih dahulu, lalu kembali ke halaman Kasir untuk membuka shift.
            </p>
            {!canManageOutlets && (
              <p>Hubungi pemilik atau admin usaha untuk membuat outlet.</p>
            )}
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        // Prevent accidental closing if shift is required, but allow close if needed
        onClose();
      }}
      title="Buka Shift Kasir Baru"
      subtitle="Siapkan modal uang tunai di laci sebelum memulai transaksi"
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="outline" size="sm" onClick={onClose} disabled={openShiftMutation.isPending}>
            Batal
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpen}
            isLoading={openShiftMutation.isPending}
            leftIcon={<Banknote className="w-4 h-4" />}
            className="font-bold"
          >
            Buka Shift Sekarang
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Info Banner */}
        <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs shadow-xs">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-800 dark:text-slate-100">{outletName}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Kasir: <strong className="text-slate-700 dark:text-slate-200">{user?.name || user?.email}</strong>
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-[#2563EB] dark:text-blue-300 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
            Shift Baru
          </span>
        </div>

        {/* Mandatory Shift Notice */}
        <div className="p-3 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Aturan Kasir:</strong> Transaksi pemesanan meja dan pembayaran tidak dapat dilakukan sebelum shift dibuka. Masukkan modal awal laci untuk mengaktifkan POS.
          </p>
        </div>

        {/* Info Saldo Kas Laci di Sistem */}
        <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-800 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Banknote className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Saldo Kas Laci di Sistem (Kas & Bank)</p>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                Rp {systemDrawerBalance.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
          {openingCash !== systemDrawerBalance && (
            <button
              type="button"
              onClick={() => {
                setOpeningCash(systemDrawerBalance);
                setIsManualEdit(false);
              }}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/50 hover:bg-emerald-200 dark:hover:bg-emerald-800/60 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            >
              Samakan
            </button>
          )}
        </div>

        {/* Input Modal Awal */}
        <RupiahInput
          label="Modal Awal Kasir / Float (Rp)"
          required
          value={openingCash}
          onValueChange={(val) => {
            setOpeningCash(val);
            setIsManualEdit(true);
          }}
          placeholder="0"
          className="text-sm font-semibold"
        />

        {/* Quick Amount Suggestion Chips */}
        <div>
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block">
            Pilihan Nominal Cepat:
          </label>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setOpeningCash(amt);
                  setIsManualEdit(true);
                }}
                className={`py-1.5 px-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                  openingCash === amt
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                Rp {(amt / 1000).toLocaleString('id-ID')}rb
              </button>
            ))}
          </div>
        </div>

        {/* Catatan */}
        <FormField label="Catatan Kasir (Opsional)">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Pecahan Rp 50.000 x 4 lembar"
            className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
          />
        </FormField>

        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200/80 dark:border-amber-800 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            Pastikan uang fisik di laci telah dihitung dengan tepat. Selisih kas akan terekam otomatis saat Anda melakukan Tutup Shift.
          </p>
        </div>
      </div>
    </Modal>
  );
};

