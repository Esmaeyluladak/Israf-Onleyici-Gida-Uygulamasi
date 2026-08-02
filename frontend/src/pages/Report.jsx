import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { getFridgeReport, getSavingsStats, getWasteHistory } from '../services/supabase';
import { useAppStore } from '../store/useAppStore';

const CHART_COLORS = ['#33513b', '#c98a25', '#c1442d', '#5f6350', '#8a5d17', '#223528'];

function StatTile({ label, value, tone = 'ink' }) {
  const toneClasses = {
    ink: 'text-ink',
    tomato: 'text-tomato-deep',
    saffron: 'text-saffron-deep',
    basil: 'text-basil-deep',
  };
  return (
    <div className="bg-paper-card border border-line rounded-2xl p-5">
      <p className="text-xs font-semibold text-ink-faint uppercase tracking-[0.14em] mb-1">{label}</p>
      <p className={`font-display text-3xl ${toneClasses[tone]}`}>{value}</p>
    </div>
  );
}

export default function Report() {
  const user = useAppStore((s) => s.user);
  const [report, setReport] = useState(null);
  const [savings, setSavings] = useState(null);
  const [waste, setWaste] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
        Promise.all([getFridgeReport(user.id), getSavingsStats(user.id), getWasteHistory(user.id)])
      .then(([reportData, savingsData, wasteData]) => {
        setReport(reportData);
        setSavings(savingsData);
        setWaste(wasteData);
      })

      .catch((err) => console.error('Rapor yüklenemedi:', err))
      .finally(() => setLoading(false));
  }, [user]);

  if (loading) return <p className="text-ink-faint">Yükleniyor...</p>;
    if (!report || !savings || !waste) {
    return (
      <div className="bg-paper-card border border-line rounded-2xl p-8 text-center">
        <p className="text-ink-faint text-sm">Rapor yüklenemedi.</p>
      </div>
    );
  }

  const kategoriData = Object.entries(report.kategoriDagilimi).map(([kategori, adet]) => ({
    kategori,
    adet,
  }));

  return (
    <div>
      <h1 className="font-display text-2xl text-ink mb-6">Rapor</h1>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatTile label="Toplam Ürün" value={report.toplamUrun} tone="ink" />
        <StatTile label="Süresi Geçmiş" value={report.suresiGecmisUrun} tone="tomato" />
        <StatTile label="Yakında Bozulacak" value={report.yakindaBozulacakUrun} tone="saffron" />
        <StatTile label="Bu Ay Eklenen" value={report.buAyEklenenUrun} tone="basil" />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-8">
        <StatTile label="Bu Ay Tüketilen" value={waste.buAyTuketilen} tone="basil" />
        <StatTile label="Bu Ay İsraf Edilen" value={waste.buAyIsrafEdilen} tone="tomato" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-paper-card border border-line rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-ink-soft uppercase tracking-[0.1em] mb-4">
            Kategoriye Göre Dağılım
          </h2>
          {kategoriData.length === 0 ? (
            <p className="text-ink-faint text-sm">Buzdolabında ürün yok.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={kategoriData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dad6c3" />
                <XAxis dataKey="kategori" tick={{ fontSize: 12, fill: '#5f6350' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#5f6350' }} />
                <Tooltip
                  contentStyle={{ background: '#fbfaf3', border: '1px solid #dad6c3', borderRadius: 8, fontSize: 13 }}
                />
                <Bar dataKey="adet" radius={[6, 6, 0, 0]}>
                  {kategoriData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-paper-card border border-line rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-ink-soft uppercase tracking-[0.1em] mb-4">
            Alışveriş Tasarrufu
          </h2>
          <div className="space-y-4">
            <div>
              <p className="font-display text-3xl text-basil-deep">{savings.planliAlisverisSayisi}</p>
              <p className="text-sm text-ink-faint">planlı alışverişle alınan ürün</p>
            </div>
            <div>
              <p className="font-display text-3xl text-ink">{savings.bekleyenUrunSayisi}</p>
              <p className="text-sm text-ink-faint">alışveriş listesinde bekleyen ürün</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
