import { commonsRecordings } from './openRecordings'

// A starter collection with source and license links.
// No third-party audio is bundled in the installer.
const sonata =
  'Mozart,_Wolfgang_Amadeus_%E2%80%94_Piano_Sonata_No._10_in_C_major,_K._330%2C_3rd_movement_%E2%80%94_Vadim_Chaimovich_%E2%80%94_Musopen_-8825.mp3'
const recordings = [
  {
    n: 1356703,
    title: 'Lofi House',
    artist: 'AstroShroom',
    album: '',
    tags: 'lofi lo-fi house música electrónica electrónica',
    url: 'https://prod-1.storage.jamendo.com/?trackid=1356703&format=mp32',
    link: 'https://www.jamendo.com/track/1356703',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/',
    licenseName: 'BY-SA',
    seconds: 123,
    format: 'MP3',
  },
  {
    n: 8825,
    title: 'Sonata para piano n.º 10, K. 330 · III. Allegretto',
    artist: 'Wolfgang Amadeus Mozart · Vadim Chaimovich',
    album: 'Sonata para piano n.º 10, K. 330',
    tags: 'música clásica piano mozart',
    seconds: 231,
    format: 'MP3',
    url: 'https://upload.wikimedia.org/wikipedia/commons/b/b5/' + sonata,
    link: 'https://commons.wikimedia.org/wiki/File:' + sonata,
    license: 'https://creativecommons.org/publicdomain/mark/1.0/',
    licenseName: 'PDM',
  },
  {
    n: 448,
    title: 'Sonata para dos pianos, K. 448 · I. Allegro con spirito',
    artist: 'Wolfgang Amadeus Mozart · Alton',
    album: 'Sonata para dos pianos, K. 448',
    tags: 'música clásica piano mozart',
    seconds: 354,
    format: 'OGG',
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/ec/Mozart_K448.ogg',
    link: 'https://commons.wikimedia.org/wiki/File:Mozart_K448.ogg',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/',
    licenseName: 'BY-SA',
  },
]
function entry({ n, ...track }, namespace) {
  return {
    ...track,
    id: 'ov00000000-0000-4000-' + namespace + '-' + String(n).padStart(12, '0'),
    source: 'openverse',
    provider: track.link.includes('commons.wikimedia.org') ? 'wikimedia_audio' : 'jamendo',
    downloadable: true,
  }
}
export const starterMusic = [
  ...recordings.map((track) => entry(track, '8000')),
  ...commonsRecordings.map((track) => entry(track, '8001')),
]
