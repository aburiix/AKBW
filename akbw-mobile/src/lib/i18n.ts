import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useCallback } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Ilova tillari — sayt bilan bir xil: uz (asosiy), ru, en.
 * Kalit = o'zbekcha matn; tarjima topilmasa o'zbekchasi chiqadi.
 * {n} kabi o'rinlar vars bilan to'ldiriladi: t('{n} ta mahsulot', { n: 5 }).
 */
export type Lang = 'uz' | 'ru' | 'en';

export const LANGS: { id: Lang; title: string }[] = [
  { id: 'uz', title: 'Özbekça' },
  { id: 'ru', title: 'Русский' },
  { id: 'en', title: 'English' },
];

function deviceLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode;
    // Asosiy bozor — O'zbekiston: telefon ruscha bo'lsa ruscha, qolgan hollarda o'zbekcha.
    // Inglizchani foydalanuvchi Profil → Til'dan o'zi tanlaydi.
    if (code === 'ru') return 'ru';
  } catch {
    // e'tiborsiz
  }
  return 'uz';
}

export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>()(
  persist((set) => ({ lang: deviceLang(), setLang: (lang) => set({ lang }) }), {
    name: 'akbw.lang',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

type Dict = Record<string, { ru: string; en: string }>;

const D: Dict = {
  // brendlar
  'AKBW · Hamkorlar': { ru: 'AKBW · Партнёры', en: 'AKBW · Partners' },
  'Barchasi': { ru: 'Все', en: 'All' },
  'Brendlar': { ru: 'Бренды', en: 'Brands' },
  'BRENDLAR': { ru: 'БРЕНДЫ', en: 'BRANDS' },
  '{n} mahsulot': { ru: '{n} товаров', en: '{n} products' },
  'Ommabop': { ru: 'Популярные', en: 'Popular' },
  'A — Z': { ru: 'А — Я', en: 'A — Z' },
  "AKBW'da sotayotgan brendlar va ularning kiyimlari": { ru: 'Бренды, которые продают на AKBW, и их одежда', en: 'Brands selling on AKBW and their clothing' },
  'Brend nomini qidiring': { ru: 'Поиск бренда', en: 'Search brands' },
  'Brend topilmadi': { ru: 'Бренд не найден', en: 'Brand not found' },
  'AKBW hamkori': { ru: 'Партнёр AKBW', en: 'AKBW partner' },
  'Mahsulot': { ru: 'Товары', en: 'Products' },
  '{n} sharh': { ru: '{n} отзывов', en: '{n} reviews' },
  'Baholanmagan': { ru: 'Нет оценок', en: 'Not rated' },
  "AKBW'da": { ru: 'На AKBW с', en: 'On AKBW since' },
  "Hozircha sotuvda mahsulot yo'q": { ru: 'Пока нет товаров в продаже', en: 'No products on sale yet' },
  "Ko'proq ko'rish": { ru: 'Показать ещё', en: 'Show more' },
  'Brend sahifasi': { ru: 'Страница бренда', en: 'Brand page' },
  'Rasmiy brend': { ru: 'Официальный бренд', en: 'Official brand' },
  'Jismoniy shaxs': { ru: 'Частное лицо', en: 'Private seller' },

  // menyu va sarlavhalar
  ASOSIY: { ru: 'ГЛАВНАЯ', en: 'HOME' },
  KATALOG: { ru: 'КАТАЛОГ', en: 'CATALOG' },
  SAVAT: { ru: 'КОРЗИНА', en: 'CART' },
  PROFIL: { ru: 'ПРОФИЛЬ', en: 'PROFILE' },
  CHAT: { ru: 'ЧАТ', en: 'CHAT' },
  'AKBW CHAT': { ru: 'ЧАТ AKBW', en: 'AKBW CHAT' },
  Operator: { ru: 'Оператор', en: 'Operator' },
  '{name} · AKBW operatori': { ru: '{name} · оператор AKBW', en: '{name} · AKBW operator' },
  'Operator kutilmoqda · tez orada shu yerda javob beradi': { ru: 'Ждём оператора · скоро ответит здесь', en: 'Waiting for an operator · they will reply here soon' },
  'Operator suhbatda': { ru: 'Оператор в чате', en: 'Operator in chat' },
  "Savol yozing — AKBW operatori shu yerda javob beradi.": { ru: 'Напишите вопрос — оператор AKBW ответит здесь.', en: 'Write your question — an AKBW operator will reply here.' },
  "Avval AI javob beradi, kerak bo'lsa AKBW operatori shu yerning o'zida qo'shiladi.": { ru: 'Сначала отвечает AI, при необходимости оператор AKBW подключится прямо здесь.', en: 'The AI answers first; if needed, an AKBW operator joins right here.' },
  "Savol berish": { ru: 'Задать вопрос', en: 'Ask a question' },
  "Shu mahsulot haqida savolim bor": { ru: 'У меня вопрос об этом товаре', en: 'I have a question about this product' },
  KIRISH: { ru: 'ВХОД', en: 'SIGN IN' },
  'BUYURTMA BERISH': { ru: 'ОФОРМЛЕНИЕ', en: 'CHECKOUT' },
  BUYURTMALARIM: { ru: 'МОИ ЗАКАЗЫ', en: 'MY ORDERS' },
  SEVIMLILAR: { ru: 'ИЗБРАННОЕ', en: 'FAVORITES' },
  "KIYIB KO'RISH": { ru: 'ПРИМЕРКА', en: 'TRY ON' },

  // asosiy sahifa — tanishtiruv paneli
  'AKBW haqida': { ru: 'Об AKBW', en: 'About AKBW' },
  'Kiyim-kechak uchun bitta platforma': { ru: 'Одна платформа для одежды', en: 'One platform for clothing' },
  "AKBW — O'zbekistondagi kiyim-kechak marketpleysi. Bu yerda turli brendlar va do'konlar o'z kiyimlarini sotadi: siz ularni bir joyda ko'rib, solishtirib, bitta savat orqali buyurtma qilasiz.": {
    ru: 'AKBW — маркетплейс одежды в Узбекистане. Здесь разные бренды и магазины продают свою одежду: вы смотрите и сравниваете их в одном месте и оформляете заказ через одну корзину.',
    en: 'AKBW is a clothing marketplace in Uzbekistan. Different brands and stores sell their clothes here: you browse and compare them in one place and order through a single cart.',
  },
  'Turli brendlar — bir joyda': { ru: 'Разные бренды — в одном месте', en: 'Many brands — in one place' },
  'Yoshingiz va didingizga mos tavsiyalar': { ru: 'Подборки под ваш возраст и вкус', en: 'Picks for your age and taste' },
  'Bitta savat, bitta buyurtma': { ru: 'Одна корзина — один заказ', en: 'One cart, one order' },
  "Mahsulotlarga o'tish →": { ru: 'Перейти к товарам →', en: 'Go to products →' },
  'AKBW · Hammasi': { ru: 'AKBW · Всё', en: 'AKBW · All' },
  'Barcha mahsulotlar': { ru: 'Все товары', en: 'All products' },
  "Hamma mahsulotlarni ko'rdingiz": { ru: 'Вы посмотрели все товары', en: "You've seen all products" },
  Yangilanmoqda: { ru: 'Обновление', en: 'Refreshing' },
  "Buyurtmangiz yo'lga chiqqanda xabar beraylikmi?": { ru: 'Сообщить, когда заказ будет в пути?', en: 'Let you know when your order ships?' },
  "To'lov, jo'natish va yetkazib berish haqida darhol bilib turasiz — telefon qulflangan bo'lsa ham.": {
    ru: 'Оплата, отправка и доставка — узнаете сразу, даже если телефон заблокирован.',
    en: "Payment, shipping and delivery — you'll know right away, even when your phone is locked.",
  },
  'Sizga mos yangi kiyimlar chiqqanda xabar beraylikmi?': { ru: 'Сообщать о новой одежде, которая вам подходит?', en: 'Tell you about new clothes that fit you?' },
  "Siz va oilangizga mos kiyimlar qo'shilganda birinchilardan bo'lib bilasiz. Kuniga ko'pi bilan bitta xabar.": {
    ru: 'Первыми узнаете о вещах для вас и вашей семьи. Не больше одного сообщения в день.',
    en: "Be first to see clothes for you and your family. At most one message a day.",
  },
  'Ha, xabar bering': { ru: 'Да, сообщайте', en: 'Yes, notify me' },
  Keyinroq: { ru: 'Позже', en: 'Later' },
  Yangilandi: { ru: 'Обновлено', en: 'Updated' },
  "AKBW · Yangi qo'shilganlar": { ru: 'AKBW · Новинки', en: 'AKBW · New arrivals' },
  'Bizning Brendimiz — Uslub va Ishonch': { ru: 'Наш бренд — стиль и доверие', en: 'Our Brand — Style and Trust' },
  "Kiyimga bo'lgan munosabatni o'zgartiramiz. Sifatli kiyim sizning tarafingizdir.": {
    ru: 'Меняем отношение к одежде. Качественная одежда — на вашей стороне.',
    en: 'We change the way you see clothing. Quality clothing is on your side.',
  },
  'Mahsulotlar →': { ru: 'Товары →', en: 'Products →' },
  Yangilari: { ru: 'Новинки', en: 'New' },
  Fasl: { ru: 'Сезон', en: 'Season' },
  Bahor: { ru: 'Весна', en: 'Spring' },
  Yoz: { ru: 'Лето', en: 'Summer' },
  Kuz: { ru: 'Осень', en: 'Autumn' },
  Qish: { ru: 'Зима', en: 'Winter' },
  'Qayta urinish': { ru: 'Повторить', en: 'Try again' },
  'AKBW · Yangi': { ru: 'AKBW · Новое', en: 'AKBW · New' },
  Hammasi: { ru: 'Все', en: 'All' },
  "Yangi qo'shilganlar": { ru: 'Новинки', en: 'New arrivals' },
  'AKBW · Top': { ru: 'AKBW · Топ', en: 'AKBW · Top' },
  "Ko'p sotilganlar": { ru: 'Хиты продаж', en: 'Best sellers' },
  'AKBW · Asartimentlar': { ru: 'AKBW · Ассортимент', en: 'AKBW · Collections' },
  Uslublar: { ru: 'Стили', en: 'Styles' },
  '← suring · bosib oching →': { ru: '← листайте · нажмите, чтобы открыть →', en: '← swipe · tap to open →' },
  'AKBW · Brend': { ru: 'AKBW · Бренд', en: 'AKBW · Brand' },
  "Sifatli mato, puxta tikuv va o'zingizga mos uslub. AKBW AI yordamida o'lchamingizni toping va kiyimni kiyib ko'ring.": {
    ru: 'Качественная ткань, аккуратный пошив и стиль, который подходит именно вам. С AKBW AI подберите размер и примерьте одежду.',
    en: 'Quality fabric, careful tailoring and a style that suits you. Find your size and try clothes on with AKBW AI.',
  },
  'AKBW AI bilan gaplashish': { ru: 'Спросить AKBW AI', en: 'Chat with AKBW AI' },

  // katalog va filtr
  Katalog: { ru: 'Каталог', en: 'Catalog' },
  'AKBW · {n} ta mahsulot': { ru: 'AKBW · {n} товаров', en: 'AKBW · {n} products' },
  'Kiyim qidirish…': { ru: 'Поиск одежды…', en: 'Search clothes…' },
  Filtr: { ru: 'Фильтр', en: 'Filter' },
  'Filtr · {n}': { ru: 'Фильтр · {n}', en: 'Filter · {n}' },
  'Hech narsa topilmadi': { ru: 'Ничего не найдено', en: 'Nothing found' },
  'Filtrni tozalash': { ru: 'Сбросить фильтр', en: 'Clear filter' },
  Tozalash: { ru: 'Сбросить', en: 'Clear' },
  Yopish: { ru: 'Закрыть', en: 'Close' },
  Saralash: { ru: 'Сортировка', en: 'Sort' },
  Arzonroq: { ru: 'Дешевле', en: 'Cheaper' },
  Qimmatroq: { ru: 'Дороже', en: 'Pricier' },
  "Narx, so'm": { ru: 'Цена, сум', en: 'Price, UZS' },
  dan: { ru: 'от', en: 'from' },
  gacha: { ru: 'до', en: 'to' },
  '200 mingacha': { ru: 'до 200 тыс.', en: 'under 200K' },
  '200–500 ming': { ru: '200–500 тыс.', en: '200–500K' },
  '500 mingdan': { ru: 'от 500 тыс.', en: '500K+' },
  cheksiz: { ru: 'без ограничений', en: 'no limit' },
  "Qo'llash": { ru: 'Применить', en: 'Apply' },
  "Qo'llash ({n})": { ru: 'Применить ({n})', en: 'Apply ({n})' },
  'Hozir katalogda: {n} ta mahsulot': { ru: 'Сейчас в каталоге: {n} товаров', en: 'In catalog now: {n} products' },

  // mahsulot
  'Mahsulot topilmadi': { ru: 'Товар не найден', en: 'Product not found' },
  Orqaga: { ru: 'Назад', en: 'Back' },
  "O'lchamni tanlang": { ru: 'Выберите размер', en: 'Choose a size' },
  'Rangni tanlang': { ru: 'Выберите цвет', en: 'Choose a color' },
  "Savatga qo'shildi": { ru: 'Добавлено в корзину', en: 'Added to cart' },
  'Xarid davom etsin': { ru: 'Продолжить покупки', en: 'Keep shopping' },
  "Savatga o'tish": { ru: 'Перейти в корзину', en: 'Go to cart' },
  Sevimlilar: { ru: 'Избранное', en: 'Favorites' },
  "O'lcham": { ru: 'Размер', en: 'Size' },
  Rang: { ru: 'Цвет', en: 'Color' },
  "Kiyib ko'rish": { ru: 'Примерить', en: 'Try on' },
  "O'lchamni so'rash": { ru: 'Спросить размер', en: 'Ask about size' },
  Tavsif: { ru: 'Описание', en: 'Description' },
  "Savatga qo'shish": { ru: 'В корзину', en: 'Add to cart' },
  Tugagan: { ru: 'Нет в наличии', en: 'Sold out' },
  "Faqat {count} dona qoldi": { ru: 'Осталось {count} шт.', en: 'Only {count} left' },
  "Bu o'lcham/rang tugagan": { ru: 'Этот размер/цвет закончился', en: 'This size/colour is sold out' },

  // savat
  'AKBW · Savat': { ru: 'AKBW · Корзина', en: 'AKBW · Cart' },
  Savat: { ru: 'Корзина', en: 'Cart' },
  "Savat hozircha bo'sh": { ru: 'Корзина пока пуста', en: 'Your cart is empty' },
  "Katalogga o'tish": { ru: 'Перейти в каталог', en: 'Go to catalog' },
  'Avval kiring': { ru: 'Сначала войдите', en: 'Please sign in' },
  'Buyurtma berish uchun profilingizga kiring.': {
    ru: 'Чтобы оформить заказ, войдите в профиль.',
    en: 'Sign in to your profile to place an order.',
  },
  Bekor: { ru: 'Отмена', en: 'Cancel' },
  'Bekor qilish': { ru: 'Отменить', en: 'Cancel' },
  Kirish: { ru: 'Войти', en: 'Sign in' },
  Jami: { ru: 'Итого', en: 'Total' },
  'Buyurtma berish': { ru: 'Оформить заказ', en: 'Place order' },
  "O'chirish": { ru: 'Удалить', en: 'Remove' },

  // buyurtma berish
  "Yetkazib berish xizmati (BTS) hozircha ishlamayapti. Birozdan keyin urinib ko'ring.": {
    ru: 'Служба доставки (BTS) сейчас недоступна. Попробуйте чуть позже.',
    en: 'The delivery service (BTS) is unavailable right now. Please try again later.',
  },
  'Buyurtma qabul qilindi': { ru: 'Заказ принят', en: 'Order received' },
  "Menejer buyurtmani tekshiradi. Tasdiqlangach, «Buyurtmalarim» bo'limida to'lov qilasiz.": {
    ru: 'Менеджер проверит заказ. После подтверждения оплатите его в разделе «Мои заказы».',
    en: 'A manager will review your order. Once confirmed, pay for it in “My orders”.',
  },
  Buyurtmalarim: { ru: 'Мои заказы', en: 'My orders' },
  'Buyurtma yuborilmadi': { ru: 'Заказ не отправлен', en: 'Order not sent' },
  "Savat bo'sh": { ru: 'Корзина пуста', en: 'Cart is empty' },
  'Yetkazib berish manzili': { ru: 'Адрес доставки', en: 'Delivery address' },
  'Buyurtma BTS orqali siz tanlagan filialga yetkaziladi.': {
    ru: 'Заказ будет доставлен через BTS в выбранный вами пункт.',
    en: 'Your order will be delivered via BTS to the branch you choose.',
  },
  Viloyat: { ru: 'Область', en: 'Region' },
  'Tuman / shahar': { ru: 'Район / город', en: 'District / city' },
  'BTS filiali': { ru: 'Пункт BTS', en: 'BTS branch' },
  Buyurtma: { ru: 'Заказ', en: 'Order' },
  'Yetkazib berish': { ru: 'Доставка', en: 'Delivery' },
  "To'lov menejer buyurtmani tasdiqlagandan keyin Payme, Click yoki Paynet orqali qilinadi. Yakuniy summa tasdiqlangan buyurtmada ko'rsatiladi.":
    {
      ru: 'Оплата через Payme, Click или Paynet после подтверждения заказа менеджером. Итоговая сумма будет указана в подтверждённом заказе.',
      en: 'Payment via Payme, Click or Paynet after a manager confirms the order. The final amount is shown in the confirmed order.',
    },
  'Buyurtmani yuborish': { ru: 'Отправить заказ', en: 'Send order' },
  'Yuklanmoqda…': { ru: 'Загрузка…', en: 'Loading…' },
  Tanlang: { ru: 'Выберите', en: 'Choose' },
  'Qidirish…': { ru: 'Поиск…', en: 'Search…' },

  // buyurtmalar
  Tekshirilmoqda: { ru: 'На проверке', en: 'Under review' },
  "To'lov kutilmoqda": { ru: 'Ожидает оплаты', en: 'Awaiting payment' },
  "To'langan": { ru: 'Оплачен', en: 'Paid' },
  "Yo'lda": { ru: 'В пути', en: 'On the way' },
  'Bekor qilingan': { ru: 'Отменён', en: 'Cancelled' },
  "To'lov havolasi olinmadi": { ru: 'Не удалось получить ссылку на оплату', en: 'Could not get the payment link' },
  "To'lov ochilmadi": { ru: 'Оплата не открылась', en: 'Payment did not open' },
  "Hali buyurtma yo'q": { ru: 'Заказов пока нет', en: 'No orders yet' },
  "To'lash": { ru: 'Оплатить', en: 'Pay' },
  "Menejer tasdiqlagach, shu yerda to'lov tugmasi chiqadi.": {
    ru: 'После подтверждения менеджером здесь появится кнопка оплаты.',
    en: 'Once a manager confirms, the pay button will appear here.',
  },
  "To'lov usuli": { ru: 'Способ оплаты', en: 'Payment method' },
  'Mahsulot #{n}': { ru: 'Товар #{n}', en: 'Product #{n}' },

  // profil
  Avto: { ru: 'Авто', en: 'Auto' },
  Tungi: { ru: 'Тёмная', en: 'Dark' },
  Kunduzgi: { ru: 'Светлая', en: 'Light' },
  "Ko'rinish": { ru: 'Оформление', en: 'Appearance' },
  "«Avto» — telefoningiz sozlamasiga qarab o'zi almashadi.": {
    ru: '«Авто» — переключается по настройке телефона.',
    en: '“Auto” follows your phone setting.',
  },
  Til: { ru: 'Язык', en: 'Language' },
  'Shaxsiy kabinet': { ru: 'Личный кабинет', en: 'My account' },
  "Buyurtmalar, saqlangan ma'lumotlar, kiyib ko'rish va AKBW AI uchun profilingizga kiring.": {
    ru: 'Войдите, чтобы видеть заказы, сохранённые данные, примерку и AKBW AI.',
    en: 'Sign in for orders, saved details, try-on and AKBW AI.',
  },
  "Kirish / Ro'yxatdan o'tish": { ru: 'Вход / Регистрация', en: 'Sign in / Sign up' },
  'AKBW · Kabinet': { ru: 'AKBW · Кабинет', en: 'AKBW · Account' },
  Profil: { ru: 'Профиль', en: 'Profile' },
  'Yordam · AKBW AI': { ru: 'Помощь · AKBW AI', en: 'Help · AKBW AI' },
  'Saytni ochish': { ru: 'Открыть сайт', en: 'Open website' },
  Chiqish: { ru: 'Выйти', en: 'Sign out' },
  'Profildan chiqasizmi?': { ru: 'Выйти из профиля?', en: 'Sign out of your profile?' },

  // kirish
  "Ro'yxatdan o'tish": { ru: 'Регистрация', en: 'Sign up' },
  "RO'YXATDAN O'TISH": { ru: 'РЕГИСТРАЦИЯ', en: 'SIGN UP' },
  'Akkauntingiz bormi?': { ru: 'Уже есть аккаунт?', en: 'Already have an account?' },
  "AKBW platformasida shaxsiy kabinet yaratish uchun iltimos barcha ma'lumotlaringizni kiriting.": { ru: 'Чтобы создать личный кабинет на платформе AKBW, пожалуйста, заполните все данные.', en: 'To create your personal account on AKBW, please fill in all your details.' },
  "Tug'ilgan sana": { ru: 'Дата рождения', en: 'Date of birth' },
  Kun: { ru: 'День', en: 'Day' },
  Oy: { ru: 'Месяц', en: 'Month' },
  Yil: { ru: 'Год', en: 'Year' },
  "Sana noto'g'ri": { ru: 'Неверная дата', en: 'Invalid date' },
  'Email (ixtiyoriy)': { ru: 'Email (необязательно)', en: 'Email (optional)' },
  "Email noto'g'ri": { ru: 'Неверный email', en: 'Invalid email' },
  "Raqamingiz tizimda mavjud emas, iltimos avval ro'yxatdan o'ting.": { ru: 'Ваш номер не найден в системе, пожалуйста, сначала зарегистрируйтесь.', en: 'Your number is not in our system, please sign up first.' },
  'KABINETGA KIRISH': { ru: 'ВХОД В КАБИНЕТ', en: 'SIGN IN TO YOUR ACCOUNT' },
  'AKBW kabinetingizga kirish uchun iltimos raqamingizni yozing, biz sizga tasdiqlash kodini yuboramiz.': { ru: 'Чтобы войти в кабинет AKBW, введите номер телефона — мы отправим код подтверждения.', en: "To sign in to your AKBW account, enter your phone number — we'll send you a confirmation code." },
  "AKBW kabinetini ochish uchun ma'lumotlaringizni yozing, biz sizga tasdiqlash kodini yuboramiz.": { ru: 'Чтобы создать кабинет AKBW, заполните данные — мы отправим код подтверждения.', en: "To create your AKBW account, fill in your details — we'll send you a confirmation code." },
  "Ma'lumotlaringizni kiriting — telefon raqamingizga SMS kod yuboramiz.": { ru: 'Заполните данные — мы отправим код по SMS на ваш номер.', en: "Fill in your details — we'll text a code to your phone." },
  "Bu raqam allaqachon ro'yxatdan o'tgan — kod bilan kirasiz.": { ru: 'Этот номер уже зарегистрирован — вы войдёте по коду.', en: 'This number is already registered — you will sign in with the code.' },
  "Bu raqam ro'yxatdan o'tmagan. Ma'lumotlaringizni kiriting.": { ru: 'Этот номер не зарегистрирован. Заполните данные.', en: 'This number is not registered. Please fill in your details.' },
  "Ma'lumotlarni o'zgartirish": { ru: 'Изменить данные', en: 'Edit details' },
  "Akkauntingiz yo'qmi?": { ru: 'Нет аккаунта?', en: "Don't have an account?" },
  "Ro'yxatdan o'tish uchun telefon raqamingizni kiriting — SMS orqali kod yuboramiz.": { ru: 'Для регистрации введите номер телефона — мы отправим код по SMS.', en: "To sign up, enter your phone number — we'll text you a code." },
  'Telefon raqamingizni kiriting — SMS orqali kod yuboramiz.': {
    ru: 'Введите номер телефона — мы отправим код по SMS.',
    en: 'Enter your phone number — we will text you a code.',
  },
  'Kod olish': { ru: 'Получить код', en: 'Get code' },
  '{n} raqamiga yuborilgan kodni kiriting.': { ru: 'Введите код, отправленный на {n}.', en: 'Enter the code sent to {n}.' },
  Tasdiqlash: { ru: 'Подтвердить', en: 'Confirm' },
  'Qayta yuborish ({n})': { ru: 'Отправить снова ({n})', en: 'Resend ({n})' },
  'Kodni qayta yuborish': { ru: 'Отправить код снова', en: 'Resend code' },
  "Raqamni o'zgartirish": { ru: 'Изменить номер', en: 'Change number' },
  'Siz yangi foydalanuvchisiz. Ismingizni kiriting.': { ru: 'Вы новый пользователь. Введите имя.', en: 'You are new here. Enter your name.' },
  Ism: { ru: 'Имя', en: 'First name' },
  Familiya: { ru: 'Фамилия', en: 'Last name' },
  Erkak: { ru: 'Мужской', en: 'Male' },
  Ayol: { ru: 'Женский', en: 'Female' },
  'Xatolik yuz berdi': { ru: 'Произошла ошибка', en: 'Something went wrong' },

  // AI
  'AKBW AI': { ru: 'AKBW AI', en: 'AKBW AI' },
  "Shaxsiy moda yordamchingiz: o'lcham, kiyim tanlash va uslub bo'yicha maslahat beradi.": {
    ru: 'Ваш личный модный помощник: подскажет размер, одежду и стиль.',
    en: 'Your personal fashion assistant: advice on size, outfits and style.',
  },
  Tarix: { ru: 'История', en: 'History' },
  Yangi: { ru: 'Новый', en: 'New' },
  'Salom! Men AKBW AI.': { ru: 'Привет! Я AKBW AI.', en: "Hi! I'm AKBW AI." },
  "Kiyim, o'lcham yoki uslub haqida so'rang.": { ru: 'Спросите об одежде, размере или стиле.', en: 'Ask about clothes, sizes or style.' },
  'Menga qaysi o‘lcham to‘g‘ri keladi?': { ru: 'Какой размер мне подойдёт?', en: 'Which size fits me?' },
  'Ofis uchun kiyim tavsiya qil': { ru: 'Посоветуй одежду для офиса', en: 'Suggest an office outfit' },
  'Yangi kelgan kiyimlarni ko‘rsat': { ru: 'Покажи новинки', en: 'Show me new arrivals' },
  'Qishga nima kiyay?': { ru: 'Что надеть зимой?', en: 'What should I wear in winter?' },
  'Katalogdan qidiryapman…': { ru: 'Ищу в каталоге…', en: 'Searching the catalog…' },
  "Mahsulotni ko'ryapman…": { ru: 'Смотрю товар…', en: 'Looking at the product…' },
  "O'lchamni hisoblayapman…": { ru: 'Подбираю размер…', en: 'Working out the size…' },
  "Buyurtmalaringizni ko'ryapman…": { ru: 'Смотрю ваши заказы…', en: 'Checking your orders…' },
  'Eslab qolyapman…': { ru: 'Запоминаю…', en: 'Remembering…' },
  'Unutyapman…': { ru: 'Забываю…', en: 'Forgetting…' },
  'Ishlayapman…': { ru: 'Работаю…', en: 'Working…' },
  'Yozyapti…': { ru: 'Печатает…', en: 'Typing…' },
  'Savol yozing…': { ru: 'Напишите вопрос…', en: 'Type a question…' },
  'Bugun qoldi: {a} / {b}': { ru: 'Осталось сегодня: {a} / {b}', en: 'Left today: {a} / {b}' },
  Suhbatlar: { ru: 'Диалоги', en: 'Chats' },
  "Hali suhbat yo'q": { ru: 'Диалогов пока нет', en: 'No chats yet' },
  Suhbat: { ru: 'Диалог', en: 'Chat' },
  'AI siz haqingizda eslab qolgan': { ru: 'Что AI запомнил о вас', en: 'What AI remembers about you' },
  Tor: { ru: 'Плотная', en: 'Snug' },
  Keng: { ru: 'Свободная', en: 'Loose' },
  Odatiy: { ru: 'Обычная', en: 'Regular' },
  "{n} o'tirish": { ru: '{n} посадка', en: '{n} fit' },
  " · o'lchamlar orasida": { ru: ' · между размерами', en: ' · between sizes' },
  'AKBW AI hali ishga tushirilmagan. Tez orada!': { ru: 'AKBW AI ещё не запущен. Скоро!', en: 'AKBW AI is not live yet. Coming soon!' },
  'Bugungi savollar limiti tugadi. Ertaga yana yozing.': {
    ru: 'Лимит вопросов на сегодня исчерпан. Напишите завтра.',
    en: "Today's question limit is reached. Write again tomorrow.",
  },
  'Suhbat juda uzun bo‘ldi — yangi suhbat oching.': { ru: 'Диалог слишком длинный — начните новый.', en: 'This chat is too long — start a new one.' },
  'Iltimos, profilingizga qayta kiring.': { ru: 'Пожалуйста, войдите снова.', en: 'Please sign in again.' },
  'Xabar bo‘sh.': { ru: 'Сообщение пустое.', en: 'The message is empty.' },
  'Bu savolga javob bera olmayman. Boshqacha so‘rab ko‘ring.': {
    ru: 'Не могу ответить на этот вопрос. Попробуйте спросить иначе.',
    en: "I can't answer that. Try asking differently.",
  },
  'Javob olishda xatolik bo‘ldi. Qayta urinib ko‘ring.': { ru: 'Ошибка при получении ответа. Попробуйте ещё раз.', en: 'Failed to get a reply. Please try again.' },

  // kiyib ko'rish
  'Ruxsat kerak': { ru: 'Нужно разрешение', en: 'Permission needed' },
  'Kameraga ruxsat bering (Sozlamalar → Expo Go).': { ru: 'Разрешите доступ к камере (Настройки → Expo Go).', en: 'Allow camera access (Settings → Expo Go).' },
  'Rasmlarga ruxsat bering.': { ru: 'Разрешите доступ к фото.', en: 'Allow access to photos.' },
  "Rasmni o'qib bo'lmadi": { ru: 'Не удалось прочитать фото', en: 'Could not read the photo' },
  'Boshqa rasm tanlang.': { ru: 'Выберите другое фото.', en: 'Choose another photo.' },
  "Kiyib ko'rish ishlamadi": { ru: 'Примерка не удалась', en: 'Try-on failed' },
  "Kiyib ko'rish xizmati hali ishga tushirilmagan. Tez orada!": { ru: 'Примерка ещё не запущена. Скоро!', en: 'Try-on is not live yet. Coming soon!' },
  'Bugungi urinishlar tugadi. Ertaga yana urinib ko‘ring.': { ru: 'Попытки на сегодня закончились. Попробуйте завтра.', en: "Today's attempts are used up. Try again tomorrow." },
  "Kiyib ko'rish faqat ro'yxatdan o'tganlar uchun.": { ru: 'Примерка доступна только зарегистрированным.', en: 'Try-on is for registered users only.' },
  "O'zingizning to'liq bo'y rasmingizni yuklang — AI {n} ustingizga kiygizib ko'rsatadi.": {
    ru: 'Загрузите своё фото в полный рост — AI покажет на вас {n}.',
    en: 'Upload a full-length photo of yourself — AI will show {n} on you.',
  },
  kiyimni: { ru: 'одежду', en: 'the outfit' },
  'Xizmat hali ishga tushirilmagan — tez orada.': { ru: 'Сервис ещё не запущен — скоро.', en: 'Not live yet — coming soon.' },
  Siz: { ru: 'Вы', en: 'You' },
  'Suratga olish': { ru: 'Сделать фото', en: 'Take photo' },
  Galereya: { ru: 'Галерея', en: 'Gallery' },
  'AI ishlayapti…': { ru: 'AI работает…', en: 'AI is working…' },
  'Bu 10–40 soniya davom etadi': { ru: 'Это займёт 10–40 секунд', en: 'This takes 10–40 seconds' },
  Natija: { ru: 'Результат', en: 'Result' },

  // umumiy xatolar
  "Internet bilan aloqa yo'q. Qayta urinib ko'ring.": { ru: 'Нет соединения с интернетом. Попробуйте ещё раз.', en: 'No internet connection. Please try again.' },
  "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring.": { ru: 'Слишком много попыток. Попробуйте чуть позже.', en: 'Too many attempts. Please try again later.' },
  "Internet bilan aloqa yo'q yoki javob juda uzoq kutildi.": { ru: 'Нет соединения или ответ слишком долгий.', en: 'No connection or the response took too long.' },
  "SMS yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring.": { ru: 'Не удалось отправить SMS. Попробуйте чуть позже.', en: 'Could not send the SMS. Please try again later.' },
  "so'm": { ru: 'сум', en: 'UZS' },
  "Sevimlilar bo'sh. Mahsulot sahifasidagi ♡ tugmasini bosing.": {
    ru: 'В избранном пусто. Нажмите ♡ на странице товара.',
    en: 'No favorites yet. Tap ♡ on a product page.',
  },
  // yangi profil
  Sozlamalar: { ru: 'Настройки', en: 'Settings' },
  Bildirishnomalar: { ru: 'Уведомления', en: 'Notifications' },
  Yordam: { ru: 'Помощь', en: 'Help' },
  'AKBW AI yordamchi': { ru: 'Помощник AKBW AI', en: 'AKBW AI assistant' },
  "Biz bilan bog'lanish": { ru: 'Связаться с нами', en: 'Contact us' },
  "Qo'ng'iroq qilish": { ru: 'Позвонить', en: 'Call us' },
  "Qo'ng'iroq": { ru: 'Звонок', en: 'Call' },
  "Ma'lumot": { ru: 'Информация', en: 'Information' },
  'Maxfiylik siyosati': { ru: 'Политика конфиденциальности', en: 'Privacy policy' },
  'Foydalanish shartlari': { ru: 'Условия использования', en: 'Terms of use' },
  'Men AKBW': { ru: 'Я принимаю', en: 'I agree to the AKBW' },
  'va': { ru: 'и', en: 'and' },
  'bilan tanishdim va roziman.': { ru: 'AKBW.', en: '.' },
  "Davom etish uchun shartlarga rozilik bering.": { ru: 'Чтобы продолжить, примите условия.', en: 'Please accept the terms to continue.' },
  Savatda: { ru: 'В корзине', en: 'In cart' },
  Tahrirlash: { ru: 'Изменить', en: 'Edit' },
  Buyurtmalar: { ru: 'Заказы', en: 'Orders' },
  "{n} ta buyurtma tasdiqlandi — to'lov qiling": { ru: 'Подтверждено заказов: {n} — оплатите', en: '{n} order(s) confirmed — please pay' },
  Xaridlar: { ru: 'Покупки', en: 'Shopping' },
  "Kiyib ko'rish tarixi": { ru: 'История примерок', en: 'Try-on history' },
  'PROFILNI TAHRIRLASH': { ru: 'РЕДАКТИРОВАНИЕ', en: 'EDIT PROFILE' },
  BILDIRISHNOMALAR: { ru: 'УВЕДОМЛЕНИЯ', en: 'NOTIFICATIONS' },
  "BOG'LANISH": { ru: 'СВЯЗЬ', en: 'CONTACT' },
  "KIYIB KO'RISH TARIXI": { ru: 'ИСТОРИЯ ПРИМЕРОК', en: 'TRY-ON HISTORY' },
  Jins: { ru: 'Пол', en: 'Gender' },
  Telefon: { ru: 'Телефон', en: 'Phone' },
  Saqlash: { ru: 'Сохранить', en: 'Save' },
  "Hozircha bildirishnoma yo'q": { ru: 'Уведомлений пока нет', en: 'No notifications yet' },
  'Xabaringiz yuborildi': { ru: 'Сообщение отправлено', en: 'Message sent' },
  "Tez orada siz bilan bog'lanamiz.": { ru: 'Мы скоро с вами свяжемся.', en: 'We will get back to you soon.' },
  "Savol, taklif yoki shikoyatingizni yozing — menejer Telegram orqali ko'rib, siz bilan bog'lanadi.": {
    ru: 'Напишите вопрос, предложение или жалобу — менеджер получит его в Telegram и свяжется с вами.',
    en: 'Write your question, suggestion or complaint — a manager will see it in Telegram and contact you.',
  },
  Xabar: { ru: 'Сообщение', en: 'Message' },
  'Masalan: buyurtmam qachon yetib keladi?': { ru: 'Например: когда придёт мой заказ?', en: 'E.g. when will my order arrive?' },
  Yuborish: { ru: 'Отправить', en: 'Send' },
  "Rasmni o'chirasizmi?": { ru: 'Удалить фото?', en: 'Delete this photo?' },
  "Hali kiyib ko'rilmagan. Mahsulot sahifasida «Kiyib ko'rish» tugmasini bosing.": {
    ru: 'Примерок пока нет. Нажмите «Примерить» на странице товара.',
    en: 'No try-ons yet. Tap “Try on” on a product page.',
  },
  "O'chirish uchun rasmni bosib turing": { ru: 'Удерживайте фото, чтобы удалить', en: 'Press and hold a photo to delete it' },
  "Akkauntni o'chirish": { ru: 'Удалить аккаунт', en: 'Delete account' },
  "Akkauntni o'chirasizmi?": { ru: 'Удалить аккаунт?', en: 'Delete your account?' },
  "Ismingiz, telefon raqamingiz, AI suhbatlari va kiyib ko'rish rasmlari butunlay o'chiriladi. Buyurtmalar tarixi shaxssiz holda saqlanadi. Bu amalni qaytarib bo'lmaydi.": {
    ru: 'Ваше имя, номер телефона, диалоги с AI и фото примерок будут удалены навсегда. История заказов сохранится без персональных данных. Это действие нельзя отменить.',
    en: 'Your name, phone number, AI chats and try-on photos will be permanently deleted. Order history is kept without personal data. This cannot be undone.',
  },
  "Akkaunt o'chirildi": { ru: 'Аккаунт удалён', en: 'Account deleted' },
  // sharhlar, chat, taklif, promokod, biz haqimizda
  Sharhlar: { ru: 'Отзывы', en: 'Reviews' },
  '{n} ta sharh': { ru: 'отзывов: {n}', en: '{n} reviews' },
  'Sharh yozish': { ru: 'Написать отзыв', en: 'Write a review' },
  'Sharhimni tahrirlash': { ru: 'Изменить мой отзыв', en: 'Edit my review' },
  'Sharhni tahrirlash': { ru: 'Изменить отзыв', en: 'Edit review' },
  "Sharhni o'chirasizmi?": { ru: 'Удалить отзыв?', en: 'Delete this review?' },
  'Sharh yozish uchun profilingizga kiring.': { ru: 'Войдите, чтобы написать отзыв.', en: 'Sign in to write a review.' },
  "Hali sharh yo'q. Birinchi bo'lib fikr qoldiring!": { ru: 'Отзывов пока нет. Будьте первым!', en: 'No reviews yet. Be the first!' },
  'Mahsulot haqida fikringiz…': { ru: 'Ваше мнение о товаре…', en: 'Your thoughts on the product…' },
  "Yana ko'rsatish": { ru: 'Показать ещё', en: 'Show more' },
  Mijoz: { ru: 'Покупатель', en: 'Customer' },
  'Mamnun mijozlar': { ru: 'Довольные клиенты', en: 'Happy customers' },
  'Sevimli mijozlarimiz': { ru: 'Наши любимые клиенты', en: 'Our favorite customers' },
  'Mening sharhlarim': { ru: 'Мои отзывы', en: 'My reviews' },
  'MENING SHARHLARIM': { ru: 'МОИ ОТЗЫВЫ', en: 'MY REVIEWS' },
  'Siz hali sharh yozmagansiz. Sotib olgan kiyimingiz sahifasida «Sharh yozish» tugmasini bosing.': {
    ru: 'Вы ещё не писали отзывов. Нажмите «Написать отзыв» на странице купленной вещи.',
    en: "You haven't written any reviews yet. Tap “Write a review” on a product you bought.",
  },
  Savollar: { ru: 'Вопросы', en: 'FAQ' },
  'Yetkazib berish qancha vaqt oladi?': { ru: 'Сколько времени занимает доставка?', en: 'How long does delivery take?' },
  "O'zbekistonda standart yetkazib berish 3-5 ish kuni, xalqaro yetkazib berish 7-14 kun davom etadi.": {
    ru: 'Стандартная доставка по Узбекистану занимает 3-5 рабочих дней, международная доставка — 7-14 дней.',
    en: 'Standard delivery in Uzbekistan takes 3-5 business days, international delivery takes 7-14 days.',
  },
  'Qaytarish siyosati qanday?': { ru: 'Какова политика возврата?', en: 'What is the return policy?' },
  'Biz barcha ishlatilmagan va yuvilmagan buyumlar uchun 30 kunlik pulni qaytarish kafolati taqdim etamiz.': {
    ru: 'Мы предоставляем 30-дневную гарантию возврата денег для всех неиспользованных и нестираных вещей.',
    en: 'We offer a 30-day money-back guarantee for all unused and unwashed items.',
  },
  "Qanday qilib to'g'ri o'lchamni tanlash mumkin?": { ru: 'Как правильно выбрать размер?', en: 'How to choose the correct size?' },
  "O'lcham bo'yicha savolingiz bo'lsa, «O'lchamni so'rash» tugmasi orqali AKBW AI'dan so'rang.": {
    ru: 'Если есть вопрос о размере, спросите AKBW AI кнопкой «Спросить размер».',
    en: 'If you have a size question, ask AKBW AI via “Ask about size”.',
  },
  'Yordam chati': { ru: 'Чат поддержки', en: 'Support chat' },
  'YORDAM CHATI': { ru: 'ЧАТ ПОДДЕРЖКИ', en: 'SUPPORT CHAT' },
  "Mahsulot so'rash": { ru: 'Запросить товар', en: 'Request a product' },
  "MAHSULOT SO'RASH": { ru: 'ЗАПРОС ТОВАРА', en: 'PRODUCT REQUEST' },
  "Kerakli kiyimni so'rang": { ru: 'Запросите нужную вещь', en: 'Ask for what you need' },
  'Savolingiz bormi?': { ru: 'Есть вопрос?', en: 'Have a question?' },
  'Katalogda topilmagan kiyimning rasmini yoki tavsifini yuboring — menejer topib, narxini aytadi.': {
    ru: 'Отправьте фото или описание вещи, которой нет в каталоге, — менеджер найдёт её и сообщит цену.',
    en: "Send a photo or description of an item that isn't in the catalog — a manager will find it and quote a price.",
  },
  'Menejerga yozing — buyurtma, yetkazib berish yoki to‘lov bo‘yicha yordam beramiz.': {
    ru: 'Напишите менеджеру — поможем с заказом, доставкой или оплатой.',
    en: 'Message a manager — we help with orders, delivery and payment.',
  },
  'Xabar yozing…': { ru: 'Напишите сообщение…', en: 'Write a message…' },
  'Rasm biriktirildi': { ru: 'Фото прикреплено', en: 'Photo attached' },
  Rasm: { ru: 'Фото', en: 'Photo' },
  "Do'stlarni taklif qiling": { ru: 'Пригласите друзей', en: 'Invite friends' },
  'Taklif kodingiz': { ru: 'Ваш код приглашения', en: 'Your invite code' },
  Ulashish: { ru: 'Поделиться', en: 'Share' },
  'Taklif kodi (ixtiyoriy)': { ru: 'Код приглашения (необязательно)', en: 'Invite code (optional)' },
  "AKBW — zamonaviy kiyim do'koni. Ro'yxatdan o'tishda mening taklif kodimni kiriting: {code}\nhttps://akbw.uz": {
    ru: 'AKBW — современный магазин одежды. При регистрации введите мой код приглашения: {code}\nhttps://akbw.uz',
    en: 'AKBW — a modern clothing store. Enter my invite code when you sign up: {code}\nhttps://akbw.uz',
  },
  Promokod: { ru: 'Промокод', en: 'Promo code' },
  'Promokodni kiriting': { ru: 'Введите промокод', en: 'Enter promo code' },
  "Promokod noto'g'ri": { ru: 'Неверный промокод', en: 'Invalid promo code' },
  'Promokod topilmadi yoki muddati tugagan.': { ru: 'Промокод не найден или истёк.', en: 'Promo code not found or expired.' },
  '{n}% chegirma qo‘llandi': { ru: 'скидка {n}% применена', en: '{n}% discount applied' },
  'Biz haqimizda': { ru: 'О нас', en: 'About us' },
  'BIZ HAQIMIZDA': { ru: 'О НАС', en: 'ABOUT US' },
  'Oddiy, Sifatli Cheksiz Dizayn': { ru: 'Простой, Качественный, Безграничный Дизайн', en: 'Simple, High-Quality, Endless Design' },
  "O'zbekistonda tashkil topgan zamonaviy platforma": { ru: 'Современная платформа, созданная в Узбекистане', en: 'A modern platform founded in Uzbekistan' },
  "AKBW — O'zbekistonda tashkil topgan zamonaviy kiyim platformasi bo'lib, soddalik, sifat va minimal dizayn g'oyalariga asoslangan.": {
    ru: 'AKBW — современная платформа одежды, основанная в Узбекистане, базирующаяся на идеях простоты, качества и минималистичного дизайна.',
    en: 'AKBW is a modern clothing platform founded in Uzbekistan, based on the ideas of simplicity, quality, and minimal design.',
  },
  "Platformaning asosiy maqsadi kundalik hayot uchun qulay, zamonaviy va estetik jihatdan toza kiyimlarni taklif qilish orqali o'ziga xos uslubni shakllantirishdir.": {
    ru: 'Основная цель платформы — формирование уникального стиля путем предложения удобной, современной и эстетически чистой одежды для повседневной жизни.',
    en: 'The main goal of the platform is to shape a unique style by offering comfortable, modern, and aesthetically clean clothes for daily life.',
  },
  Vizyon: { ru: 'Видение', en: 'Vision' },
  "Vaqt sinovidan o'tadigan uslubni tanlash": { ru: 'Выбор стиля, неподвластного времени', en: 'Choosing a style that stands the test of time' },
  "Platforma g'oyasi shovqinli trendlar va tez o'zgaruvchan modadan ko'ra, uzoq muddatli qiymatga ega bo'lgan dizayn, sokin ranglar va sifatli materiallarga tayanadi.": {
    ru: 'Идея платформы опирается не на шумные тренды и быстроменяющуюся моду, а на дизайн, имеющий долгосрочную ценность, спокойные цвета и качественные материалы.',
    en: "The platform's idea relies on long-term value design, calm colors, and quality materials rather than noisy trends and fast-changing fashion.",
  },
  Minimalizm: { ru: 'Минимализм', en: 'Minimalism' },
  'Ortiqcha bezaklarsiz, tushunarli shakllar va sokin ranglar orqali xarakter ifodasi.': {
    ru: 'Выражение характера через понятные формы и спокойные цвета без лишних украшений.',
    en: 'Expressing character through clear shapes and calm colors, without excess decoration.',
  },
  Sifat: { ru: 'Качество', en: 'Quality' },
  "Har bir mahsulot tanlashdan tortib mijozga yetib borguncha qat'iy nazorat.": {
    ru: 'Строгий контроль каждого товара — от выбора до доставки клиенту.',
    en: 'Strict control of every product, from selection to delivery.',
  },
  Kelajak: { ru: 'Будущее', en: 'Future' },
  "O'zbekistonda boshlanib, xalqaro miqyosga intilayotgan barqaror rivojlanish.": {
    ru: 'Устойчивое развитие: начав в Узбекистане, стремимся к международному уровню.',
    en: 'Sustainable growth that started in Uzbekistan and aims for the international stage.',
  },
  'Rivojlanish va Maqsadlar': { ru: 'Развитие и Цели', en: 'Development and Goals' },
  "Platforma Toshkent shahrida tashkil topgan bo'lib, faoliyati ABURIIX GROUP tarkibida olib boriladi. AKBW jamoasi dizayn, sifat nazorati va onlayn savdo jarayonlariga alohida e'tibor qaratadi.": {
    ru: 'Платформа была основана в городе Ташкенте и ведет свою деятельность в составе ABURIIX GROUP. Команда AKBW уделяет особое внимание дизайну, контролю качества и процессам онлайн-продаж.',
    en: 'The platform was founded in Tashkent and operates within ABURIIX GROUP. The AKBW team pays special attention to design, quality control, and online sales processes.',
  },
  "AKBW dastlab sifatli ishlab chiqaruvchilar bilan hamkorlik qilish orqali bozorda o'z o'rnini mustahkamlashni maqsad qilgan. Kelajakda esa platforma o'z dizayniga ega bo'lgan, AKBW falsafasini to'liq aks ettiruvchi mahsulotlarni yaratishni rejalashtiradi.": {
    ru: 'AKBW изначально ставит целью укрепление своих позиций на рынке путем сотрудничества с качественными производителями. В будущем платформа планирует создавать продукцию с собственным дизайном, полностью отражающую философию AKBW.',
    en: 'AKBW initially aims to strengthen its position in the market by cooperating with quality manufacturers. In the future, the platform plans to create products with its own design, fully reflecting the AKBW philosophy.',
  },
  'AKBW Asoschisi': { ru: 'Основатель AKBW', en: 'Founder of AKBW' },
  'Profil rasmi': { ru: 'Фото профиля', en: 'Profile photo' },
  "Rasmni o'chirish": { ru: 'Удалить фото', en: 'Remove photo' },
  "Rasmni o'zgartirish": { ru: 'Изменить фото', en: 'Change photo' },
  "Rasm qo'yish": { ru: 'Добавить фото', en: 'Add photo' },
  'Old money': { ru: 'Old money', en: 'Old money' },
  Oversize: { ru: 'Оверсайз', en: 'Oversize' },
  Minimalistik: { ru: 'Минимализм', en: 'Minimalist' },
  Sport: { ru: 'Спорт', en: 'Sport' },
  Glamour: { ru: 'Гламур', en: 'Glamour' },
  // xatolik xabarlari (har bir xato foydalanuvchiga ko'rsatiladi)
  "Server javob bermayapti (vaqt tugadi). Qayta urinib ko'ring.": { ru: 'Сервер не отвечает (время ожидания истекло). Попробуйте снова.', en: 'The server is not responding (timed out). Please try again.' },
  "Serverda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.": { ru: 'Ошибка на сервере. Попробуйте чуть позже.', en: 'Server error. Please try again shortly.' },
  "Xizmat vaqtincha ishlamayapti. Keyinroq urinib ko'ring.": { ru: 'Сервис временно недоступен. Попробуйте позже.', en: 'The service is temporarily unavailable. Please try later.' },
  "Sessiya tugadi. Iltimos, qayta kiring.": { ru: 'Сессия истекла. Пожалуйста, войдите снова.', en: 'Your session has expired. Please sign in again.' },
  "Bu amal uchun ruxsat yo'q.": { ru: 'Нет доступа для этого действия.', en: "You don't have permission to do this." },
  "So'ralgan ma'lumot topilmadi.": { ru: 'Запрошенные данные не найдены.', en: 'The requested data was not found.' },
  "Ma'lumotlar noto'g'ri kiritildi. Tekshirib, qayta urinib ko'ring.": { ru: 'Данные введены неверно. Проверьте и попробуйте снова.', en: 'Some data is invalid. Check it and try again.' },
  "Kutilmagan xatolik yuz berdi. Iltimos, qayta urinib ko'ring.": { ru: 'Произошла непредвиденная ошибка. Попробуйте снова.', en: 'An unexpected error occurred. Please try again.' },
  "Yetkazish narxini hisoblab bo'lmadi.": { ru: 'Не удалось рассчитать стоимость доставки.', en: 'Could not calculate the delivery price.' },
  "O'chirib bo'lmadi.": { ru: 'Не удалось удалить.', en: 'Could not delete.' },
  // «Oilam» va byudjet (2026-12-11, 4-bosqich)
  "Oilam": { ru: "Моя семья", en: "My family" },
  "OILAM": { ru: "МОЯ СЕМЬЯ", en: "MY FAMILY" },
  "Men": { ru: "Я", en: "Me" },
  "MEN": { ru: "Я", en: "ME" },
  "YANGI A'ZO": { ru: "НОВЫЙ ЧЛЕН СЕМЬИ", en: "NEW MEMBER" },
  "Oila a'zosini qo'shish": { ru: "Добавить члена семьи", en: "Add family member" },
  "«Men» uchun profilda jinsingizni ko'rsating.": { ru: "Укажите пол в профиле, чтобы заполнить «Я».", en: "Set your gender in the profile to fill in «Me»." },
  "Qaysi narxlar sizga qulay?": { ru: "Какие цены вам удобны?", en: "Which prices suit you?" },
  "Bir nechtasini tanlash mumkin. Tanlanmasa — hammasi ko'rsatiladi.": { ru: "Можно выбрать несколько. Ничего не выбрано — показываем всё.", en: "Pick one or more. Nothing picked — we show everything." },
  "Jins va tug'ilgan sana — profilingizdan olinadi.": { ru: "Пол и дата рождения — из вашего профиля.", en: "Gender and birth date come from your profile." },
  "Ismi": { ru: "Имя", en: "Name" },
  "Kim bo'ladi": { ru: "Кем приходится", en: "Relation" },
  "Jinsi": { ru: "Пол", en: "Gender" },
  "Turmush o'rtog'im": { ru: "Супруг(а)", en: "Spouse" },
  "Farzandim": { ru: "Ребёнок", en: "Child" },
  "Ota-onam": { ru: "Родитель", en: "Parent" },
  "Boshqa": { ru: "Другое", en: "Other" },
  "O'g'lim": { ru: "Сын", en: "Son" },
  "Qizim": { ru: "Дочь", en: "Daughter" },
  "Otam": { ru: "Отец", en: "Father" },
  "Onam": { ru: "Мама", en: "Mother" },
  "Qiz / Ayol": { ru: "Девочка / Женщина", en: "Girl / Woman" },
  "O'g'il / Erkak": { ru: "Мальчик / Мужчина", en: "Boy / Man" },
  "Tug'ilgan oy va yil": { ru: "Месяц и год рождения", en: "Birth month and year" },
  "«{group}» kiyimlari": { ru: "одежда «{group}»", en: "«{group}» clothing" },
  "Bo'yi, sm": { ru: "Рост, см", en: "Height, cm" },
  "Bolalar kiyimi bo'y bo'yicha tanlanadi — eng muhim o'lchov.": { ru: "Детская одежда подбирается по росту — это главное.", en: "Kids clothing is chosen by height — the key measurement." },
  "O'lchamlar": { ru: "Мерки", en: "Measurements" },
  "ixtiyoriy · aniqroq tavsiya uchun": { ru: "по желанию · для точных советов", en: "optional · for better advice" },
  "Ko'krak": { ru: "Грудь", en: "Chest" },
  "Bel": { ru: "Талия", en: "Waist" },
  "Son": { ru: "Бёдра", en: "Hips" },
  "Kiyim o'lchami": { ru: "Размер одежды", en: "Clothing size" },
  "Poyabzal": { ru: "Обувь", en: "Shoes" },
  "sm": { ru: "см", en: "cm" },
  "{n} yosh": { ru: "{n} лет", en: "{n} y" },
  "{n} oy": { ru: "{n} мес.", en: "{n} mo" },
  "{n} poyabzal": { ru: "{n} обувь", en: "shoe {n}" },
  "AKBW o'lchagan": { ru: "Измерено AKBW", en: "Measured by AKBW" },
  "«{name}» ro'yxatdan o'chirilsinmi?": { ru: "Удалить «{name}» из списка?", en: "Remove «{name}» from the list?" },
  "Xayrli kun, {name}": { ru: "Добрый день, {name}", en: "Good day, {name}" },
  "Siz uchun": { ru: "Для вас", en: "For you" },
  "Oilangiz uchun": { ru: "Для вашей семьи", en: "For your family" },
  "Kimga qaraymiz?": { ru: "Кому смотрим?", en: "Who are we shopping for?" },
  "Oilangizni qo'shing": { ru: "Добавьте семью", en: "Add your family" },
  "Har biriga mos o'lcham va kiyimni o'zimiz tanlaymiz": { ru: "Подберём каждому подходящий размер и одежду", en: "We'll pick the right size and clothes for each of them" },
  "Qo'shish": { ru: "Добавить", en: "Add" },
  "{name} uchun mos o'lcham — {size}.": { ru: "Подходящий размер для {name} — {size}.", en: "Best size for {name} — {size}." },
  "Bo'yi {cm} sm.": { ru: "Рост {cm} см.", en: "Height {cm} cm." },
  "Biroz erkin.": { ru: "Чуть свободнее.", en: "A little roomy." },
  "Boshqasi uchun": { ru: "Для другого", en: "For someone else" },
  "{name} uchun": { ru: "Для: {name}", en: "For {name}" },
  // kim uchun va narx toifasi (2026-12-11)
  "Ayollar": { ru: "Женщинам", en: "Women" },
  "Erkaklar": { ru: "Мужчинам", en: "Men" },
  "Bolalar": { ru: "Детям", en: "Kids" },
  "Chaqaloqlar": { ru: "Малышам", en: "Baby" },
  "O'smirlar": { ru: "Подросткам", en: "Teens" },
  "2–7 yosh": { ru: "2–7 лет", en: "2–7 y" },
  "7–12 yosh": { ru: "7–12 лет", en: "7–12 y" },
  "12–17 yosh": { ru: "12–17 лет", en: "12–17 y" },
  "2–12 yosh": { ru: "2–12 лет", en: "2–12 y" },
  "0–2 yosh": { ru: "0–2 года", en: "0–2 y" },
  "Qiz": { ru: "Девочка", en: "Girl" },
  "O'g'il": { ru: "Мальчик", en: "Boy" },
  "Farqi yo'q": { ru: "Неважно", en: "Any" },
  "Hamyonbop": { ru: "Доступно", en: "Affordable" },
  "Standart": { ru: "Стандарт", en: "Standard" },
  "Premium": { ru: "Премиум", en: "Premium" },
  "qulay narx": { ru: "выгодная цена", en: "great price" },
  "narx va sifat": { ru: "цена и качество", en: "price & quality" },
  "yuqori sifat": { ru: "высокое качество", en: "top quality" },
  "Hamma uchun": { ru: "Для всех", en: "Everyone" },
  "Qizlar": { ru: "Девочкам", en: "Girls" },
  "O'g'il bolalar": { ru: "Мальчикам", en: "Boys" },
  "Chaqaloqlar, 0–2": { ru: "Малыши, 0–2", en: "Baby, 0–2" },
  "Kattalar": { ru: "Взрослые", en: "Adults" },
  "Kim uchun": { ru: "Для кого", en: "For" },
  "Kim uchun?": { ru: "Для кого?", en: "Shop for" },
  "Yoshi": { ru: "Возраст", en: "Age" },
  "Narx toifasi": { ru: "Ценовая категория", en: "Price range" },
  "Premium toifa": { ru: "Премиум категория", en: "Premium range" },
  "Har kategoriyada o'zgacha: masalan, futbolkada «Hamyonbop» — 120 ming so'mgacha.": { ru: "В каждой категории по-своему: например, футболка «Доступно» — до 120 тыс. сум.", en: "Each category has its own range: e.g. an «Affordable» T-shirt is up to 120k sum." },
  "O'lcham — bo'y, sm": { ru: "Размер — рост, см", en: "Size — height, cm" },
  "{range} oy": { ru: "{range} мес.", en: "{range} mo" },
  "{range} yosh": { ru: "{range} лет", en: "{range} y" },
  "Kategoriya": { ru: "Категория", en: "Category" },
  "{n} ta mahsulotni ko'rsatish": { ru: "Показать {n} товаров", en: "Show {n} products" },
  "Butun oila uchun": { ru: "Для всей семьи", en: "For the whole family" },
  "Har qanday hamyonga": { ru: "На любой бюджет", en: "For every budget" },
  "Byudjet bo'yicha": { ru: "По бюджету", en: "Shop by budget" },
  "Kundalik va oilaviy xaridlar": { ru: "Повседневные и семейные покупки", en: "Everyday and family shopping" },
  "Brendlarning asosiy kolleksiyalari": { ru: "Основные коллекции брендов", en: "Brands' core collections" },
  "Yuqori sifat, rasmiy brendlar": { ru: "Высокое качество, официальные бренды", en: "Top quality, official brands" },
};

/**
 * O'zbek lotin yozuvining yangi shakli (foydalanuvchi talabi, 2026-11-27):
 * Oʻ→Ö, Gʻ→Ğ, Sh→Ş, Ch→Ç (ng, x, q o'zgarmaydi). {o'rinlar}, havolalar va @nomlar tegilmaydi.
 */
export function toNewLatin(text: string): string {
  return text
    .split(/(\{[^}]*\}|https?:\/\/\S+|@[\w.]+)/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/O['ʻ‘’`]/g, 'Ö')
            .replace(/o['ʻ‘’`]/g, 'ö')
            .replace(/G['ʻ‘’`]/g, 'Ğ')
            .replace(/g['ʻ‘’`]/g, 'ğ')
            .replace(/S[Hh]/g, 'Ş')
            .replace(/sh/g, 'ş')
            .replace(/C[Hh]/g, 'Ç')
            .replace(/ch/g, 'ç'),
    )
    .join('');
}

function fill(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

/** Komponentdan tashqarida (api, format) — joriy tilni o'qiydi. */
export function tr(uz: string, vars?: Record<string, string | number>): string {
  const lang = useLang.getState().lang;
  return fill(lang === 'uz' ? toNewLatin(uz) : (D[uz]?.[lang] ?? uz), vars);
}

/** Komponent ichida: til almashganda qayta chiziladi. */
export function useT() {
  const lang = useLang((s) => s.lang);
  return useCallback(
    (uz: string, vars?: Record<string, string | number>) => fill(lang === 'uz' ? toNewLatin(uz) : (D[uz]?.[lang] ?? uz), vars),
    [lang],
  );
}
