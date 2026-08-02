import { useEffect, useState } from 'react';
import {
  getShoppingList,
  addShoppingItem,
  unmarkShoppingItemBought,
  markShoppingItemBoughtAndAddToFridge,
  deleteShoppingItem,
} from '../services/supabase';
import { useAppStore } from '../store/useAppStore';
import { useToastStore } from '../store/useToastStore';

const BIRIMLER = ['adet', 'gram', 'kg', 'litre', 'ml', 'baş'];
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

export default function Shopping() {
  const user = useAppStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [urunAdi, setUrunAdi] = useState('');
  const [miktar, setMiktar] = useState(1);
  const [birim, setBirim] = useState('adet');
  const [adding, setAdding] = useState(false);

  const [fridgeModalItem, setFridgeModalItem] = useState(null);
  const [fridgeKategori, setFridgeKategori] = useState(KATEGORILER[0]);
  const [fridgeSkt, setFridgeSkt] = useState('');
  const [savingFridge, setSavingFridge] = useState(false);

  function loadItems() {
    setLoading(true);
    getShoppingList(user.id)
      .then(setItems)
      .catch((err) => console.error('Alışveriş listesi yüklenemedi:', err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function handleAdd(e) {
    e.preventDefault();
    if (!urunAdi.trim()) return;
    setAdding(true);
    try {
      const created = await addShoppingItem(user.id, {
        urun_adi: urunAdi.trim(),
        miktar: Number(miktar),
        birim,
      });
      setItems((prev) => [...prev, created]);
      setUrunAdi('');
      setMiktar(1);
      setBirim('adet');
      addToast('Ürün eklendi');
    } catch (err) {
      console.error('Ürün eklenemedi:', err);
    } finally {
      setAdding(false);
    }
  }

  function handleCheckboxChange(item) {
    if (item.satin_alindi) {
      handleUnmark(item);
    } else {
      setFridgeModalItem(item);
      setFridgeKategori(KATEGORILER[0]);
      setFridgeSkt('');
    }
  }

  async function handleUnmark(item) {
    try {
      const updated = await unmarkShoppingItemBought(item.id);
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
    } catch (err) {
      console.error('Ürün güncellenemedi:', err);
    }
  }

  async function handleConfirmAddToFridge(e) {
    e.preventDefault();
    setSavingFridge(true);
    try {
      const { updated } = await markShoppingItemBoughtAndAddToFridge(user.id, fridgeModalItem, {
        kategori: fridgeKategori,
        son_kullanma_tarihi: fridgeSkt || null,
      });
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      addToast(`${fridgeModalItem.urun_adi} buzdolabına eklendi`);
      setFridgeModalItem(null);
    } catch (err) {
      console.error('Ürün güncellenemedi:', err);
    } finally {
      setSavingFridge(false);
    }
  }

  async function handleDelete(item) {
    try {
      await deleteShoppingItem(item.id);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      addToast('Ürün silindi');
    } catch (err) {
      console.error('Ürün silinemedi:', err);
    }
  }

  const pending = items.filter((it) => !it.satin_alindi);
  const bought = items.filter((it) => it.satin_alindi);

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="font-display text-2xl text-ink mb-6">Alışveriş Listesi</h1>

      <form
        onSubmit={handleAdd}
        className="flex flex-wrap gap-2 mb-6 bg-paper-card border border-line rounded-2xl p-4 shadow-sm"
      >
        <input
          type="text"
          placeholder="Ürün adı"
          value={urunAdi}
          onChange={(e) => setUrunAdi(e.target.value)}
          className="flex-1 min-w-[140px] rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
        />
        <input
          type="number"
          min="0"
          step="0.1"
          value={miktar}
          onChange={(e) => setMiktar(e.target.value)}
          className="w-20 rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
        />
        <select
          value={birim}
          onChange={(e) => setBirim(e.target.value)}
          className="w-24 rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
        >
          {BIRIMLER.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={adding}
          className="w-full sm:w-auto bg-basil hover:bg-basil-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg px-4 py-2 transition-colors"
        >
          Ekle
        </button>
      </form>

      {loading ? (
        <p className="text-ink-faint">Yükleniyor...</p>
      ) : items.length === 0 ? (
        <div className="bg-paper-card border border-line rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-basil-light text-2xl flex items-center justify-center mx-auto mb-4">
            🛒
          </div>
          <p className="text-ink font-medium mb-1">Alışveriş listen boş</p>
          <p className="text-ink-faint text-sm">Yukarıdaki formdan ürün ekleyebilirsin.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {pending.length > 0 && (
            <div className="space-y-2">
              {pending.map((item) => (
                <ShoppingRow
                  key={item.id}
                  item={item}
                  onToggle={() => handleCheckboxChange(item)}
                  onDelete={() => handleDelete(item)}
                />
              ))}
            </div>
          )}

          {bought.length > 0 && (
            <div>
              <h2 className="flex items-center gap-2 text-xs font-semibold text-ink-soft uppercase tracking-[0.14em] mb-2">
                <span className="w-4 border-t border-line" />
                Satın Alındı
                <span className="flex-1 border-t border-line" />
              </h2>
              <div className="space-y-2">
                {bought.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    onToggle={() => handleCheckboxChange(item)}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {fridgeModalItem && (
        <div className="fixed inset-0 bg-ink/40 flex items-center justify-center px-4 z-10">
          <div className="w-full max-w-sm bg-paper-card rounded-2xl shadow-lg p-6">
            <h2 className="font-display text-lg text-ink mb-1">Buzdolabına Ekle</h2>
            <p className="text-sm text-ink-faint mb-4">
              "{fridgeModalItem.urun_adi}" için kategori ve son kullanma tarihini seç.
            </p>
            <form onSubmit={handleConfirmAddToFridge} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-ink-soft mb-1">Kategori</label>
                <select
                  value={fridgeKategori}
                  onChange={(e) => setFridgeKategori(e.target.value)}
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
                  value={fridgeSkt}
                  onChange={(e) => setFridgeSkt(e.target.value)}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-basil"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFridgeModalItem(null)}
                  className="flex-1 text-sm font-medium rounded-lg py-2.5 border border-line text-ink-soft hover:bg-paper-hover"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={savingFridge}
                  className="flex-1 bg-basil hover:bg-basil-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg py-2.5 transition-colors"
                >
                  {savingFridge ? 'Ekleniyor...' : 'Buzdolabına Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ShoppingRow({ item, onToggle, onDelete }) {
  return (
    <div className="flex items-center justify-between bg-paper-card border border-line rounded-xl px-4 py-3">
      <label className="flex items-center gap-3 flex-1 cursor-pointer">
        <input
          type="checkbox"
          checked={item.satin_alindi}
          onChange={onToggle}
          className="w-4 h-4 accent-basil"
        />
        <span className={item.satin_alindi ? 'line-through text-ink-faint' : 'text-ink'}>
          {item.urun_adi} — <span className="font-mono">{item.miktar} {item.birim}</span>
        </span>
      </label>
      <button onClick={onDelete} className="text-xs text-ink-faint hover:text-tomato">
        Sil
      </button>
    </div>
  );
}
