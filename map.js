(function () {
  function el(tag, text) {
    var node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function addLink(parent, label, url) {
    var a = el('a', label);
    a.href = url;
    parent.appendChild(a);
    return a;
  }
  function coordinatesFor(feature) {
    var value = feature.properties && feature.properties.locatie;
    if (typeof value === 'string') {
      var decimals = value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*[-+]?\d+(?:\.\d+)?)?\s*$/);
      if (decimals) return [Number(decimals[2]), Number(decimals[1])];
      var dms = value.match(/(\d+)\s*[°º]\s*(\d+)\s*['′]\s*([\d.]+)\s*["″]?\s*([NS]).*?(\d+)\s*[°º]\s*(\d+)\s*['′]\s*([\d.]+)\s*["″]?\s*([EW])/i);
      if (dms) {
        var lat = Number(dms[1]) + Number(dms[2]) / 60 + Number(dms[3]) / 3600;
        var lon = Number(dms[5]) + Number(dms[6]) / 60 + Number(dms[7]) / 3600;
        if (dms[4].toUpperCase() === 'S') lat = -lat;
        if (dms[8].toUpperCase() === 'W') lon = -lon;
        return [lon, lat];
      }
    }
    return feature.geometry.coordinates;
  }
  function originalImageUrl(url) {
    try {
      var parsed = new URL(url, window.location.href);
      if (parsed.hostname !== 'thumb.wikimedia.org' || parsed.pathname.indexOf('/commons/thumb/') === -1) return url;
      parsed.hostname = 'upload.wikimedia.org';
      parsed.pathname = parsed.pathname.replace('/commons/thumb/', '/commons/');
      var parts = parsed.pathname.split('/');
      parts.pop();
      parsed.pathname = parts.join('/');
      parsed.search = '';
      return parsed.href;
    } catch (e) { return url; }
  }
  function addScrollHints(box) {
    var content = el('div'), up = el('button', '⌃'), down = el('button', '⌄');
    content.className = 'gm-popup-scroll';
    while (box.firstChild) content.appendChild(box.firstChild);
    up.type = down.type = 'button';
    up.className = 'gm-scroll-hint gm-scroll-up';
    down.className = 'gm-scroll-hint gm-scroll-down';
    up.setAttribute('aria-label', 'Omhoog scrollen');
    down.setAttribute('aria-label', 'Omlaag scrollen');
    box.appendChild(content); box.appendChild(up); box.appendChild(down);
    function update() {
      up.hidden = content.scrollTop <= 2;
      down.hidden = content.scrollTop + content.clientHeight >= content.scrollHeight - 2;
    }
    up.addEventListener('click', function () { content.scrollBy({top: -150, behavior: 'smooth'}); });
    down.addEventListener('click', function () { content.scrollBy({top: 150, behavior: 'smooth'}); });
    content.addEventListener('scroll', update);
    requestAnimationFrame(update);
  }
  function renderPerson(parent, person) {
    var li = el('li'), row = el('div'), name = el('strong', person.naam || '');
    row.className = 'gm-person-row';
    row.appendChild(name);
    if (person.afbeelding) {
      var photoLink = el('a');
      photoLink.className = 'gm-person-photo';
      photoLink.href = originalImageUrl(person.afbeelding);
      photoLink.target = '_blank';
      photoLink.rel = 'noopener';
      photoLink.style.cssText = 'float: right; margin-left: 15px; margin-bottom: 10px;';
      var photo = el('img');
      photo.src = person.afbeelding;
      photo.alt = person.afbeelding_alt || ('Afbeelding van de Stolperstein voor ' + (person.naam || ''));
      photo.loading = 'lazy';
      photo.style.cssText = 'float: right; margin-left: 15px; margin-bottom: 10px;';
      photoLink.appendChild(photo);
      row.appendChild(photoLink);
      var source = addLink(row, 'Wikimedia Commons', person.afbeeldingsbron || person.afbeelding);
      source.className = 'gm-image-source';
      source.target = '_blank';
      source.rel = 'noopener';
    }
    li.appendChild(row);
    li.appendChild(document.createTextNode('Geboren ' + (person.geboortedatum || '') + ' te ' + (person.geboren || '')));
    li.appendChild(document.createElement('br'));
    li.appendChild(document.createTextNode('Overleden ' + (person.overleden || '') + ' te ' + (person.plaats_overlijden || '')));
    if (person.verhaal) {
      li.appendChild(document.createTextNode(' · '));
      addLink(li, 'Lees het verhaal', person.verhaal);
    }
    parent.appendChild(li);
  }
  function renderList(section, features, pending) {
    var container = section.querySelector('.gm-addresses');
    if (!container) return;
    container.textContent = '';
    var groups = Object.create(null), order = [];
    features.forEach(function (feature, index) {
      var p = feature.properties || feature;
      var address = (p.name || '').trim();
      var match = address.match(/^(.*?)(?:\s+(\d+\s*[a-zA-Z]?(?:[-/]\w+)?))(?:,\s*.*)?$/);
      var street = match ? match[1].trim() : p.name;
      var key = street.toLocaleLowerCase();
      if (!groups[key]) { groups[key] = {street: street, items: []}; order.push(key); }
      var group = groups[key], addressKey = address.toLocaleLowerCase().replace(/\s+/g, ' ');
      var item = group.items.find(function (existing) { return existing.key === addressKey; });
      if (item) {
        item.p.personen = (item.p.personen || []).concat(p.personen || []);
      } else {
        group.items.push({p: Object.assign({}, p), index: index, key: addressKey});
      }
    });
    order.sort(function (a, b) { return groups[a].street.localeCompare(groups[b].street, 'nl'); });
    order.forEach(function (key) {
      var group = groups[key], outer;
      group.items.sort(function (a, b) { return a.p.name.localeCompare(b.p.name, 'nl', {numeric: true, sensitivity: 'base'}); });
      if (group.items.length === 1) {
        var single = group.items[0];
        outer = document.createElement('details');
        outer.className = 'gm-single';
        outer.appendChild(el('summary', single.p.name + ' (' + ((single.p.personen || []).length) + ')'));
        if (!pending) {
          var button = el('button', 'Toon op kaart');
          button.type = 'button'; button.className = 'gm-show'; button.dataset.index = single.index;
          outer.appendChild(button);
        }
        var ul = el('ul'); ul.className = 'gm-people';
        (single.p.personen || []).forEach(function (person) { renderPerson(ul, person); });
        outer.appendChild(ul);
      } else {
        outer = document.createElement('details');
        outer.className = 'gm-street';
        outer.appendChild(el('summary', group.street + ' (' + group.items.length + ')'));
        group.items.forEach(function (item) {
          var house = document.createElement('details');
          house.className = 'gm-house';
          house.appendChild(el('summary', item.p.name + ' (' + ((item.p.personen || []).length) + ')'));
          if (!pending) {
            var button = el('button', 'Toon op kaart');
            button.type = 'button'; button.className = 'gm-show'; button.dataset.index = item.index;
            house.appendChild(button);
          }
          var ul = el('ul'); ul.className = 'gm-people';
          (item.p.personen || []).forEach(function (person) { renderPerson(ul, person); });
          house.appendChild(ul);
          outer.appendChild(house);
        });
      }
      container.appendChild(outer);
    });
  }
  function initialize(section, features, pending) {
    var note = section.querySelector('.gm-data-error');
    if (note) note.remove();
    if (pending && pending.length) {
      var heading = el('h2', 'Adressen waarvan de kaartpositie nog wordt gecontroleerd');
      var pendingList = el('div'); pendingList.className = 'gm-addresses gm-pending-addresses';
      section.appendChild(heading); section.appendChild(pendingList);
      renderList({querySelector: function () { return pendingList; }}, pending, true);
    }
    if (!window.L) {
      var mapNote = section.querySelector('.gm-map-note');
      if (mapNote) mapNote.hidden = false;
      return;
    }
    var map = L.map(section.querySelector('.gm-map')).setView([52.013, 4.710], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    var square = L.divIcon({className: 'gm-square-marker', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -7], html: '<span aria-hidden="true"></span>'});
    var markers = features.map(function (f) {
      var p = f.properties, box = el('div'), ul = el('ul');
      box.className = 'gm-popup';
      ul.className = 'gm-people';
      box.appendChild(el('h3', p.name + ' (' + ((p.personen || []).length) + ')'));
      if (p.status && p.status.indexOf('Voorlopig') === 0) box.appendChild(el('p', 'Voorlopige positie bij nummer 12.'));
      if (p.route) addLink(box, 'Bekijk de routepagina', p.route);
      (p.personen || []).forEach(function (person) { renderPerson(ul, person); });
      box.appendChild(ul);
      var xy = coordinatesFor(f);
      if (p.status && p.status.indexOf('Straatindicatie') !== -1) box.appendChild(el('p', 'Kaartpunt is een indicatie op straatniveau.'));
      addScrollHints(box);
      return L.marker([xy[1], xy[0]], {title: p.name, icon: square}).addTo(map).bindPopup(box, {
        minWidth: 280,
        maxWidth: 310,
        maxHeight: 400,
        autoPan: true,
        autoPanPadding: [28, 28],
        keepInView: true
      });
    });
    section.gmMapState = {features: features, markers: markers, map: map};
    var landmarks = [
      {name: 'Voormalige synagoge — Turfmarkt 23', coordinates: [4.70821, 52.01193], description: 'In 1798 kocht de joodse gemeente Gouda een voormalige doopsgezinde schuilkerk en richtte die in als synagoge.\nOmdat het gebouw bouwvallig was, werd met ingezameld geld een nieuwe synagoge gebouwd.\nDeze synagoge aan de Turfmarkt werd op 14 september 1827 ingewijd. Na een eeuw van bloei vierde de gemeente in 1927 het jubileum in een gerestaureerd gebouw. Na de oorlog verkocht de joodse gemeente de synagoge aan de Vrije Evangelische Gemeente.'},
      {name: 'Metaheerhuis — Teixeira de Mattoshof', coordinates: [4.712939, 52.009267], description: 'In de tuin van het voormalige Centraal Israëlitisch Tehuis bevindt zich nog het oorspronkelijke metaheerhuis, huis der reiniging, thans een monument voor de 390 omgebrachte Goudse joden.'},
      {name: 'Joodse Poortje — Jeruzalemstraat 6', coordinates: [4.7129333, 52.0110667], description: 'Het Joodse Poortje in Gouda is een bakstenen herinneringsmonument in het Raoul Wallenbergplantsoen (aan de Jeruzalemstraat) ter nagedachtenis aan de meer dan 300 vermoorde Goudse Joden uit de Tweede Wereldoorlog. Oorspronkelijk vormde het de toegangspoort van de voormalige Joodse begraafplaats aan de Boelekade die in 1976 werd geruimd.', bold: ['Joodse Poortje', 'bakstenen herinneringsmonument in het Raoul Wallenbergplantsoen (aan de Jeruzalemstraat) ter nagedachtenis aan de meer dan 300 vermoorde Goudse Joden uit de Tweede Wereldoorlog']}
    ];
    var star = L.divIcon({className: 'gm-landmark-marker', iconSize: [24, 24], iconAnchor: [12, 12], popupAnchor: [0, -12], html: '<span aria-hidden="true">✡</span>'});
    var landmarkMarkers = landmarks.map(function (landmark) {
      var box = el('div'); box.className = 'gm-popup gm-landmark-popup';
      box.appendChild(el('h3', landmark.name));
      var description = el('p'); description.className = 'gm-landmark-description';
      if (landmark.bold) {
        var text = landmark.description, first = landmark.bold[0], second = landmark.bold[1];
        var firstAt = text.indexOf(first), secondAt = text.indexOf(second);
        description.appendChild(document.createTextNode(text.slice(0, firstAt)));
        description.appendChild(el('strong', first));
        description.appendChild(document.createTextNode(text.slice(firstAt + first.length, secondAt)));
        description.appendChild(el('strong', second));
        description.appendChild(document.createTextNode(text.slice(secondAt + second.length)));
      } else description.textContent = landmark.description;
      box.appendChild(description);
      addScrollHints(box);
      return L.marker([landmark.coordinates[1], landmark.coordinates[0]], {title: landmark.name, icon: star}).addTo(map).bindPopup(box, {
        minWidth: 280,
        maxWidth: 310,
        maxHeight: 400,
        autoPan: true,
        autoPanPadding: [28, 28],
        keepInView: true
      });
    });
    var allMarkers = markers.concat(landmarkMarkers);
    if (allMarkers.length) map.fitBounds(L.featureGroup(allMarkers).getBounds(), {padding: [25, 25], maxZoom: 15});
    section.querySelectorAll('.gm-show').forEach(function (button) {
      button.addEventListener('click', function () {
        var marker = markers[Number(button.dataset.index)];
        if (!marker) return;
        section.querySelector('.gm-map').scrollIntoView({behavior: 'smooth', block: 'center'});
        map.setView(marker.getLatLng(), 17); marker.openPopup();
      });
    });
  }
  function start() {
    document.querySelectorAll('.gm-stolpersteine-search .gm-name-search').forEach(function (form) {
      var next = form.querySelector('.gm-search-next');
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = form.querySelector('input[name="naam"]');
        var status = form.parentNode.querySelector('.gm-search-status');
        var query = normalizeName(input ? input.value : '');
        if (!query) { if (status) status.textContent = 'Vul een naam in.'; next.hidden = true; return; }
        var mapSection = Array.prototype.find.call(document.querySelectorAll('.gm-stolpersteine'), function (candidate) {
          return candidate.gmMapState && candidate.gmMapState.markers.length;
        });
        if (!mapSection) { if (status) status.textContent = 'Er staat geen geladen kaart op deze pagina.'; next.hidden = true; return; }
        var state = mapSection.gmMapState, best = null;
        var matches = [];
        state.features.forEach(function (feature, index) {
          var people = feature.properties && feature.properties.personen || [];
          people.forEach(function (person) {
            var score = nameSimilarity(query, normalizeName(person.naam || ''));
            var candidate = {score: score, feature: feature, index: index, person: person};
            matches.push(candidate);
            if (!best || score > best.score) best = candidate;
          });
        });
        if (!best || best.score < 0.42) {
          if (status) status.textContent = 'Geen passende naam gevonden.';
          next.hidden = true;
          return;
        }
        matches = matches.filter(function (candidate) { return candidate.score >= Math.max(0.42, best.score - 0.12); });
        matches.sort(function (a, b) { return b.score - a.score; });
        form.gmSearchMatches = matches;
        form.gmSearchIndex = 0;
        form.gmSearchMap = mapSection;
        next.hidden = matches.length < 2;
        showSearchMatch(form, status, 0);
      });
      next.addEventListener('click', function () {
        var status = form.parentNode.querySelector('.gm-search-status');
        if (!form.gmSearchMatches || form.gmSearchMatches.length < 2) return;
        form.gmSearchIndex = (form.gmSearchIndex + 1) % form.gmSearchMatches.length;
        showSearchMatch(form, status, form.gmSearchIndex);
      });
    });
    document.querySelectorAll('.gm-stolpersteine').forEach(function (section) {
      if (section.dataset.ready) return;
      section.dataset.ready = '1';
      var dataNode = section.querySelector('.gm-map-data'), features;
      try { features = dataNode ? JSON.parse(dataNode.textContent) : null; } catch (e) { features = null; }
      if (Array.isArray(features)) {
        if (section.dataset.display !== 'map') renderList(section, features, false);
        if (section.dataset.display !== 'list') initialize(section, features, []);
        return;
      }
      var source = document.createElement('script');
      source.src = section.dataset.locationsScriptUrl;
      source.onload = function () {
        var data = window.gmStolpersteineData || window.GM_STOLPERSTEINE_DATA;
        if (!data || !Array.isArray(data.features)) { source.onerror(); return; }
        if (section.dataset.display !== 'map') renderList(section, data.features, false);
        if (section.dataset.display !== 'list') initialize(section, data.features, []);
      };
      source.onerror = function () {
        var note = section.querySelector('.gm-data-error');
        if (note) note.textContent = 'De gegevens konden niet worden geladen. Controleer of locations-data.js bereikbaar is.';
      };
      document.head.appendChild(source);
    });
  }
  function showSearchMatch(form, status, index) {
    var match = form.gmSearchMatches[index], state = form.gmSearchMap.gmMapState;
    var marker = state.markers[match.index];
    if (!marker) { if (status) status.textContent = 'De kaartlocatie kon niet worden getoond.'; return; }
    form.gmSearchMap.querySelector('.gm-map').scrollIntoView({behavior: 'smooth', block: 'center'});
    state.map.setView(marker.getLatLng(), 17);
    marker.openPopup();
    if (status) status.textContent = 'Passende naam (' + (index + 1) + ' van ' + form.gmSearchMatches.length + '): ' + match.feature.properties.name + ' — ' + match.person.naam + '.';
  }
  function normalizeName(value) {
    return String(value || '').toLocaleLowerCase('nl').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  }
  function editSimilarity(a, b) {
    if (!a || !b) return 0;
    var previous = [], current = [], i, j;
    for (j = 0; j <= b.length; j++) previous[j] = j;
    for (i = 1; i <= a.length; i++) {
      current[0] = i;
      for (j = 1; j <= b.length; j++) current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      previous = current;
      current = [];
    }
    return 1 - previous[b.length] / Math.max(a.length, b.length);
  }
  function nameSimilarity(query, name) {
    var queryTokens = query.split(' '), nameTokens = name.split(' ');
    var tokenScore = queryTokens.reduce(function (total, token) {
      return total + Math.max.apply(null, nameTokens.map(function (candidate) { return editSimilarity(token, candidate); }));
    }, 0) / queryTokens.length;
    return editSimilarity(query, name) * 0.55 + tokenScore * 0.45;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
