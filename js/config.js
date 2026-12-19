/* Настройки сайта. Меняются здесь – вёрстку трогать не нужно.
   null = данных пока нет, строка в PENDING.md. */
window.SITE = {
  url: 'https://proekty-online.ru/',   // D-01: адрес сайта (canonical, og, sitemap – тоже поменять)
  tgBot: null,                        // P-01: ник бота анкеты в Telegram, без @
  vkGroup: null,                      // P-02: короткое имя или club123 сообщества VK с ботом анкеты
  ymId: null,                         // P-03: номер счётчика Яндекс Метрики

  /* Партнёры: код метки -> имя. Новый партнёр = новая строка.
     Ссылка на всю страницу: адрес/?ref=код. На один сегмент: адрес/?ref=код&door=venues
     (masters | studios | venues | events) – тогда видно только этот блок, процесс, вопросы и финал.
     Код – латиница и цифры, до 24 знаков. Имя уходит в заявку, на странице не показывается. */
  partners: {
  }
};

(function () {
  var root = document.documentElement;
  root.classList.add('js');
  // рамки «ждём: ID» у незакрытых данных – только по адресу с ?pending
  if (/[?&]pending(=|&|$)/.test(location.search)) root.classList.add('show-pending');
  // режим сегмента: ?door=venues – страница только для одного типа клиентов (стили в sections.css)
  var seg = new URLSearchParams(location.search).get('door');
  if (/^(masters|studios|venues|events)$/.test(seg)) root.dataset.seg = seg;
  // сравнение шрифта заголовков: ?h=unb|ora|jost (по умолчанию Forum). Убрать после выбора
  var h = new URLSearchParams(location.search).get('h');
  var fonts = { unb: 'Unbounded:wght@400', ora: 'Oranienbaum', jost: 'Jost:wght@400' };
  if (fonts[h]) {
    root.dataset.h = h;
    document.write('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=' + fonts[h] + '&display=swap">');
  }
})();
