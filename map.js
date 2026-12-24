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
  function renderPerson(parent, person) {
    var li = el('li'), row = el('div'), name = el('strong', person.naam || '');
    row.className = 'gm-person-row';
    row.appendChild(name);
    if (person.afbeelding) {
      var photoLink = el('a');
      photoLink.className = 'gm-person-photo';
      photoLink.href = person.afbeeldingsbron || person.afbeelding;
      photoLink.target = '_blank';
      photoLink.rel = 'noopener';
      var photo = el('img');
      photo.src = person.afbeelding;
      photo.alt = person.afbeelding_alt || ('Afbeelding van de Stolperstein voor ' + (person.naam || ''));
      photo.loading = 'lazy';
      photoLink.appendChild(photo);
      photoLink.appendChild(el('span', 'Foto op Wikimedia Commons'));
      row.appendChild(photoLink);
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
      var match = (p.name || '').match(/^(.*?)(?:\s+(\d+\s*[a-zA-Z]?(?:[-/]\w+)?))$/);
      var street = match ? match[1].trim() : p.name;
      var key = street.toLocaleLowerCase();
      if (!groups[key]) { groups[key] = {street: street, items: []}; order.push(key); }
      groups[key].items.push({p: p, index: index});
    });
    order.sort(function (a, b) { return groups[a].street.localeCompare(groups[b].street, 'nl'); });
    order.forEach(function (key) {
      var group = groups[key], outer;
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
      box.appendChild(el('h3', p.name));
      if (p.status && p.status.indexOf('Voorlopig') === 0) box.appendChild(el('p', 'Voorlopige positie bij nummer 12.'));
      if (p.route) addLink(box, 'Bekijk de routepagina', p.route);
      (p.personen || []).forEach(function (person) { renderPerson(ul, person); });
      box.appendChild(ul);
      var xy = f.geometry.coordinates;
      if (p.status && p.status.indexOf('Straatindicatie') !== -1) box.appendChild(el('p', 'Kaartpunt is een indicatie op straatniveau.'));
      return L.marker([xy[1], xy[0]], {title: p.name, icon: square}).addTo(map).bindPopup(box, {maxWidth: 340, maxHeight: 350});
    });
    if (markers.length) map.fitBounds(L.featureGroup(markers).getBounds(), {padding: [25, 25], maxZoom: 15});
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
    document.querySelectorAll('.gm-stolpersteine').forEach(function (section) {
      if (section.dataset.ready) return;
      section.dataset.ready = '1';
      var dataNode = section.querySelector('.gm-map-data'), features;
      try { features = dataNode ? JSON.parse(dataNode.textContent) : null; } catch (e) { features = null; }
      if (Array.isArray(features)) { initialize(section, features, []); return; }
      Promise.all([
        fetch(section.dataset.locationsUrl).then(function (response) { if (!response.ok) throw new Error('Locaties niet bereikbaar'); return response.json(); }),
        fetch(section.dataset.pendingUrl).then(function (response) { if (!response.ok) return []; return response.json(); }).catch(function () { return []; })
      ]).then(function (results) {
        if (!results[0] || !Array.isArray(results[0].features)) throw new Error('Ongeldig locatiebestand');
        renderList(section, results[0].features, false);
        initialize(section, results[0].features, Array.isArray(results[1]) ? results[1] : []);
      }).catch(function () {
        var note = section.querySelector('.gm-data-error');
        if (note) note.textContent = 'De gegevens konden niet worden geladen. Controleer of locations.geojson bereikbaar is.';
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
