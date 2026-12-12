(function (global) {
  'use strict';

  function dayKeyFromDate(date) {
    if (!date || !Number.isFinite(date.getTime())) return '';
    return (
      date.getFullYear() +
      '-' +
      String(date.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(date.getDate()).padStart(2, '0')
    );
  }

  function recordDayKey(record) {
    if (!record || typeof record !== 'object') return '';
    if (typeof record.localDayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.localDayKey)) {
      return record.localDayKey;
    }
    if (record.completedAt) {
      var parsed = new Date(record.completedAt);
      if (Number.isFinite(parsed.getTime())) return dayKeyFromDate(parsed);
    }
    return '';
  }

  function formatShortDate(record, isEn) {
    if (record && record.completedAt) {
      var d = new Date(record.completedAt);
      if (Number.isFinite(d.getTime())) {
        return d.toLocaleDateString(isEn ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
      }
    }
    return '';
  }

  function createSvgElement(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    return el;
  }

  function renderProgressVisualCard(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var allRecords = Array.isArray(opts.records) ? opts.records : [];
    var isEn = opts.language === 'en';

    var card = document.createElement('article');
    card.className = 'card progress-visual-card';

    var head = document.createElement('div');
    head.className = 'progress-visual-head';
    var eyebrow = document.createElement('span');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = isEn ? 'ROUNDS TREND' : 'ДИНАМИКА КРУГОВ';
    var badge = document.createElement('small');
    var recent = allRecords
      .filter(function (r) { return r && Number(r.rounds) > 0; })
      .slice(0, 10)
      .sort(function (a, b) {
        var ta = a.completedAt ? Date.parse(a.completedAt) || 0 : 0;
        var tb = b.completedAt ? Date.parse(b.completedAt) || 0 : 0;
        return ta - tb;
      });
    badge.textContent = recent.length
      ? (isEn ? 'Last ' + recent.length : 'Последние ' + recent.length)
      : (isEn ? 'No data yet' : 'Нет данных');
    head.append(eyebrow, badge);
    card.append(head);

    if (!recent.length) {
      var empty = document.createElement('p');
      empty.className = 'progress-visual-empty';
      empty.textContent = isEn
        ? 'Complete your first workout to see your rounds trend and 28-day activity.'
        : 'После первой завершённой тренировки здесь появится график кругов и календарь за 28 дней.';
      card.append(empty);
    } else {
      var width = 320;
      var height = 118;
      var padX = 12;
      var padTop = 18;
      var padBottom = 22;
      var plotH = height - padTop - padBottom;
      var plotW = width - padX * 2;
      var maxRounds = Math.max.apply(
        null,
        recent.map(function (r) { return Math.max(1, Number(r.rounds) || 1); })
      );
      var maxScale = Math.max(maxRounds, 4);

      var svg = createSvgElement('svg', {
        class: 'progress-trend-svg',
        viewBox: '0 0 ' + width + ' ' + height,
        role: 'img',
        'aria-label': isEn ? 'Rounds trend bar chart' : 'График кругов по тренировкам'
      });

      [0.25, 0.5, 0.75, 1].forEach(function (ratio) {
        var y = Math.round((padTop + plotH * (1 - ratio)) * 10) / 10;
        svg.appendChild(
          createSvgElement('line', {
            x1: padX,
            y1: y,
            x2: width - padX,
            y2: y,
            class: 'progress-trend-grid'
          })
        );
      });

      var count = recent.length;
      var step = plotW / Math.max(1, count);
      var barW = Math.min(26, Math.max(10, Math.floor(step * 0.58)));

      recent.forEach(function (rec, idx) {
        var val = Math.max(0, Number(rec.rounds) || 0);
        var h = Math.max(6, (val / maxScale) * plotH);
        var x = padX + step * idx + (step - barW) / 2;
        var y = padTop + plotH - h;
        var isPeak = val === maxRounds && val > 0;

        svg.appendChild(
          createSvgElement('rect', {
            x: x.toFixed(1),
            y: y.toFixed(1),
            width: barW.toFixed(1),
            height: h.toFixed(1),
            rx: 5,
            class: 'progress-trend-bar' + (isPeak ? ' is-peak' : '')
          })
        );

        var valText = createSvgElement('text', {
          x: (x + barW / 2).toFixed(1),
          y: Math.max(11, y - 5).toFixed(1),
          'text-anchor': 'middle',
          class: 'progress-trend-val' + (isPeak ? ' is-peak' : '')
        });
        valText.textContent = String(val);
        svg.appendChild(valText);

        if (idx === 0 || idx === count - 1 || count <= 5) {
          var dateStr = formatShortDate(rec, isEn) || String(idx + 1);
          var lbl = createSvgElement('text', {
            x: (x + barW / 2).toFixed(1),
            y: height - 4,
            'text-anchor': 'middle',
            class: 'progress-trend-axis'
          });
          lbl.textContent = dateStr;
          svg.appendChild(lbl);
        }
      });

      card.append(svg);
    }

    var activeDaysMap = Object.create(null);
    allRecords.forEach(function (rec) {
      var k = recordDayKey(rec);
      if (k) activeDaysMap[k] = (activeDaysMap[k] || 0) + 1;
    });

    var streakWrap = document.createElement('div');
    streakWrap.className = 'progress-heatmap-wrap';
    var streakHead = document.createElement('div');
    streakHead.className = 'progress-visual-head';
    var streakTitle = document.createElement('span');
    streakTitle.className = 'eyebrow';
    streakTitle.textContent = isEn ? '28-DAY CONSISTENCY' : 'АКТИВНОСТЬ · 28 ДНЕЙ';
    var activeCount = 0;

    var cells = document.createElement('div');
    cells.className = 'progress-heatmap-grid';
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    for (var offset = 27; offset >= 0; offset--) {
      var day = new Date(today.getTime() - offset * 86400000);
      var key = dayKeyFromDate(day);
      var hits = activeDaysMap[key] || 0;
      if (hits > 0) activeCount += 1;
      var cell = document.createElement('span');
      cell.className =
        'progress-heatmap-cell' +
        (hits >= 2 ? ' is-high' : hits === 1 ? ' is-active' : '') +
        (offset === 0 ? ' is-today' : '');
      cell.title = key + (hits ? ' (' + hits + ')' : '');
      cell.setAttribute('aria-label', key + ': ' + hits);
      cells.append(cell);
    }

    var streakSub = document.createElement('small');
    streakSub.textContent = isEn
      ? activeCount + ' / 28 days'
      : activeCount + ' из 28 дн.';
    streakHead.append(streakTitle, streakSub);
    streakWrap.append(streakHead, cells);
    card.append(streakWrap);

    return card;
  }

  function renderSharePosterBlob(options) {
    return new Promise(function (resolve) {
      try {
        var opts = options || {};
        var isEn = Boolean(opts.isEn);
        var rounds = Math.max(0, Number(opts.rounds) || 0);
        var durationText = String(opts.durationText || '0:00');
        var avgText = String(opts.avgText || '—');
        var bestText = String(opts.bestText || '—');
        var compText = String(opts.compositionText || '');

        var canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1350;
        var ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        var grad = ctx.createLinearGradient(0, 0, 1080, 1350);
        grad.addColorStop(0, '#0e1c3e');
        grad.addColorStop(0.55, '#0a1430');
        grad.addColorStop(1, '#050b1b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1350);

        ctx.fillStyle = 'rgba(2, 151, 222, 0.16)';
        ctx.beginPath();
        ctx.arc(880, 210, 310, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(252, 115, 77, 0.14)';
        ctx.beginPath();
        ctx.arc(180, 1120, 260, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38bdf8';
        ctx.font = '800 34px system-ui, -apple-system, sans-serif';
        ctx.fillText('CINDY / COACH V3.2', 88, 128);

        ctx.fillStyle = 'rgba(240, 247, 255, 0.65)';
        ctx.font = '700 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(isEn ? 'WORKOUT COMPLETED' : 'ТРЕНИРОВКА ЗАВЕРШЕНА', 88, 220);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 184px system-ui, -apple-system, sans-serif';
        ctx.fillText(String(rounds), 84, 430);

        ctx.fillStyle = '#fc734d';
        ctx.font = '800 54px system-ui, -apple-system, sans-serif';
        ctx.fillText(String(opts.roundsLabel || (isEn ? 'ROUNDS' : 'КРУГОВ')).toUpperCase(), 88, 505);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(88, 575);
        ctx.lineTo(992, 575);
        ctx.stroke();

        var stats = [
          [isEn ? 'DURATION' : 'ВРЕМЯ', durationText],
          [isEn ? 'AVG LAP' : 'СРЕДНИЙ КРУГ', avgText],
          [isEn ? 'BEST LAP' : 'ЛУЧШИЙ КРУГ', bestText]
        ];
        stats.forEach(function (pair, i) {
          var sx = 88 + i * 315;
          ctx.fillStyle = 'rgba(240, 247, 255, 0.6)';
          ctx.font = '700 24px system-ui, -apple-system, sans-serif';
          ctx.fillText(pair[0], sx, 650);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 58px system-ui, -apple-system, sans-serif';
          ctx.fillText(pair[1], sx, 725);
        });

        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(88, 825, 904, 170);
        ctx.fillStyle = 'rgba(240, 247, 255, 0.6)';
        ctx.font = '700 22px system-ui, -apple-system, sans-serif';
        ctx.fillText(isEn ? 'ROUND STRUCTURE' : 'СОСТАВ КРУГА', 120, 880);
        ctx.fillStyle = '#f0f7ff';
        ctx.font = '600 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(compText.slice(0, 44), 120, 945);

        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 30px system-ui, -apple-system, sans-serif';
        ctx.fillText('@cindy_coach_v3_bot', 88, 1245);

        canvas.toBlob(function (blob) {
          resolve(blob || null);
        }, 'image/png');
      } catch (_) {
        resolve(null);
      }
    });
  }

  global.CINDYProgressVisualsV32 = Object.freeze({
    renderProgressVisualCard: renderProgressVisualCard,
    renderSharePosterBlob: renderSharePosterBlob
  });
})(typeof window !== 'undefined' ? window : globalThis);
