const modal = document.querySelector("#modal");
const modalOkno = modal.querySelector(".modal-content");
const modalTytul = document.querySelector("#modalTytul");
const modalTekst = document.querySelector("#modalTekst");
const modalObraz = document.querySelector("#modalObraz");
const openBtn = document.querySelector("#openModal");
const closeBtn = document.querySelector("#closeModal");

function otworzModal(tytul, tekst, obrazSrc = "", obrazAlt = "") {
  modalTytul.textContent = tytul;
  modalTekst.textContent = tekst;

  if (obrazSrc) {
    modalObraz.src = obrazSrc;
    modalObraz.alt = obrazAlt;
    modalObraz.hidden = false;
  } else {
    modalObraz.hidden = true;
    modalObraz.removeAttribute("src");
  }
  modalOkno.classList.toggle("z-obrazem", Boolean(obrazSrc));

  modal.classList.add("show");
  document.body.classList.add("no-scroll");
  closeBtn.focus();
}

function zamknijModal() {
  modal.classList.remove("show");
  document.body.classList.remove("no-scroll");
}

openBtn.addEventListener("click", () => {
  otworzModal(
    "Komunikat",
    "Witamy na stronie EcoData! Dowiesz się tu, jak informatyka pomaga monitorować i chronić środowisko naturalne."
  );
});

closeBtn.addEventListener("click", zamknijModal);

// zamykanie po kliknięciu w przyciemnione tło
modal.addEventListener("click", (e) => {
  if (e.target === modal) zamknijModal();
});

// zamykanie klawiszem Esc
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal.classList.contains("show")) zamknijModal();
});

// komunikat w oknie modalnym
const formularz = document.querySelector(".contact-form");
formularz.addEventListener("submit", (e) => {
  e.preventDefault();
  const imie = document.querySelector("#name").value.trim();
  otworzModal(
    `Dziękujemy, ${imie}!`,
    "To formularz demonstracyjny — wiadomość nie została wysłana, ale wszystkie pola zostały poprawnie wypełnione."
  );
  formularz.reset();
});

// lista
const lista = document.querySelector("#lista");

document.querySelector("#dol").addEventListener("click", () => {
  lista.scrollBy({ top: 100, behavior: "smooth" });
});

document.querySelector("#gora").addEventListener("click", () => {
  lista.scrollTo({ top: 0, behavior: "smooth" });
});


const listaPunktow = document.querySelector("#listaPunktow");
const pogoda = document.querySelector("#pogoda");
let numerZapytania = 0;

// kolory wykresów
const KOLOR_ZIELONY = "#1f8a6a";
const KOLOR_ZLOTY = "#c98e2b";

Chart.defaults.font.family = "Arial, Helvetica, sans-serif";
Chart.defaults.color = "#61766d";
Chart.defaults.borderColor = "#dbe8e0";

const elementyListy = new Map(); //<li>
const markery = new Map();       // marker na mapie
let wybranyPunkt = null;

function pobierzJSON(url) {
  return fetch(url).then(response => {
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  });
}

function formatujDzien(dataISO) {
  const dni = [
    "Niedziela", "Poniedziałek", "Wtorek", "Środa",
    "Czwartek", "Piątek", "Sobota"
  ];
  const dataObj = new Date(dataISO + "T00:00");
  return `${dni[dataObj.getDay()]} (${dataObj.toLocaleDateString("pl-PL")})`;
}

function krotkiDzien(dataISO) {
  return new Date(dataISO + "T00:00").toLocaleDateString("pl-PL", {
    weekday: "short", day: "numeric", month: "numeric"
  });
}


/*Leaflet*/
const mapa = L.map("mapa").setView([52.0, 19.0], 6);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(mapa);

// własne ikony markerów
const ikona = L.divIcon({
  className: "znacznik",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -10]
});
const ikonaWybrana = L.divIcon({
  className: "znacznik znacznik-wybrany",
  iconSize: [26, 26],
  iconAnchor: [13, 13],
  popupAnchor: [0, -14]
});

// treść okienka informacyjnego
function opisPopup(punkt) {
  let html = `<strong>${punkt.nazwa}</strong><br>
    Województwo: ${punkt.wojewodztwo}<br>
    Współrzędne: ${punkt.lat}° N, ${punkt.lon}° E`;
  if (punkt.temperatura !== undefined) {
    html += `<br>Temperatura: ${punkt.temperatura} °C`;
  }
  if (punkt.pm10 !== undefined && punkt.pm10 !== null) {
    html += `<br>PM10: ${punkt.pm10} µg/m³ · PM2.5: ${punkt.pm25} µg/m³`;
  }
  return html;
}

function odswiezPopup(punkt) {
  const marker = markery.get(punkt);
  if (marker) marker.setPopupContent(opisPopup(punkt));
}

function pokazNaMapie(punkt) {
  if (wybranyPunkt && markery.get(wybranyPunkt)) {
    markery.get(wybranyPunkt).setIcon(ikona);
  }
  const marker = markery.get(punkt);
  marker.setIcon(ikonaWybrana);
  mapa.flyTo([punkt.lat, punkt.lon], 10, { duration: 0.8 });
  marker.openPopup();
}


//wybór miasta 
function wybierzPunkt(punkt) {
  elementyListy.forEach((li, p) => li.classList.toggle("wybrany", p === punkt));

  // przewinięcie listy tak, żeby wybrane miasto było widoczne
  const li = elementyListy.get(punkt);
  lista.scrollTo({
    top: li.offsetTop - lista.clientHeight / 2 + li.offsetHeight / 2,
    behavior: "smooth"
  });

  pokazNaMapie(punkt);
  wybranyPunkt = punkt;
  pokazPogode(punkt);
}


// pogoda dla wybranego miasta + wykres
let wykresPrognozy = null;

function pokazPogode(punkt) {
  const nr = ++numerZapytania;
  if (wykresPrognozy) {
    wykresPrognozy.destroy();
    wykresPrognozy = null;
  }
  pogoda.innerHTML = '<p class="ladowanie">Ładowanie danych...</p>';

  const urlPogoda = `https://api.open-meteo.com/v1/forecast?latitude=${punkt.lat}&longitude=${punkt.lon}&current=temperature_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=3&timezone=Europe%2FWarsaw`;
  const urlPowietrze = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${punkt.lat}&longitude=${punkt.lon}&current=pm10,pm2_5`;

  Promise.all([
    pobierzJSON(urlPogoda),
    pobierzJSON(urlPowietrze).catch(() => null) // jakość powietrza jest opcjonalna
  ])
    .then(([data, powietrze]) => {
      if (nr !== numerZapytania) return;

      const pm25 = powietrze ? `${powietrze.current.pm2_5} µg/m³` : "brak danych";
      const pm10 = powietrze ? `${powietrze.current.pm10} µg/m³` : "brak danych";

      punkt.temperatura = data.current.temperature_2m;
      if (powietrze) {
        punkt.pm10 = powietrze.current.pm10;
        punkt.pm25 = powietrze.current.pm2_5;
      }
      odswiezPopup(punkt);

      const wiersze = data.daily.time.map((dzien, i) => `
        <tr>
          <td>${formatujDzien(dzien)}</td>
          <td>${data.daily.temperature_2m_min[i]} °C</td>
          <td>${data.daily.temperature_2m_max[i]} °C</td>
          <td>${data.daily.precipitation_sum[i]} mm</td>
        </tr>`).join("");

      pogoda.innerHTML = `
        <h3>${punkt.nazwa}</h3>
        <p class="pogoda-meta">woj. ${punkt.wojewodztwo} · ${punkt.lat}° N, ${punkt.lon}° E</p>

        <div class="pogoda-kafle">
          <div class="kafel"><span>🌡️ Temperatura</span><strong>${data.current.temperature_2m} °C</strong></div>
          <div class="kafel"><span>💨 Wiatr</span><strong>${data.current.wind_speed_10m} km/h</strong></div>
          <div class="kafel"><span>PM2.5</span><strong>${pm25}</strong></div>
          <div class="kafel"><span>PM10</span><strong>${pm10}</strong></div>
        </div>

        <h4>Prognoza na 3 dni</h4>
        <div class="tabela-wrap">
          <table>
            <tr><th>Data</th><th>Min</th><th>Max</th><th>Opady</th></tr>
            ${wiersze}
          </table>
        </div>

        <div class="wykres-box wykres-box-prognoza">
          <canvas id="wykresPrognozy" role="img" aria-label="Wykres temperatury minimalnej i maksymalnej na 3 dni"></canvas>
        </div>`;

      // wykres liniowy Chart.js z prognozą temperatury
      wykresPrognozy = new Chart(document.getElementById("wykresPrognozy"), {
        type: "line",
        data: {
          labels: data.daily.time.map(krotkiDzien),
          datasets: [
            {
              label: "Maksymalna",
              data: data.daily.temperature_2m_max,
              borderColor: KOLOR_ZLOTY,
              backgroundColor: KOLOR_ZLOTY,
              borderWidth: 2,
              pointRadius: 4,
              tension: 0.3
            },
            {
              label: "Minimalna",
              data: data.daily.temperature_2m_min,
              borderColor: KOLOR_ZIELONY,
              backgroundColor: KOLOR_ZIELONY,
              borderWidth: 2,
              pointRadius: 4,
              tension: 0.3
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { labels: { usePointStyle: true, boxWidth: 8 } },
            tooltip: {
              callbacks: { label: c => `${c.dataset.label}: ${c.raw} °C` }
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: { title: { display: true, text: "Temperatura [°C]" } }
          }
        }
      });
    })
    .catch(error => {
      console.error(error);
      if (nr !== numerZapytania) return;
      pogoda.innerHTML = '<p class="blad">Nie udało się pobrać danych pogodowych.</p>';
    });
}


// statyczny wykres słupkowy
new Chart(document.getElementById("wykresSlupkowy"), {
  type: "bar",
  data: {
    labels: [
      "PM2.5 – średnia roczna",
      "PM10 – średnia roczna",
      "PM10 – średnia dobowa"
    ],
    datasets: [
      {
        label: "Zalecenia WHO (2021)",
        data: [5, 15, 45],
        backgroundColor: KOLOR_ZIELONY,
        borderRadius: 4
      },
      {
        label: "Normy w Polsce i UE",
        data: [25, 40, 50],
        backgroundColor: KOLOR_ZLOTY,
        borderRadius: 4
      }
    ]
  },
  options: {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: "Dopuszczalne stężenie pyłów [µg/m³]", color: "#123b32" },
      legend: { position: "bottom" },
      tooltip: {
        callbacks: { label: c => `${c.dataset.label}: ${c.raw} µg/m³` }
      }
    },
    scales: {
      x: { beginAtZero: true, title: { display: true, text: "Stężenie [µg/m³]" } },
      y: { grid: { display: false } }
    }
  }
});


//  dane z JSON + Open-Meteo 
let wykresPowietrza = null;
let punktyWykresu = [];
const wykresStatus = document.querySelector("#wykresStatus");
const wykresCzas = document.querySelector("#wykresCzas");

function rysujWykresPowietrza(punkty) {
  // jedno zapytanie dla wszystkich miast: współrzędne oddzielone przecinkami
  const lat = punkty.map(p => p.lat).join(",");
  const lon = punkty.map(p => p.lon).join(",");
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5&timezone=Europe%2FWarsaw`;

  wykresStatus.className = "ladowanie wykres-status";
  wykresStatus.textContent = "Ładowanie danych...";
  wykresStatus.hidden = false;

  pobierzJSON(url)
    .then(wyniki => {
      // dla wielu lokalizacji API zwraca tablicę, dla jednej — obiekt
      if (!Array.isArray(wyniki)) wyniki = [wyniki];

      punkty.forEach((punkt, i) => {
        punkt.pm10 = wyniki[i].current.pm10;
        punkt.pm25 = wyniki[i].current.pm2_5;
        odswiezPopup(punkt);
      });

      punktyWykresu = [...punkty].sort((a, b) => (b.pm10 ?? 0) - (a.pm10 ?? 0));

      const nazwy = punktyWykresu.map(p => p.nazwa);
      const pm10 = punktyWykresu.map(p => p.pm10);
      const pm25 = punktyWykresu.map(p => p.pm25);

      if (wykresPowietrza) {
        wykresPowietrza.data.labels = nazwy;
        wykresPowietrza.data.datasets[0].data = pm10;
        wykresPowietrza.data.datasets[1].data = pm25;
        wykresPowietrza.update();
      } else {
        wykresPowietrza = new Chart(document.getElementById("wykresPowietrza"), {
          type: "bar",
          data: {
            labels: nazwy,
            datasets: [
              {
                label: "PM10 [µg/m³]",
                data: pm10,
                backgroundColor: KOLOR_ZIELONY,
                borderRadius: 4
              },
              {
                label: "PM2.5 [µg/m³]",
                data: pm25,
                backgroundColor: KOLOR_ZLOTY,
                borderRadius: 4
              }
            ]
          },
          options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", axis: "y", intersect: false },
            plugins: {
              title: { display: true, text: "Aktualne stężenie pyłów w miastach wojewódzkich", color: "#123b32" },
              legend: { position: "bottom" },
              tooltip: {
                callbacks: { label: c => `${c.dataset.label.replace(" [µg/m³]", "")}: ${c.raw} µg/m³` }
              }
            },
            scales: {
              x: { beginAtZero: true, title: { display: true, text: "Stężenie [µg/m³]" } },
              y: { grid: { display: false } }
            },
            // kliknięcie słupka -> wybór miasta (lista, mapa, pogoda)
            onClick: (e, elementy) => {
              if (!elementy.length) return;
              wybierzPunkt(punktyWykresu[elementy[0].index]);
              document.querySelector("#pomiary").scrollIntoView({ behavior: "smooth" });
            },
            onHover: (e, elementy) => {
              e.native.target.style.cursor = elementy.length ? "pointer" : "default";
            }
          }
        });
      }

      wykresStatus.hidden = true;
      const czas = wyniki[0].current.time.replace("T", ", godz. ");
      wykresCzas.textContent = `Dane z: ${czas} · źródło: Open-Meteo (model CAMS)`;
    })
    .catch(error => {
      console.error(error);
      wykresStatus.className = "blad wykres-status";
      wykresStatus.textContent = "Nie udało się pobrać danych o jakości powietrza.";
      wykresStatus.hidden = false;
    });
}


// wczytanie listy miast z JSON
pobierzJSON("data/punkty.json")
  .then(punkty => {
    punkty.forEach(punkt => {
      // element listy
      const li = document.createElement("li");
      li.tabIndex = 0;
      li.style.cursor = "pointer";

      const nazwa = document.createElement("span");
      nazwa.textContent = punkt.nazwa;
      const woj = document.createElement("small");
      woj.textContent = punkt.wojewodztwo;
      li.append(nazwa, woj);

      li.addEventListener("click", () => wybierzPunkt(punkt));
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          wybierzPunkt(punkt);
        }
      });

      listaPunktow.appendChild(li);
      elementyListy.set(punkt, li);

      // marker na mapie
      const marker = L.marker([punkt.lat, punkt.lon], { icon: ikona, title: punkt.nazwa })
        .addTo(mapa)
        .bindPopup(opisPopup(punkt));
      marker.on("click", () => wybierzPunkt(punkt));
      markery.set(punkt, marker);
    });

    // dopasowanie widoku mapy do wszystkich markerów
    mapa.fitBounds(L.featureGroup([...markery.values()]).getBounds(), { padding: [20, 20] });

    // wykres z danymi dla wszystkich miast
    rysujWykresPowietrza(punkty);
    document.querySelector("#odswiezWykres").addEventListener("click", () => rysujWykresPowietrza(punkty));
  })
  .catch(error => {
    console.error(error);
    listaPunktow.innerHTML =
      '<li class="blad">Nie udało się wczytać listy. Uruchom stronę przez serwer (np. Live Server).</li>';
    wykresStatus.className = "blad wykres-status";
    wykresStatus.textContent = "Brak listy miast — wykres nie może zostać narysowany.";
  });


// galeria, animacja i przyciski
const tor = document.querySelector("#tor");
const galeria = document.querySelector("#galeria-okno");
const przyciskAuto = document.querySelector("#auto");

[...tor.children].forEach(figura => {
  const kopia = figura.cloneNode(true);
  kopia.setAttribute("aria-hidden", "true");
  tor.appendChild(kopia);
});

function trybReczny() {
  if (galeria.classList.contains("reczny")) return;
  // zapamiętujemy aktualne położenie animacji, żeby galeria nie skoczyła
  const przesuniecie = new DOMMatrix(getComputedStyle(tor).transform).m41;
  galeria.classList.add("reczny");
  galeria.scrollLeft = -przesuniecie;
  przyciskAuto.textContent = "⏵ Odtwórz";
}

function trybAuto() {
  galeria.classList.remove("reczny");
  galeria.scrollLeft = 0;
  przyciskAuto.textContent = "⏸ Pauza";
}

document.querySelector("#prawo").addEventListener("click", () => {
  trybReczny();
  galeria.scrollBy({ left: 320, behavior: "smooth" });
});

document.querySelector("#lewo").addEventListener("click", () => {
  trybReczny();
  galeria.scrollBy({ left: -320, behavior: "smooth" });
});

przyciskAuto.addEventListener("click", () => {
  galeria.classList.contains("reczny") ? trybAuto() : trybReczny();
});

// powiększenie w oknie modalnym
tor.addEventListener("click", (e) => {
  const img = e.target.closest("img");
  if (!img) return;
  const podpis = img.closest("figure").querySelector("figcaption");
  otworzModal(podpis ? podpis.textContent : img.alt, "", img.src, img.alt);
});