import { useState } from 'react';
import { generateRecipesForUser, AIServiceError } from '../services/ai';
import { useAppStore } from '../store/useAppStore';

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
  const [recipes, setRecipes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selected, setSelected] = useState(null);

  async function fetchRecipes(forceNew = false) {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await generateRecipesForUser(user.id, { skipCache: forceNew });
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
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Tarifler</h1>
        {recipes && !loading && (
          <button
            onClick={() => fetchRecipes(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            Başka Öneri
          </button>
        )}
      </div>

      {!recipes && !loading && !errorMsg && (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-purple-50 text-2xl flex items-center justify-center mx-auto mb-4">
            🤖
          </div>
          <p className="text-gray-900 font-medium mb-1">Buzdolabındaki ürünlerden tarif öner</p>
          <p className="text-gray-500 text-sm mb-4">AI, buzdolabındaki malzemelere göre 3 tarif önerecek.</p>
          <button
            onClick={() => fetchRecipes()}
            className="bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            Tarif Öner
          </button>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-gray-200 bg-white p-5 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-3" />
              <div className="h-3 bg-gray-100 rounded w-1/2 mb-2" />
              <div className="h-3 bg-gray-100 rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      {errorMsg && !loading && (
        <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center">
          <p className="text-sm text-red-700 mb-3">{errorMsg}</p>
          <button
            onClick={() => fetchRecipes()}
            className="text-sm font-medium text-red-700 underline hover:no-underline"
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
              className="text-left rounded-2xl border border-gray-200 bg-white p-5 hover:border-purple-300 hover:shadow-sm transition-all"
            >
              <p className="font-medium text-gray-900 mb-2">{r.ad}</p>
              <div className="flex gap-3 text-xs text-gray-500">
                <span>⏱ {r.süre} dk</span>
                <span>🔥 {r.kalori} kcal</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center px-4 z-10">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">{selected.ad}</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-700">
                ✕
              </button>
            </div>

            <div className="flex gap-4 text-sm text-gray-500 mb-4">
              <span>⏱ {selected.süre} dk</span>
              <span>🔥 {selected.kalori} kcal</span>
            </div>

            <h3 className="text-sm font-semibold text-gray-700 mb-2">Malzemeler</h3>
            <ul className="list-disc list-inside text-sm text-gray-600 mb-4 space-y-1">
              {selected.malzeme.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>

            <h3 className="text-sm font-semibold text-gray-700 mb-2">Yapılışı</h3>
            <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1">
              {selected.adımlar.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
