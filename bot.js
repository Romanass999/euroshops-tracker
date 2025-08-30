
const axios = require('axios');
const cheerio = require('cheerio');
const cron = require('node-cron');
const fs = require('fs');

// === 🔑 ЗАМІНИ ЦІ ДАНІ ===
const TELEGRAM_TOKEN = '8306103488:AAEFbJr5WF1OlxxozTDg8wlhKtgprTqmcWc'; // ← Твій токен від BotFather
const CHAT_ID = '1214324234'; // ← Твій ID з https://api.telegram.org/botТОКЕН/getUpdates
// ======================

const URL = 'https://euroshops.com.ua/products/c509/?filter%5Bgorod%5D%5B0%5D=lvv&filter%5Bmagazin%5D%5B0%5D=vul-zelena-115b&filter%5Bmagazin%5D%5B1%5D=vul-sihvska-bud-28';
const STATE_FILE = 'state.json';

function sendTelegram(message) {
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
    axios.post(url, {
        chat_id: CHAT_ID,
        text: message,
        parse_mode: 'HTML'
    }).catch(err => {
        console.error('❌ Помилка відправки в Telegram:', err.message);
    });
}

function saveState(count) {
    fs.writeFileSync(STATE_FILE, JSON.stringify({ count, timestamp: new Date().toISOString() }));
}

function loadState() {
    if (fs.existsSync(STATE_FILE)) {
        const data = fs.readFileSync(STATE_FILE, 'utf8');
        return JSON.parse(data);
    }
    return { count: 0 };
}

async function checkProducts() {
    try {
        console.log('🔍 Перевіряю сторінку...');
        const { data } = await axios.get(URL, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });

        const $ = cheerio.load(data);
        const productBlocks = $('.product-block'); // кожен товар
        const currentCount = productBlocks.length;

        console.log(`✅ Знайдено товарів: ${currentCount}`);

        const state = loadState();

        if (state.count === 0) {
            console.log('Перший запуск — зберігаю стан.');
            saveState(currentCount);
            sendTelegram(`🚀 Бот запущено! Початок відстеження.\nТоварів: <b>${currentCount}</b>`);
        } else if (currentCount > state.count) {
            const newCount = currentCount - state.count;
            console.log(`🎉 З'явилося ${newCount} нових товарів!`);

            // Отримуємо нові товари (від state.count до кінця)
            for (let i = state.count; i < currentCount; i++) {
                const $block = $(productBlocks[i]);

                const $link = $block.find('.product-link');
                const name = $link.find('.name').text().trim();
                const href = $link.attr('href') || '';
                const fullUrl = `https://euroshops.com.ua${href}`;

                const imgSrc = $block.find('.product-image-wrapper img').attr('src');
                const fullImgUrl = `https://euroshops.com.ua${imgSrc}`; // фото

                const price = $block.find('.main-price span:first-child').text().trim();
                const currency = $block.find('.main-price .currency').text().trim();
                const fullPrice = `${price} ${currency}`; // "189 грн"

                const message = `
🆕 <b>Новий товар!</b>
📦 <i>${name}</i>
💰 <b>${fullPrice}</b>
🖼️ <a href="${fullImgUrl}">📷 Переглянути фото</a>
🔗 <a href="${fullUrl}">Перейти до товару</a>
                `;

                sendTelegram(message);
            }

            saveState(currentCount);
        } else if (currentCount < state.count) {
            console.log('Кількість товарів зменшилася — оновлюю стан.');
            saveState(currentCount);
        } else {
            console.log('❌ Змін не виявлено.');
        }
    } catch (error) {
        console.error('❌ Помилка при перевірці:', error.message);
    }
}
// === ЗАПУСК ===
console.log('⏰ Бот запущено. Перевірка кожні 5 хвилин...');
checkProducts();
cron.schedule('*/5 * * * *', checkProducts);