import { useState } from 'react';
import { generateRecipesForUser, AIServiceError } from '../services/ai';
import { getFridgeItems } from '../services/supabase';
import { getMissingIngredients, addMissingIngredientsToShoppingList } from '../services/shopping';
import { useAppStore } from '../store/useAppStore';
import { useToastStore } from '../store/useToastStore';



const ERROR_MESSAGES = {
  TIMEOUT: 'AI yanıt vermedi, tekrar deneyin.',
  EMPTY_RESPONSE: 'Şu an tarif önerisi oluşturulamadı, tekrar deneyin.',
  RATE_LIMIT: 'Çok fazla istek yapıldı, birkaç dakika sonra tekrar deneyin.',
  PARSE_ERROR: 'Tarif önerisi oluşturulamadı, tekrar deneyin.',
  API_ERROR: 'AI servisiyle bağlantı kurulamadı.',
  NETWORK_ERROR: 'İnternet bağlantınızı kontrol edin.',
};

export default function Recipes() {
  const user = useAppStore((s) => s.user);
  const recipes = useAppStore((s) => s.recipes);
  const setRecipes = useAppStore((s) => s.setRecipes);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selected, setSelected] = useState(null);
  const [strictFridgeOnly, setStrictFridgeOnly] = useState(true);
  const [prioritizeExpiring, setPrioritizeExpiring] = useState(true);


    const addToast = useToastStore((s) => s.addToast);
  const [addingMissing, setAddingMissing] = useState(false);

  async function handleAddMissingToShoppingList() {
    setAddingMissing(true);
    try {
      const fridgeItems = await getFridgeItems(user.id);
      const missing = getMissingIngredients(selected.malzeme, fridgeItems);
      if (missing.length === 0) {
        addToast('Eksik malzeme yok, hepsi buzdolabında');
        return;
      }
      await addMissingIngredientsToShoppingList(user.id, missing);
      addToast(`${missing.length} malzeme alışveriş listesine eklendi`);
    } catch (err) {
      console.error('Eksik malzemeler eklenemedi:', err);
      addToast('Eklenemedi, tekrar deneyin', 'error');
    } finally {
      setAddingMissing(false);
    }
  }

    async function fetchRecipes(forceNew = false) {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await generateRecipesForUser(user.id, {
        skipCache: forceNew,
        strictFridgeOnly,
        ...(prioritizeExpiring ? {} : { expiringItems: [] }),
      });
      setRecipes(data);
    } catch (err) {
      console.error('Tarif önerisi alınamadı:', err);
      setErrorMsg(
        err instanceof AIServiceError
          ? ERROR_MESSAGES[err.code] ?? 'Tarif önerisi oluşturulamadı.'
          : 'Beklenmeyen bir hata oluştu.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
            <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-2xl text-ink">Tarifler</h1>
        {recipes && !loading && (
          <button
            onClick={() => fetchRecipes(true)}
            className="bg-basil hover:bg-basil-deep text-paper-card text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            Başka Öneri
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <button
          type="button"
          onClick={() => setStrictFridgeOnly((v) => !v)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            strictFridgeOnly
              ? 'bg-basil-light text-basil-deep border-basil/30'
              : 'bg-paper-card text-ink-faint border-line'
          }`}
        >
          Sadece buzdolabındakileri kullan
        </button>
        <button
          type="button"
          onClick={() => setPrioritizeExpiring((v) => !v)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
            prioritizeExpiring
              ? 'bg-tomato-light text-tomato-deep border-tomato/30'
              : 'bg-paper-card text-ink-faint border-line'
          }`}
        >
          Tarihi yaklaşanları önceliklendir
        </button>
      </div>
      {!recipes && !loading && !errorMsg && (
        <div className="bg-paper-card border border-line rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-basil-light text-2xl flex items-center justify-center mx-auto mb-4">
            🤖
          </div>
          <p className="text-ink font-medium mb-1">Buzdolabındaki ürünlerden tarif öner</p>
          <p className="text-ink-faint text-sm mb-4">AI, buzdolabındaki malzemelere göre 3 tarif önerecek.</p>
          <button
            onClick={() => fetchRecipes()}
            className="bg-basil hover:bg-basil-deep text-paper-card text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            Tarif Öner
          </button>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-line bg-paper-card p-5 animate-pulse">
              <div className="h-4 bg-paper-hover rounded w-3/4 mb-3" />
              <div className="h-3 bg-paper-hover rounded w-1/2 mb-2" />
              <div className="h-3 bg-paper-hover rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      {errorMsg && !loading && (
        <div className="bg-tomato-light border border-tomato/25 rounded-2xl p-6 text-center">
          <p className="text-sm text-tomato-deep mb-3">{errorMsg}</p>
          <button
            onClick={() => fetchRecipes()}
            className="text-sm font-medium text-tomato-deep underline hover:no-underline"
          >
            Tekrar dene
          </button>
        </div>
      )}

      {recipes && !loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map((r, i) => (
            <button
              key={i}
              onClick={() => setSelected(r)}
              className="text-left rounded-2xl border border-line bg-paper-card p-5 hover:border-basil/40 hover:shadow-sm transition-all"
            >
              <p className="font-medium text-ink mb-2">{r.ad}</p>
              <div className="flex gap-3 text-xs text-ink-faint font-mono">
                <span>⏱ {r.süre} dk</span>
                <span>🔥 {r.kalori} kcal</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-ink/40 flex items-center justify-center px-4 z-10">
          <div className="w-full max-w-md bg-paper-card rounded-2xl shadow-lg p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <h2 className="font-display text-lg text-ink">{selected.ad}</h2>
              <button onClick={() => setSelected(null)} className="text-ink-faint hover:text-ink">
                ✕
              </button>
            </div>

            <div className="flex gap-4 text-sm text-ink-faint font-mono mb-4">
              <span>⏱ {selected.süre} dk</span>
              <span>🔥 {selected.kalori} kcal</span>
            </div>

            <h3 className="text-sm font-semibold text-ink-soft mb-2">Malzemeler</h3>
            <ul className="list-disc list-inside text-sm text-ink-soft mb-4 space-y-1">
              {selected.malzeme.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>

            <h3 className="text-sm font-semibold text-ink-soft mb-2">Yapılışı</h3>
            <ol className="list-decimal list-inside text-sm text-ink-soft space-y-1">
              {selected.adımlar.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
                        {!strictFridgeOnly && (
              <button
                onClick={handleAddMissingToShoppingList}
                disabled={addingMissing}
                className="mt-5 w-full bg-basil hover:bg-basil-deep disabled:opacity-50 text-paper-card text-sm font-medium rounded-lg py-2.5 transition-colors"
              >
                {addingMissing ? 'Ekleniyor...' : 'Eksik Malzemeleri Alışveriş Listesine Ekle'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
