import { addShoppingItem } from './supabase';

const STAPLE_WORDS = new Set(['tuz', 'su', 'yag', 'seker', 'karabiber']);

function normalize(text) {
    return text
        .toLocaleLowerCase('tr')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim();
}

/** Malzeme adı kelime kelime karşılaştırılır (alt-dize eşleşmesi değil) — "tavuk göğsü" "su" ile yanlışlıkla eşleşmesin diye. */
function isStaple(ingredient) {
    const words = normalize(ingredient).split(/\s+/);
    return words.some((word) => STAPLE_WORDS.has(word));
}

/**
 * Tarif malzemelerini buzdolabındaki ürünlerle karşılaştırıp eksik olanları döndürür.
 * Tuz/su/yağ gibi temel mutfak malzemeleri listeye dahil edilmez.
 * @param {string[]} recipeMalzeme - Tarifin malzeme listesi (ai.js'in ürettiği `malzeme` alanı).
 * @param {Array} fridgeItems - Kullanıcının buzdolabı ürünleri ({ urun_adi, ... }).
 * @returns {string[]} Buzdolabında bulunmayan malzeme adları.
 */
export function getMissingIngredients(recipeMalzeme, fridgeItems) {
    const fridgeNames = fridgeItems.map((item) => normalize(item.urun_adi));

    return recipeMalzeme.filter((ingredient) => {
        if (isStaple(ingredient)) return false;
        const normalized = normalize(ingredient);
        return !fridgeNames.some(
            (fridgeName) => fridgeName.includes(normalized) || normalized.includes(fridgeName)
        );
    });
}

/**
 * Eksik malzemeleri kullanıcının alışveriş listesine ekler.
 * @param {string} userId
 * @param {string[]} missingIngredients
 * @returns {Promise<Array>} Eklenen alışveriş listesi kayıtları.
 */
export async function addMissingIngredientsToShoppingList(userId, missingIngredients) {
    const created = [];
    for (const urunAdi of missingIngredients) {
        const item = await addShoppingItem(userId, { urun_adi: urunAdi, miktar: 1, birim: 'adet' });
        created.push(item);
    }
    return created;
}
