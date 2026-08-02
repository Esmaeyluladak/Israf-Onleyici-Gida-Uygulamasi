import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ── AUTH ──────────────────────────────────────────────────────────────────────

export async function signUp(email, password, isim) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;

    const { error: profileError } = await supabase.from('users').insert({
        id: data.user.id,
        isim,
    });
    if (profileError) throw profileError;

    return data;
}


export async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
}

export async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

export async function getSession() {
    const { data } = await supabase.auth.getSession();
    return data.session;
}

// ── KULLANICI PROFİLİ ─────────────────────────────────────────────────────────

export async function getProfile(userId) {
    const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();
    if (error) throw error;
    return data;
}

export async function updateProfile(userId, updates) {
    const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', userId)
        .select()
        .single();
    if (error) throw error;
    return data;
}

// ── BUZDOLABI ─────────────────────────────────────────────────────────────────

export async function getFridgeItems(userId) {
    const { data, error } = await supabase
        .from('fridge_items')
        .select('*')
        .eq('user_id', userId)
        .order('son_kullanma_tarihi', { ascending: true });
    if (error) throw error;
    return data;
}

/** 3 güne kadar bozulacak ürünler */
export async function getExpiringItems(userId) {
    const soon = new Date();
    soon.setDate(soon.getDate() + 3);
    const soonStr = soon.toISOString().split('T')[0];
    const todayStr = new Date().toISOString().split('T')[0];

    const { data, error } = await supabase
        .from('fridge_items')
        .select('*')
        .eq('user_id', userId)
        .gte('son_kullanma_tarihi', todayStr)
        .lte('son_kullanma_tarihi', soonStr)
        .order('son_kullanma_tarihi', { ascending: true });
    if (error) throw error;
    return data;
}

export async function addFridgeItem(userId, item) {
    const { data, error } = await supabase
        .from('fridge_items')
        .insert({ user_id: userId, ...item })
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function updateFridgeItem(itemId, updates) {
    const { data, error } = await supabase
        .from('fridge_items')
        .update(updates)
        .eq('id', itemId)
        .select()
        .single();
    if (error) throw error;
    return data;
}

/** Ürünü buzdolabından siler ve israf_log'a otomatik kayıt düşer.
 *  SKT'si geçmişse "israf_edildi", geçmemişse "tuketildi" olarak işaretlenir. */
export async function deleteFridgeItem(userId, item) {
    const { error } = await supabase
        .from('fridge_items')
        .delete()
        .eq('id', item.id);
    if (error) throw error;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = item.son_kullanma_tarihi
        ? Math.round((new Date(item.son_kullanma_tarihi) - today) / (1000 * 60 * 60 * 24))
        : null;
    const durum = days !== null && days < 0 ? 'israf_edildi' : 'tuketildi';

    const { error: logError } = await supabase.from('israf_log').insert({
        user_id: userId,
        urun_adi: item.urun_adi,
        kategori: item.kategori,
        miktar: item.miktar,
        birim: item.birim,
        durum,
        son_kullanma_tarihi: item.son_kullanma_tarihi,
    });
    if (logError) console.error('İsraf log kaydı oluşturulamadı:', logError);
}


// ── ALIŞVERİŞ LİSTESİ ────────────────────────────────────────────────────────

export async function getShoppingList(userId) {
    const { data, error } = await supabase
        .from('shopping_list')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
    if (error) throw error;
    return data;
}

export async function addShoppingItem(userId, item) {
    const { data, error } = await supabase
        .from('shopping_list')
        .insert({ user_id: userId, ...item })
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function markShoppingItemBought(itemId) {
    const { data, error } = await supabase
        .from('shopping_list')
        .update({ satin_alindi: true })
        .eq('id', itemId)
        .select()
        .single();
    if (error) throw error;
    return data;
}

/** "Satın alındı" işaretini geri alır — ürünü tekrar bekleyenler listesine taşır. */
export async function unmarkShoppingItemBought(itemId) {
    const { data, error } = await supabase
        .from('shopping_list')
        .update({ satin_alindi: false })
        .eq('id', itemId)
        .select()
        .single();
    if (error) throw error;
    return data;
}

export async function deleteShoppingItem(itemId) {
    const { error } = await supabase
        .from('shopping_list')
        .delete()
        .eq('id', itemId);
    if (error) throw error;
}

/** Alışveriş listesindeki bir ürünü "satın alındı" işaretler ve buzdolabına ekler. */
export async function markShoppingItemBoughtAndAddToFridge(userId, item, fridgeDetails = {}) {
    const updated = await markShoppingItemBought(item.id);
    const fridgeItem = await addFridgeItem(userId, {
        urun_adi: item.urun_adi,
        miktar: item.miktar,
        birim: item.birim,
        kategori: fridgeDetails.kategori ?? 'Diğer',
        son_kullanma_tarihi: fridgeDetails.son_kullanma_tarihi ?? null,
    });
    return { updated, fridgeItem };
}


// ── RAPORLAMA ─────────────────────────────────────────────────────────────────

/**
 * Buzdolabı israf riski ve aylık özet raporu (mevcut durum anlık görüntüsü).
 * Not: Şemada silinen/tüketilen ürünlerin geçmişi tutulmadığı için gerçek
 * "zaman içinde israf edilen ürün" analizi yapılamıyor — bu rapor bunun yerine
 * hâlâ dolaptaki, süresi geçmiş/geçmek üzere olan ürünleri israf RİSKİ olarak raporlar.
 */
export async function getFridgeReport(userId) {
    const items = await getFridgeItems(userId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let suresiGecmisUrun = 0;
    let yakindaBozulacakUrun = 0;
    const kategoriDagilimi = {};

    for (const item of items) {
        kategoriDagilimi[item.kategori] = (kategoriDagilimi[item.kategori] ?? 0) + 1;

        if (!item.son_kullanma_tarihi) continue;
        const target = new Date(item.son_kullanma_tarihi);
        const days = Math.round((target - today) / (1000 * 60 * 60 * 24));
        if (days < 0) suresiGecmisUrun++;
        else if (days <= 3) yakindaBozulacakUrun++;
    }

    const buAyBaslangic = new Date(today.getFullYear(), today.getMonth(), 1);
    const buAyEklenenUrun = items.filter((item) => new Date(item.created_at) >= buAyBaslangic).length;

    return {
        toplamUrun: items.length,
        suresiGecmisUrun,
        yakindaBozulacakUrun,
        kategoriDagilimi,
        buAyEklenenUrun,
    };
}

/**
 * Tasarruf istatistiği: alışveriş listesinden planlı şekilde "satın alındı"
 * işaretlenen ürün sayısı. Şemada fiyat bilgisi tutulmadığı için parasal
 * tasarruf hesaplanamıyor — bu sayı, plansız/gereksiz alışverişi önleyen
 * "planlı alışveriş" davranışının bir vekil (proxy) göstergesidir.
 */
export async function getSavingsStats(userId) {
    const shoppingList = await getShoppingList(userId);
    const satinAlinan = shoppingList.filter((item) => item.satin_alindi);

    return {
        planliAlisverisSayisi: satinAlinan.length,
        bekleyenUrunSayisi: shoppingList.length - satinAlinan.length,
    };
}

/** Gerçek tüketim/israf geçmişi — israf_log tablosundan, bu ayki kayıtlara göre. */
export async function getWasteHistory(userId) {
    const { data, error } = await supabase
        .from('israf_log')
        .select('*')
        .eq('user_id', userId)
        .order('silinme_tarihi', { ascending: true });
    if (error) throw error;

    const today = new Date();
    const buAyBaslangic = new Date(today.getFullYear(), today.getMonth(), 1);
    const buAyKayitlar = data.filter((log) => new Date(log.silinme_tarihi) >= buAyBaslangic);

    return {
        buAyTuketilen: buAyKayitlar.filter((log) => log.durum === 'tuketildi').length,
        buAyIsrafEdilen: buAyKayitlar.filter((log) => log.durum === 'israf_edildi').length,
        toplamKayit: data.length,
    };
}
