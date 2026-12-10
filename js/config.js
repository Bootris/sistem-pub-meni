// Podešavanja menija. Ovo je jedini fajl koji treba menjati.
window.MENU_CONFIG = {
  // ID Google tabele: deo linka između /d/ i /edit
  // Tabela mora da bude podeljena kao "Anyone with the link: Viewer"
  sheetId: '1sgKn4rEo0OHGfU-H4gb8jQy9xkC-2UYiCdfZdzj1-lQ',

  // Listovi u tabeli, tačno kako se zovu na dnu Google tabele
  tabs: [
    { key: 'pice', sheet: 'Piće', label: { sr: 'Piće', en: 'Drinks' } },
    { key: 'hrana', sheet: 'Hrana', label: { sr: 'Hrana', en: 'Food' } }
  ],
  defaultTab: 'pice',
  defaultLang: 'sr',

  // Podaci o lokalu. Prazno polje se ne prikazuje.
  info: {
    address: '',
    mapsUrl: '',
    hours: '',
    hoursEn: '',
    phone: '',
    wifi: '',
    instagram: '',
    facebook: ''
  }
};
