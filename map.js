(function () {
  function start() {
    document.querySelectorAll('.gm-stolpersteine').forEach(function (section) {
      if (section.dataset.ready) return;
      section.dataset.ready = '1';
      if (!window.L) {
        section.querySelector('.gm-map-note').hidden = false;
        return;
      }
      var features = JSON.parse(section.querySelector('.gm-map-data').textContent);
      var map = L.map(section.querySelector('.gm-map')).setView([52.013, 4.710], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      function element(tag, text) {
        var el = document.createElement(tag);
        if (text) el.textContent = text;
        return el;
      }
      function link(label, url) {
        var a = element('a', label);
        a.href = url;
        return a;
      }
      var square = L.divIcon({
        className: 'gm-square-marker',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        popupAnchor: [0, -7],
        html: '<span aria-hidden="true"></span>'
      });
      var markers = features.map(function (f) {
        var p = f.properties, box = element('div'), ul = element('ul');
        box.className = 'gm-popup';
        box.appendChild(element('h3', p.name));
        if (p.status.indexOf('Voorlopig') === 0) box.appendChild(element('p', 'Voorlopige positie bij nummer 12.'));
        if (p.route) box.appendChild(link('Bekijk de routepagina', p.route));
        p.personen.forEach(function (person) {
          var li = element('li');
          li.appendChild(element('strong', person.naam));
          li.appendChild(element('div', 'Geboren ' + person.geboortedatum + ' te ' + person.geboren));
          li.appendChild(element('div', 'Overleden ' + person.overleden + ' te ' + person.plaats_overlijden));
          if (person.verhaal) li.appendChild(link('Lees het verhaal', person.verhaal));
          if (person.afbeelding) {
            var photoLink = link('', person.afbeeldingsbron);
            var photo = element('img');
            photo.src = person.afbeelding;
            photo.alt = person.afbeelding_alt || ('Afbeelding van de Stolperstein voor ' + person.naam);
            photo.loading = 'lazy';
            photoLink.appendChild(photo);
            photoLink.appendChild(element('span', 'Foto op Wikimedia Commons'));
            li.appendChild(photoLink);
          }
          ul.appendChild(li);
        });
        box.appendChild(ul);
        var xy = f.geometry.coordinates;
        if (p.status && p.status.indexOf('Straatindicatie') !== -1) box.appendChild(element('p', 'Kaartpunt is een indicatie op straatniveau.'));
        return L.marker([xy[1], xy[0]], {title: p.name, icon: square}).addTo(map).bindPopup(box, {maxWidth: 340, maxHeight: 350});
      });
      if (markers.length) map.fitBounds(L.featureGroup(markers).getBounds(), {padding: [25, 25], maxZoom: 15});
      section.querySelectorAll('.gm-show').forEach(function (button) {
        button.addEventListener('click', function () {
          var marker = markers[Number(button.dataset.index)];
          if (!marker) return;
          section.querySelector('.gm-map').scrollIntoView({behavior: 'smooth', block: 'center'});
          map.setView(marker.getLatLng(), 17);
          marker.openPopup();
        });
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
