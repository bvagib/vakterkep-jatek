// segédfüggvények, később ezzel a kettővel van elrejtve/megjelenítve egy adott elem
function hideElement(id) {
    const el = document.getElementById(id);
    if (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
    }
}

function showElement(id, displayType = 'block') {
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove('hidden');
        el.style.display = displayType;
    }
}

// a megyeszékhelyek változóban tárolása a könnyű nehézséghez és egyéb változók
const megyeszekhelyek = ['Debrecen', 'Szeged', 'Miskolc', 'Pécs', 'Győr', 'Nyíregyháza', 'Kecskemét', 'Székesfehérvár', 'Szombathely', 'Szolnok', 'Tatabánya', 'Kaposvár', 'Békéscsaba', 'Zalaegerszeg', 'Veszprém', 'Eger', 'Szekszárd', 'Salgótarján'];
let allFeatures = [];
let gameFeatures = [];
let currentRound = 1;
let score = 0;
const maxRounds = 5;
let currentTarget = null;
let isGameMode = false;
let isGameActive = false;

// népesség jelmagyarázat színezés
function stylePopulation(feature) {
    const pop = feature.get('F1_1') || feature.get('F1') || 0;
    let color = '#eff3ff';
    if (pop > 100000) color = '#08519c';
    else if (pop > 50000) color = '#3182bd';
    else if (pop > 10000) color = '#6baed6';
    else if (pop > 2000) color = '#bdd7e7';

    return new ol.style.Style({
        fill: new ol.style.Fill({ color: color }),
        stroke: new ol.style.Stroke({ color: '#1f1f1fff', width: 0.5 })
    });
}

// népsűrűség jelmagyarázat színezés
function stylePopDensity(feature) {
    const popdensity = ((feature.get('F1_1') || feature.get('F1') || 0) / feature.get('TERULET_HA') * 100);
    let color = '#f7fcf5';
    if (popdensity > 5000) color = '#00441b';
    else if (popdensity > 1000) color = '#238b45';
    else if (popdensity > 250) color = '#74c476';
    else if (popdensity > 100) color = '#c7e9c0';

    return new ol.style.Style({
        fill: new ol.style.Fill({ color: color }),
        stroke: new ol.style.Stroke({ color: '#1f1f1fff', width: 0.5 })
    });
}

// a vaktérkép játék stílusa
function styleBlind() {
    return new ol.style.Style({
        fill: new ol.style.Fill({ color: '#e0e0e0' }),
        stroke: new ol.style.Stroke({ color: '#5e5e5eff', width: 0.5 })
    });
}

// ha aktív a játék, akkor a vaktérkép stílust jeleníti meg, ha nem aktív, akkor a kiválasztott réteget
function mainStyleFunction(feature) {
    if (isGameMode) {
        return styleBlind();
    } else {
        const selectedType = document.querySelector('input[name="layer"]:checked').value;
        if (selectedType === 'population') return stylePopulation(feature);
        if (selectedType === 'density') return stylePopDensity(feature);
    }
}

// adatok betöltése fájlból és eltárolása változóban
const vectorSource = new ol.source.Vector({
    url: 'data/telepulesek.geojson',
    format: new ol.format.GeoJSON()
});

// a kijelölt stílusra állítja be a vektorréteget
const vectorLayer = new ol.layer.Vector({
    source: vectorSource,
    style: mainStyleFunction
});

// az eredmény rétege, a stílus lentebb van definiálva
const resultSource = new ol.source.Vector();
const resultLayer = new ol.layer.Vector({
    source: resultSource,
});

// térkép létrehozása
const map = new ol.Map({
    target: 'map',
    controls: ol.control.defaults.defaults().extend([
        new ol.control.ScaleLine({
            units: 'metric',
        })
    ]),
    layers: [
        new ol.layer.Tile({ source: new ol.source.OSM() }),
        vectorLayer, // a településréteg
        resultLayer // felette az eredmény rétege (játékhoz)
        
    ],
    view: new ol.View({
        center: ol.proj.fromLonLat([19.50, 47.16]), // alapértelmezetten itt jelenik meg a térkép
        zoom: 8
    })
});

// ez fut le, amikor betöltődtek a térképadatok
vectorSource.once('change', function () {
    if (vectorSource.getState() === 'ready') {
        allFeatures = vectorSource.getFeatures();
        updateLegend();

        hideElement('start-screen');
        hideElement('game-ui');
        hideElement('result-modal');
        hideElement('game-over-screen');

        showElement('control-panel');
        showElement('legend');
    }
});

// ez a rész felel a hover funkcióért
const tooltip = document.getElementById('tooltip');

map.on('pointermove', function (evt) {
    if (isGameMode) { // ha megy a játék akkor nincs hover
        tooltip.classList.add('hidden');
        return;
    }
    // ahol az egér van, ott feature keresés
    const feature = map.forEachFeatureAtPixel(evt.pixel, function (f) { return f; });
    // ha van feature, akkor a népsűrűség és a népesség kiírása a település nevével
    if (feature) {
        const name = feature.get('NEV0');
        const pop = feature.get('F1_1') || feature.get('F1') || 'NA';
        const popdensity = ((feature.get('F1_1') || feature.get('F1') || 0) / feature.get('TERULET_HA') * 100);

        tooltip.innerHTML = `<strong>${name}</strong><br>Népesség: ${pop} fő<br>Népsűrűség: ${Math.floor(popdensity)} fő/km²`;
        tooltip.style.left = evt.pixel[0] + 15 + 'px';
        tooltip.style.top = evt.pixel[1] + 15 + 'px';
        tooltip.classList.remove('hidden');
        map.getTargetElement().style.cursor = 'pointer';
    } else { // ha nincs akkor nincs hover se
        tooltip.classList.add('hidden');
        map.getTargetElement().style.cursor = '';
    }
});

// térkép típus váltása
const layerSelectors = document.querySelectorAll('input[name="layer"]');
layerSelectors.forEach(layerSelector => {
    layerSelector.addEventListener('change', () => {
        vectorLayer.changed();
        updateLegend();
    });
});

// jelmagyarázat
function updateLegend() {
    const legend = document.getElementById('legend');
    if (isGameMode) {
        hideElement('legend');
        return;
    }
    showElement('legend');

    const selectedType = document.querySelector('input[name="layer"]:checked').value;
    if (selectedType === 'population') {
        legend.innerHTML = `
            <h4>Népesség</h4>
            <div class="legend-item"><span class="color-box" style="background:#08519c"></span> >100.000</div>
            <div class="legend-item"><span class="color-box" style="background:#3182bd"></span> >50.000</div>
            <div class="legend-item"><span class="color-box" style="background:#6baed6"></span> >10.000</div>
            <div class="legend-item"><span class="color-box" style="background:#bdd7e7"></span> >2.000</div>
            <div class="legend-item"><span class="color-box" style="background:#eff3ff"></span> <2.000</div>
        `;
    } else {
        legend.innerHTML = `
            <h4>Népsűrűség (fő/km²)</h4>
            <div class="legend-item"><span class="color-box" style="background:#00441b"></span> >5.000</div>
            <div class="legend-item"><span class="color-box" style="background:#238b45"></span> >1.000</div>
            <div class="legend-item"><span class="color-box" style="background:#74c476"></span> >250</div>
            <div class="legend-item"><span class="color-box" style="background:#c7e9c0"></span> >100</div>
            <div class="legend-item"><span class="color-box" style="background:#f7fcf5"></span> <100</div>
        `;
    }
}

// gomb megnyomására aktiválódik a játék mód
document.getElementById('btn-start-game').addEventListener('click', () => {
    isGameMode = true;

    hideElement('control-panel');
    hideElement('legend');
    hideElement('tooltip');
    // a játék UI itt még nem látszik
    hideElement('game-ui');
    // nehézség választás
    showElement('start-screen', 'flex');
    // térkép frissítése (szürke lesz, mert a játék mód már aktív itt)
    vectorLayer.changed();
});

// nehézség választás logikája
function startGame(difficulty) {
    score = 0;
    currentRound = 1;
    document.getElementById('score-counter').innerText = 'Pont: 0';

    if (difficulty === 'easy') {
        gameFeatures = allFeatures.filter(f => megyeszekhelyek.includes(f.get('NEV0')));
    } else if (difficulty === 'medium') {
        gameFeatures = allFeatures.filter(f => {
            const lakossag = f.get('F1_1') || f.get('F1');
            return lakossag && lakossag > 10000;
        });
    } else {
        gameFeatures = [...allFeatures];
    }

    if (gameFeatures.length === 0) { alert('Nincs betöltve adat'); return; }

    // játékhoz nem szükséges elemek elrejtése
    hideElement('start-screen');
    hideElement('game-over-screen');

    // játék UI megjelenítése
    showElement('game-ui', 'block');

    startRound();
}

// a játék körök vezérlése
function startRound() {
    if (gameFeatures.length === 0) return;
    isGameActive = true;
    resultSource.clear();

    hideElement('result-modal');

    // random település kiválasztása
    const randomIndex = Math.floor(Math.random() * gameFeatures.length);
    currentTarget = gameFeatures[randomIndex];

    // kiválasztott település kivétele a listából, hogy ne kérdezhesse többször ugyanazt
    gameFeatures.splice(randomIndex, 1);

    // kérdezett város kiírása
    document.getElementById('target-name').innerText = currentTarget.get('NEV0');
    document.getElementById('round-counter').innerText = `Kör: ${currentRound}/${maxRounds}`;
}

// játék logika
map.on('singleclick', function (evt) {
    if (!isGameMode || !isGameActive) // csak akkor fut le, ha aktív a játék mód és van aktív kör
        return;

    //kattintás után a kör lezárása
    isGameActive = false;

    // koordináták kezelése
    const userCoordinate = evt.coordinate;
    const geometry = currentTarget.getGeometry();
    const extent = geometry.getExtent();
    const targetCenter = ol.extent.getCenter(extent);

    const isInside = geometry.intersectsCoordinate(userCoordinate);
    let distanceKm = 0;
    if (!isInside) {
        const userLonLat = ol.proj.toLonLat(userCoordinate);
        const targetLonLat = ol.proj.toLonLat(targetCenter);
        distanceKm = (ol.sphere.getDistance(userLonLat, targetLonLat) / 1000).toFixed(1);
    }

    // pontszámítás
    let roundPoints = 0;
    if (distanceKm == 0) roundPoints = 1000;
    else if (distanceKm < 5) roundPoints = 950;
    else roundPoints = Math.max(0, Math.round(1000 - (distanceKm * 10)));
    score += roundPoints;

    // a helyes válasz zölddel jelölése
    const styleCorrect = new ol.style.Style({
        stroke: new ol.style.Stroke({ color: 'green', width: 2 }),
        fill: new ol.style.Fill({ color: 'rgba(0, 255, 0, 0.5)' })
    });

    // helyes település másolása egy új rétegbe, majd stílusozása
    const targetClone = currentTarget.clone();
    targetClone.setStyle(styleCorrect);
    resultSource.addFeature(targetClone);

    // piros vonal rajzolás a helyes válasz és a kattintott hely között
    if (distanceKm > 0) {
        const line = new ol.Feature(new ol.geom.LineString([userCoordinate, targetCenter]));
        line.setStyle(new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'red', width: 2 }) }));
        resultSource.addFeature(line);
    }

    // eredmények kiírása
    document.getElementById('result-distance').innerText = distanceKm == 0 ? "Hibátlan" : `Tévedés: ${distanceKm} km`;
    document.getElementById('result-points').innerText = `Kapott pont: ${roundPoints}`;
    document.getElementById('score-counter').innerText = `Pont: ${score}`;

    showElement('result-modal', 'flex');
});

// visszatérés a tematikus térképhez (játék végén)
function resetToMap() {
    isGameMode = false;

    hideElement('game-over-screen');
    hideElement('game-ui');
    hideElement('result-modal');

    showElement('control-panel');
    showElement('legend');

    // tooltip visszaállítása
    const tooltip = document.getElementById('tooltip');
    tooltip.style.display = '';
    tooltip.classList.add('hidden');

    // rétegek frissítése
    resultSource.clear();
    vectorLayer.changed();
    updateLegend();
}

// kilépés gomb (játék végén)
document.getElementById('btn-restart').addEventListener('click', resetToMap);

// kilépés gomb (játék közben)
document.getElementById('btn-quit').addEventListener('click', resetToMap);

// következő gomb (játék közben)
document.getElementById('btn-next-round').addEventListener('click', () => {
    if (currentRound < maxRounds) { currentRound++; startRound(); }
    else {
        hideElement('result-modal');
        hideElement('game-ui');
        // játék vége és végleges pontszám kiírása
        showElement('game-over-screen', 'flex');
        document.getElementById('final-score').innerText = `${score} / ${maxRounds * 1000}`;
    }
});

// nehézségi szint választó gombok
document.getElementById('btn-easy').addEventListener('click', () => startGame('easy'));
document.getElementById('btn-medium').addEventListener('click', () => startGame('medium'));
document.getElementById('btn-hard').addEventListener('click', () => startGame('hard'));