import { useEffect, useMemo, useState } from 'react';
import {
  supabase,
  getFridgeItems,
  addFridgeItem,
  updateFridgeItem,
  deleteFridgeItem,
} from '../services/supabase';
import { useAppStore } from '../store/useAppStore';
import { useToastStore } from '../store/useToastStore';

const KATEGORILER = [
  'Süt Ürünleri',
  'Sebze',
  'Meyve',
  'Et & Balık',
  'Kuru Gıda',
  'Yağ & Sos',
  'Konserve',
  'Diğer',
];

const BIRIMLER = ['adet', 'gram', 'kg', 'litre', 'ml', 'baş'];

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function bandClasses(days) {
  if (days === null || days < 0) return 'border-ink-faint/30 bg-paper-hover';
  if (days <= 3) return 'border-tomato/30 bg-tomato-light';
  return 'border-basil/30 bg-basil-light';
}


/** Ürünün son kullanma tarihini, bakkal etiketi gibi damgalanmış bir rozette gösterir. */
function StampBadge({ days }) {
  if (days === null) {
    return (
      <div className="shrink-0 -rotate-6 w-14 h-14 rounded-full border-2 border-dashed border-ink-faint/50 bg-paper-card flex flex-col items-center justify-center leading-none text-ink-faint">
        <span className="font-mono text-[8px] tracking-wide">SKT</span>
        <span className="font-mono text-[8px] tracking-wide">YOK</span>
      </div>
    );
  }

    const toneClasses =
    days < 0 ? 'border-ink-faint text-ink-faint' : days <= 3 ? 'border-tomato text-tomato' : 'border-basil text-basil-deep';

  let big = String(days);
  let small = 'GÜN';
  if (days < 0) {
    big = '✕';
    small = 'GEÇTİ';
  } else if (days === 0) {
    big = '0';
    small = 'BUGÜN';
  }

  return (
    <div
      className={`shrink-0 -rotate-6 w-14 h-14 rounded-full border-2 border-dashed bg-paper-card flex flex-col items-center justify-center leading-none ${toneClasses}`}
      title={days < 0 ? 'Süresi geçti' : days === 0 ? 'Bugün son gün' : `${days} gün kaldı`}
    >
      <span className="font-mono font-semibold text-lg">{big}</span>
      <span className="font-mono text-[8px] tracking-wide mt-0.5">{small}</span>
    </div>
  );
}

const emptyForm = {
  urun_adi: '',
  miktar: 1,
  birim: 'adet',
  kategori: KATEGORILER[0],
  son_kullanma_tarihi: '',
};

export default function Fridge() {
  const user = useAppStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalItem, setModalItem] = useState(null); // { ...emptyForm } for add, or existing item for edit
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  function loadItems() {
    setLoading(true);
    getFridgeItems(user.id)
      .then(setItems)
      .catch((err) => console.error('Buzdolabı verisi yüklenemedi:', err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

    const expiredCount = useMemo(
    () => items.filter((it) => {
      const d = daysUntil(it.son_kullanma_tarihi);
      return d !== null && d < 0;
    }).length,
    [items]
  );

  const expiringItems = useMemo(
    () => items.filter((it) => {
      const d = daysUntil(it.son_kullanma_tarihi);
      return d !== null && d >= 0 && d <= 3;
    }),
    [items]
  );
  const expiringCount = expiringItems.length;

  async function handleSendExpiryEmail() {
    setSendingEmail(true);
    try {
      const { error } = await supabase.functions.invoke('send-expiry-email', {
        body: { to: user.email, items: expiringItems },
      });
      if (error) throw error;
      addToast('Hatırlatma e-postası gönderildi');
    } catch (err) {
      console.error('E-posta gönderilemedi:', err);
      addToast('E-posta gönderilemedi, tekrar deneyin', 'error');
    } finally {
      setSendingEmail(false);
    }
  }


  const grouped = useMemo(() => {
    const map = {};
    for (const item of items) {
      const key = item.kategori || 'Diğer';
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b, 'tr'));
  }, [items]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        urun_adi: modalItem.urun_adi,
        miktar: Number(modalItem.miktar),
        birim: modalItem.birim,
        kategori: modalItem.kategori,
        son_kullanma_tarihi: modalItem.son_kullanma_tarihi || null,
      };

      if (modalItem.id) {
        const updated = await updateFridgeItem(modalItem.id, payload);
        setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      } else {
        const created = await addFridgeItem(user.id, payload);
        setItems((prev) => [...prev, created]);
      }

      addToast(modalItem.id ? 'Ürün güncellendi' : 'Ürün eklendi');
      setModalItem(null);
    } catch (err) {
      console.error('Ürün kaydedilemedi:', err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setSaving(true);
    try {
      await deleteFridgeItem(user.id, deleteTarget);
      setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      addToast('Ürün silindi');
      setDeleteTarget(null);
    } catch (err) {
      console.error('Ürün silinemedi:', err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-2xl text-ink">Buzdolabı</h1>
        <button
          onClick={() => setModalItem({ ...emptyForm })}
          className="bg-basil hover:bg-basil-deep text-paper-card text-sm font-medium rounded-lg px-4 py-2 transition-colors"
        >
          + Ürün Ekle
        </button>
      </div>

            {(expiredCount > 0 || expiringCount > 0) && (
        <div className="mb-6 space-y-2">
          {expiredCount > 0 && (
            <div className="text-sm text-ink-faint bg-paper-hover border border-ink-faint/25 rounded-lg px-4 py-3">
              {expiredCount} ürünün süresi geçmiş
            </div>
          )}
          {expiringCount > 0 && (
            <div className="flex items-center justify-between gap-3 text-sm text-tomato-deep bg-tomato-light border border-tomato/25 rounded-lg px-4 py-3">
              <span>{expiringCount} ürünün süresi yaklaşıyor</span>
              <button
                onClick={handleSendExpiryEmail}
                disabled={sendingEmail}
                className="shrink-0 text-xs font-medium underline decoration-tomato-deep/40 hover:no-underline disabled:opacity-50"
              >
                {sendingEmail ? 'Gönderiliyor...' : 'E-posta ile hatırlat'}
              </button>
            </div>
          )}
        </div>
      )}


      {loading ? (
        <p className="text-ink-faint">Yükleniyor...</p>
      ) : items.length === 0 ? (
        <div className="bg-paper-card border border-line rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-basil-light text-2xl flex items-center justify-center mx-auto mb-4">
            🧊
          </div>
          <p className="text-ink font-medium mb-1">Buzdolabınız boş</p>
          <p className="text-ink-faint text-sm">Ürün eklemek için sağ üstteki butonu kullanın.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([kategori, groupItems]) => (
            <section key={kategori}>
              <h2 className="flex items-center gap-2 text-xs font-semibold text-ink-soft uppercase tracking-[0.14em] mb-3">
                <span className="w-4 border-t border-line" />
                {kategori}
                <span className="flex-1 border-t border-line" />
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {groupItems.map((item) => {
                  const days = daysUntil(item.son_kullanma_tarihi);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${bandClasses(days)}`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{item.urun_adi}</p>
                        <p className="text-sm text-ink-soft font-mono">
                          {item.miktar} {item.birim}
                        </p>
                        <div className="flex flex-col gap-1 text-xs mt-3">
                          <button
                            onClick={() => setModalItem(item)}
                            className="text-left text-ink-faint hover:text-basil-deep"
                          >
                            Düzenle
                          </button>
                          <button
                            onClick={() => setDeleteTarget(item)}
                            className="text-left text-ink-faint hover:text-tomato"
                          >
                            Sil
                          </button>
                        </div>
                      </div>
                      <StampBadge days={days} />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {modalItem && (
        <div className="fixed inset-0 bg-ink/40 flex items-center justify-center px-4 z-10">
          <div className="w-full max-w-sm bg-paper-card rounded-2xl shadow-lg p-6">
            <h2 className="font-display text-lg text-ink mb-4">
              {modalItem.id ? 'Ürünü Düzenle' : 'Ürün Ekle'}
            </h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-ink-soft mb-1">Ürün Adı</label>
                <input
                  type="text"
                  required
                  value={modalItem.urun_adi}
                  onChange={(e) => setModalItem((f) => ({ ...f, urun_adi: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-ink-soft mb-1">Miktar</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    required
                    value={modalItem.miktar}
                    onChange={(e) => setModalItem((f) => ({ ...f, miktar: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink-soft mb-1">Birim</label>
                  <select
                    value={modalItem.birim}
                    onChange={(e) => setModalItem((f) => ({ ...f, birim: e.target.value }))}
                    className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                  >
                    {BIRIMLER.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-soft mb-1">Kategori</label>
                <select
                  value={modalItem.kategori}
                  onChange={(e) => setModalItem((f) => ({ ...f, kategori: e.target.value }))}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                >
                  {KATEGORILER.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-soft mb-1">Son Kullanma Tarihi</label>
                <input
                  type="date"
                  value={modalItem.son_kullanma_tarihi ?? ''}
                  onChange={(e) =>
                    setModalItem((f) => ({ ...f, son_kullanma_tarihi: e.target.value }))
                  }
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalItem(null)}
                  className="flex-1 text-sm font-medium rounded-lg py-2.5 border border-line text-ink-soft hover:bg-paper-hover"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-basil hover:bg-basil-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg py-2.5 transition-colors"
                >
                  {saving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-ink/40 flex items-center justify-center px-4 z-10">
          <div className="w-full max-w-sm bg-paper-card rounded-2xl shadow-lg p-6">
            <h2 className="font-display text-lg text-ink mb-2">Ürünü sil</h2>
            <p className="text-sm text-ink-soft mb-6">
              "{deleteTarget.urun_adi}" ürününü silmek istediğine emin misin?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 text-sm font-medium rounded-lg py-2.5 border border-line text-ink-soft hover:bg-paper-hover"
              >
                Vazgeç
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="flex-1 bg-tomato hover:bg-tomato-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg py-2.5 transition-colors"
              >
                {saving ? 'Siliniyor...' : 'Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
