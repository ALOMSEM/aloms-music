const showcase = [
  {
    key: '5/58/Beethoven_Symphony_No._5%2C_Mvmt_1_-_University_of_Colorado_Boulder_Symphony_Orchestra.webm',
    title: 'Beethoven · Quinta sinfonía, primer movimiento',
    author: 'University of Colorado Boulder College of Music',
    tag: 'Conciertos',
    keywords: 'música orquesta clásica concierto sinfonia beethoven',
    seconds: 440,
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    transcode: true,
  },
  {
    key: '2/2c/NASA_-_Evolution_of_the_Moon.webm',
    title: 'Evolución de la Luna',
    author: 'NASA · Goddard Space Flight Center',
    tag: 'Espacio',
    keywords: 'luna moon cráter astronomía nasa',
    seconds: 161,
  },
  {
    key: '5/55/Water_World.webm',
    title: 'Un mundo de agua',
    author: 'NASA · Dana Berry',
    tag: 'Espacio',
    keywords: 'planetas kepler water world universo nasa',
    seconds: 29,
  },
  {
    key: 'a/a3/Earth_rotation_during_Galileo_flyby_%28ap070514%29.webm',
    title: 'La Tierra desde Galileo',
    author: 'NASA · JPL · Doug Ellison',
    tag: 'Espacio',
    keywords: 'tierra earth rotación galileo planeta nasa',
    seconds: 8,
  },
  {
    key: 'f/f8/A_busy_bee.webm',
    title: 'Una abeja en el jardín',
    author: 'Nitti90',
    tag: 'Naturaleza',
    keywords: 'abeja bee insectos jardín flores',
    seconds: 37,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    key: 'f/f6/Birds_diving.webm',
    title: 'Aves al vuelo sobre el agua',
    author: 'U.S. Fish and Wildlife Service',
    tag: 'Naturaleza',
    keywords: 'tijereta charrán forster aves pájaros birds',
    seconds: 51,
  },
  {
    key: 'c/c9/Black_swan_%28Cygnus_atratus%29.webm',
    title: 'Cisne negro',
    author: 'The Nature Box',
    tag: 'Naturaleza',
    keywords: 'cisne swan cygnus atratus aves lago',
    seconds: 96,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
]
const commons = 'https://upload.wikimedia.org/wikipedia/commons'
export const videoCatalog = showcase.map(({ key, transcode, ...entry }) => {
  const filename = key.split('/').at(-1)
  return {
    license: 'Dominio público',
    ...entry,
    id: 'open:' + filename,
    url: transcode ? commons + '/transcoded/' + key + '/' + filename + '.480p.vp9.webm' : commons + '/' + key,
    poster: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/' + key + '/500px-' + filename + '.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:' + filename,
  }
})
