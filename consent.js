/*
 * Согласие на cookie / аналитику.
 *
 * Логика:
 *  - выбор пользователя хранится в localStorage под ключом STORAGE_KEY
 *    ("granted" | "denied");
 *  - пока выбора нет — показываем баннер, счётчик НЕ загружаем;
 *  - "Принять" → сохраняем выбор и загружаем счётчик;
 *  - "Отклонить" → сохраняем выбор, счётчик не загружается;
 *  - на privacy.html есть кнопка «Отозвать согласие» — она вызывает
 *    window.hkConsent.reset() и баннер покажется снова.
 *
 * Без согласия (выбор не сделан или «Отклонить») отправляется один
 * анонимный хит на /watch/<id> — аналог <noscript>-пикселя Метрики, но
 * запросом без cookie: credentials:"omit" не отправляет и не сохраняет
 * cookie ни на нашем домене, ни на mc.yandex.ru. В Метрике такой визит
 * виден как просмотр без идентификатора посетителя (не будет «новых /
 * вернувшихся», карты кликов и данных о браузере).
 *
 * Номер счётчика — COUNTER_ID, код счётчика — в loadAnalytics().
 * Тег <noscript><img src="https://mc.yandex.ru/watch/..."></noscript>
 * из сниппета в разметку НЕ добавлять — обычный <img> ставит cookie
 * до получения согласия; его роль выполняет sendAnonymousHit().
 */
(function () {
  "use strict";

  var STORAGE_KEY = "hk_consent";
  var COUNTER_ID = 111971334;
  var anonymousHitSent = false;

  function sendAnonymousHit() {
    if (!COUNTER_ID || anonymousHitSent || typeof fetch !== "function") return;
    anonymousHitSent = true;
    var url =
      "https://mc.yandex.ru/watch/" + COUNTER_ID +
      "?page-url=" + encodeURIComponent(location.href) +
      "&page-ref=" + encodeURIComponent(document.referrer);
    try {
      fetch(url, {
        mode: "no-cors",
        credentials: "omit",
        cache: "no-store",
        keepalive: true,
        referrerPolicy: "no-referrer-when-downgrade"
      }).catch(function () {});
    } catch (e) {
      /* сеть недоступна / блокировщик — молча пропускаем */
    }
  }

  function loadAnalytics() {
    /* Яндекс Метрика — код счётчика из кабинета, вызывается только после «Принять» */
    (function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=' + COUNTER_ID, 'ym');

    ym(COUNTER_ID, 'init', {ssr:true, clickmap:true, referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
  }

  function read() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function write(value) {
    try {
      if (value === null) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, value);
      }
    } catch (e) {
      /* приватный режим / storage отключён — просто не запоминаем */
    }
  }

  function apply(value) {
    var banner = document.getElementById("cookie-banner");
    document.documentElement.classList.toggle("has-cookie-banner", !value && !!banner);
    if (value === "granted") {
      if (banner) banner.hidden = true;
      loadAnalytics();
    } else if (value === "denied") {
      if (banner) banner.hidden = true;
      sendAnonymousHit();
    } else {
      if (banner) banner.hidden = false;
      sendAnonymousHit();
    }
    document.dispatchEvent(new CustomEvent("hk:consent", { detail: value }));
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-consent]");
    if (!button) return;
    var value = button.getAttribute("data-consent");
    write(value);
    apply(value);
  });

  window.hkConsent = {
    counterId: COUNTER_ID,
    get: read,
    reset: function () {
      write(null);
      apply(null);
    }
  };

  apply(read());
})();
