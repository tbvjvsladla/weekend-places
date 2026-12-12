const controls = document.querySelector('#region-controls');
const cards = document.querySelector('#cards');
const status = document.querySelector('#status');
const title = document.querySelector('#results-title');
const count = document.querySelector('#count');
const indoorFilter = document.querySelector('#indoor-filter');
const aboutDialog = document.querySelector('#about-dialog');
document.querySelector('#open-about').addEventListener('click', () => aboutDialog.showModal());
document.querySelector('#close-about').addEventListener('click', () => aboutDialog.close());
let data;
let currentRegion;
let indoorOnly = false;
const illustrations = {
  '궁궐': 'palace', '박물관': 'museum', '공원': 'park', '해변': 'beach',
  '마을': 'village', '유적': 'heritage', '산': 'mountain'
};

function showRegion(region) {
  currentRegion = region;
  const places = data.places.filter(place => place.region === region && (!indoorOnly || place.indoor === true));
  controls.querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.region === region));
  });
  title.textContent = `${region}의 장소`;
  count.textContent = `${places.length}곳`;
  cards.replaceChildren();
  status.textContent = places.length ? '' : indoorOnly
    ? `${region}에 소개할 실내 장소가 아직 없어요.`
    : `${region}에 소개할 장소가 아직 없어요.`;
  places.forEach(place => {
    const item = document.createElement('li');
    item.className = 'card';
    const image = document.createElement('img');
    image.className = 'card-image';
    image.alt = place.imageCredit ? `${place.name} 사진` : `${place.kind} 분위기를 담은 일러스트`;
    const credit = document.createElement('p');
    credit.className = 'image-credit';
    const fallbackImage = `images/${illustrations[place.kind] || 'mountain'}.svg`;
    if (place.imageCredit && place.imageSource) {
      const creditLink = document.createElement('a');
      creditLink.href = place.imageSource;
      creditLink.textContent = `사진: ${place.imageCredit}`;
      credit.append(creditLink);
    } else {
      credit.textContent = '직접 그린 일러스트';
    }
    image.addEventListener('error', () => {
      image.alt = `${place.kind} 분위기를 담은 일러스트`;
      credit.textContent = '직접 그린 일러스트';
      if (place.image !== fallbackImage) image.src = fallbackImage;
    }, { once: true });
    image.src = place.image;
    const top = document.createElement('div');
    top.className = 'card-top';
    const kind = document.createElement('span');
    kind.textContent = place.kind;
    top.append(kind);
    const name = document.createElement('h4');
    name.textContent = place.name;
    const description = document.createElement('p');
    description.textContent = place.desc;
    const source = document.createElement('a');
    source.href = place.source;
    source.textContent = '출처 보기 ↗';
    source.setAttribute('aria-label', `${place.name} 출처 보기`);
    item.append(image, credit, top, name, description, source);
    cards.append(item);
  });
}

indoorFilter.addEventListener('click', () => {
  indoorOnly = !indoorOnly;
  indoorFilter.setAttribute('aria-pressed', String(indoorOnly));
  if (data && currentRegion) showRegion(currentRegion);
});

async function loadPlaces() {
  try {
    const response = await fetch('data/places.json');
    if (!response.ok) throw new Error('데이터를 불러오지 못했습니다.');
    data = await response.json();
    if (!Array.isArray(data.regions) || !Array.isArray(data.places)) throw new Error('데이터 형식이 올바르지 않습니다.');
    data.regions.forEach(region => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.region = region;
      button.textContent = region;
      button.addEventListener('click', () => showRegion(region));
      controls.append(button);
    });
    showRegion(data.regions.includes('서울') ? '서울' : data.regions[0]);
  } catch (error) {
    title.textContent = '장소 목록';
    status.textContent = '장소를 불러오지 못했어요. 잠시 후 새로고침해 주세요.';
  }
}
loadPlaces();
